import { Component, computed, effect, signal, inject, untracked } from '@angular/core';

import { ChoiceOption, Line } from '../../../models/story';
import { Chapter } from '../../../models/chapter';
import { StoryService } from '../../services/stories/story.service';
import { PreviewService } from '../../services/writer/preview.service';
import { ReadingProgressService } from '../../services/stories/reading-progress.service';
import { ChapterNotFoundError } from '../../../models/errors';
import { ExitReaderDialog } from '../../components/exit-reader-dialog/exit-reader-dialog';
import { WriterStateService } from '../../services/writer/writer-state.service';
import { PortraitManager } from '../../services/portrait-manager.service';
import { PortraitStage } from '../../components/portrait-stage/portrait-stage';
import { backgroundOf } from '../../rules/backgrounds-rules';
import { placementOf } from '../../rules/characters-rules';
import { placementStyle } from '../../rules/placement';

import { ActivatedRoute, Router, RouterLink } from '@angular/router';

// the words to display for prose or a dialogue line for dialogue box
interface LineText {
  speaker: string | null; // null if prose
  portrait: string | null; // the emotion the speaker shows, null if prose
  text: string;
}

// what the reader can be showing at any moment
type ReaderPage =
  | { kind: 'title'; title: string } // chapter title
  | ({ kind: 'text' } & LineText) // prose or dialogue
  | { kind: 'choice'; prompt: LineText | null; options: ChoiceOption[] } // prompt is the line just before the choice
  | { kind: 'end' };

// turns a prose or dialogue line into the words to show any other kind of line (or no line) gives null
function toLineText(line: Line | undefined): LineText | null {
  if (line && 'prose' in line) {
    return { speaker: null, portrait: null, text: line.prose.text.words.join(' ') };
  }
  if (line && 'dialogue' in line) {
    return {
      speaker: line.dialogue.name,
      portrait: line.dialogue.portrait,
      text: line.dialogue.text.words.join(' '),
    };
  }
  return null;
}

// enter, exit and background lines change the scene but aren't shown as a page of their own
function isStageLine(line: Line): boolean {
  return 'enter' in line || 'exit' in line || 'background' in line;
}

// the line the reader actually shows from lineId: follows goto lines and steps over enter/exit/background
// lines (passing each to onStageLine, if given), till it reaches a line that is shown or runs past the last line.
// incase the story's gotos point at each other and get stuck in a loop (ie 6 -> 7 -> 6 --> 7.....),
// it stops once it has taken as many steps as there are lines
function shownLineId(lines: Line[], lineId: number, onStageLine?: (line: Line) => void): number {
  let stepsLeft = lines.length;
  while (stepsLeft > 0) {
    stepsLeft--;
    const line = lines[lineId];
    if (!line) {
      break; // past the last line
    }
    if ('goto_line' in line) {
      lineId = line.goto_line;
    } else if (isStageLine(line)) {
      onStageLine?.(line);
      lineId++;
    } else {
      break; // this line is shown on screen
    }
  }
  return lineId;
}

// the prose or dialogue shown above a choice, skipping any stage lines between them
function promptBefore(lines: Line[], choiceLineId: number): LineText | null {
  let lineId = choiceLineId - 1;
  while (lines[lineId] && isStageLine(lines[lineId])) {
    lineId--;
  }
  return toLineText(lines[lineId]);
}

@Component({
  imports: [RouterLink, ExitReaderDialog, PortraitStage],
  providers: [PortraitManager], // each reader has its own characters on screen
  selector: 'app-read',
  styleUrl: './reader.css',
  templateUrl: './reader.html',
  host: {
    '(document:keydown)': 'onKeydown($event)', // checks for keypresses
  },
})

/**
 * Reader
 *
 * The page where someone reads a story and each line shows at a time.
 *
 * It keeps track of which line of the chapter is on the screen (lineId)
 * - page works out what that line should look like (title, prose, dialogue, a choice or end) and updates whenever lineId changes
 * - next() goes to the next line when the screen is clicked
 * - goTo() goes to the specified line. its used by next() and by the choice buttons. it also skips over goto lines,
 *   since we dont actually display the content in a goto line, the reader just jumps to that line.
 *
 * Where the reader is (using chapterIndex and lineId) is saved as they read so opening the story again picks up from the same place.
 * - if a story is finished, it clears the progress so it starts from the beginning next time.
 *
 * The Exit button (or Esc) asks before leaving the story.
 */
export class Reader {
  // true when opened by the writer's Preview button (the /preview route)
  protected isPreview = inject(ActivatedRoute).snapshot.data['preview'] === true;

  // the story id from the url /read/storyId, or for a preview /preview/storyId
  private storyId = inject(ActivatedRoute).snapshot.paramMap.get('storyId') ?? '';

  // where Back to writing goes from a preview, the story that was previewed
  protected writerLink = this.storyId ? ['/write', this.storyId] : ['/write'];

  private router = inject(Router);
  private progress = inject(ReadingProgressService);
  private stage = inject(PortraitManager);

  // where the reader stopped last time, so the story opens there
  private savedPosition = this.loadSavedPosition();

  // which chapter is being read, 0 is the first chapter
  private chapterIndex = signal(this.savedPosition?.chapterIndex ?? 0); // when this changes, the chapter below reloads

  // a saved story is loaded from the story service (not used when previewing)
  private storyChapter = this.isPreview
    ? null
    : inject(StoryService).getChapter(
        () => this.storyId,
        () => this.chapterIndex(),
      );
  // a preview plays the writer's parsed script, which is already in memory
  private previewChapter = inject(PreviewService).chapter;

  // the chapter being read, undefined while a saved story is still loading
  protected chapter = computed((): Chapter | null | undefined =>
    this.isPreview ? this.previewChapter() : this.storyChapter?.value(),
  );

  // only a saved story has to load, a preview is ready straight away
  protected isLoading = computed(() => this.storyChapter?.isLoading() ?? false);

  // a saved story failed to load, or there was nothing to preview
  // (e.g. /preview opened without ever pressing Preview)
  protected hasError = computed(() =>
    this.isPreview ? this.previewChapter() === null : this.storyChapter?.error() !== undefined,
  );

  // true when the story exists but has no chapter at a given index
  protected chapterMissing = computed(
    () => this.storyChapter?.error() instanceof ChapterNotFoundError,
  );

  // the line being shown, if null then user is on title page of chapter (before line 0)
  private lineId = signal<number | null>(this.savedPosition?.lineId ?? null); // a signal

  protected exitConfirmOpen = signal(false); // whether "are you sure you want to exit?" popup is open

  // true until a restored position has been checked against the chapter it points to
  private checkingSavedPosition = this.savedPosition !== null;

  // who was on screen at the saved place, until restoreStage() has put them back
  private stageToRestore = this.savedPosition;

  // the name from the last background line the reader passed, null before the first one
  private backgroundName = signal<string | null>(null);

  // the picture behind everything and where it sits, null when there isn't one or it has no picture
  protected background = computed(() => {
    const name = this.backgroundName();
    const background = name && backgroundOf(this.chapter()?.backgrounds ?? [], name);
    if (!background) {
      return null;
    }
    return {
      url: background.image_url,
      name: background.background,
      style: placementStyle(placementOf(background)),
    };
  });

  constructor() {
    // only characters with a picture for their emotion go on screen
    this.stage.useCharacters(() => this.chapter()?.characters ?? []);

    // a preview's pictures may only be stored in this browser, opening the story shows them again after a refresh
    if (this.isPreview && this.storyId) {
      void inject(WriterStateService).openStory(this.storyId);
    }

    // when the chapter a saved place points to loads, put back who was on screen
    effect(() => {
      // a chapter that failed to load has no value to read, it throws instead
      if (this.hasError() || !this.chapter()) {
        return;
      }
      untracked(() => this.restoreStage());
    });

    // saves the reader's place every time it changes
    effect(() => {
      // a saved position might be at a point in a chapter the author has deleted since
      // so just go back to the first one in that case
      if (this.checkingSavedPosition && this.chapterMissing() && this.chapterIndex() > 0) {
        this.checkingSavedPosition = false;
        this.chapterIndex.set(0);
        this.lineId.set(null);
        this.clearScene();
        return;
      }

      // no progress to save if a chapter couldnt be loaded in
      if (this.isPreview || !this.storyId || this.isLoading() || this.hasError()) {
        return;
      }
      const chapter = this.chapter();
      const lineId = this.lineId();
      if (!chapter) {
        return;
      }

      // if author shortens chapter and saved position may be past the end of a chapter, just start from beginning
      if (this.checkingSavedPosition) {
        this.checkingSavedPosition = false;
        if (lineId !== null && lineId > chapter.lines.length) {
          this.lineId.set(null);
          this.clearScene();
          return;
        }
      }

      // finished the whole story, so next time it opens from the beginning
      if (this.page().kind === 'end' && !chapter.hasNextChapter) {
        this.progress.clear(this.storyId);
        return;
      }

      // still on the very first page (chapter 1's title) so there's nothing to resume from yet
      // prevents just opening a story or pressing start over and leaving straight away from putting it in the continue reading list
      if (this.chapterIndex() === 0 && lineId === null) {
        this.progress.clear(this.storyId);
        return;
      }

      this.progress.save(this.storyId, {
        chapterIndex: this.chapterIndex(),
        lineId,
        onScreen: this.stage.onScreen(),
        speaker: this.stage.speaker(),
        emotions: this.stage.emotions(),
        background: this.backgroundName(),
      });
    });
  }

  // determines the type of content (prose, dialogue....)the page should currently display based on the current line id contents
  // reruns by itself whenever a signal it reads changes (when lineId changes)
  protected page = computed((): ReaderPage => {
    const chapter = this.chapter(); // loaded in title and lines

    if (!chapter) {
      return { kind: 'end' };
    }

    const lineId = this.lineId();
    if (lineId === null) {
      // then show the chapter title
      return { kind: 'title', title: chapter.title };
    }

    // not null, so figure out type of content.
    // lineId is normally already a shown line, but a saved place can point at an enter/exit/background
    // or goto line (e.g. the author added lines since), so show the line the reader would reach from it
    const shownId = shownLineId(chapter.lines, lineId);
    const line = chapter.lines[shownId];
    if (!line || 'end' in line) {
      return { kind: 'end' };
    }

    // prose or dialogue
    const lineText = toLineText(line);
    if (lineText) {
      return { kind: 'text', ...lineText };
    }

    // choice
    // the line written before it is shown above the list of options
    if ('choice' in line) {
      return {
        kind: 'choice',
        prompt: promptBefore(chapter.lines, shownId),
        options: line.choice,
      };
    }

    // only left when gotos loop round lines that are never shown, so the story can't go on
    return { kind: 'end' };
  });

  //when user clicks to go to next page, this displays the next line
  protected nextLine() {
    const lineId = this.lineId();
    if (lineId === null) {
      // if current page is chapter title page and user clicks, display first line in chapter
      this.goTo(0);
    } else {
      this.goTo(lineId + 1);
    }
  }

  // on the end page of a chapter, move on to the next chapter and start from that chapter's title page
  protected nextChapter() {
    this.chapterIndex.update((index) => index + 1);
    this.lineId.set(null);
    this.clearScene();
  }

  // called by nextLine() when page is clicked and moves to specified line , and also by the choice buttons
  protected goTo(lineId: number) {
    const lines = this.chapter()?.lines ?? []; // if the chapter isn't loaded there are no lines to look at

    // most lines will get shown straight away except for a goto line, which just jumps to where it points,
    // and enter/exit/background lines, which change the scene and then move on to the next line
    lineId = shownLineId(lines, lineId, (line) => this.applyToStage(line));

    const landedOn = lines[lineId];
    if (landedOn) {
      this.applyToStage(landedOn);
    }
    this.lineId.set(lineId);
  }

  // updates the scene for one line: background changes the picture behind, enter brings someone on,
  // exit takes them off, dialogue makes the speaker the one talking and prose means nobody is
  private applyToStage(line: Line) {
    if ('background' in line) {
      this.backgroundName.set(line.background);
    } else if ('enter' in line) {
      this.stage.add(line.enter);
    } else if ('exit' in line) {
      this.stage.remove(line.exit);
    } else if ('dialogue' in line) {
      this.stage.speak(line.dialogue.name, line.dialogue.portrait);
    } else if ('prose' in line) {
      this.stage.stopSpeaking();
    }
  }

  // takes everyone off screen and the background away
  private clearScene() {
    this.stage.clear();
    this.backgroundName.set(null);
  }

  // puts back the background, who was on screen and each character's emotion when the reader left, once, the first time the chapter loads.
  // not worked out from the lines, as lines on a branch they didn't pick shouldn't count
  private restoreStage() {
    const saved = this.stageToRestore;
    this.stageToRestore = null;
    const lineId = this.lineId();
    if (!saved || lineId === null) {
      return;
    }
    if (saved.background) {
      this.backgroundName.set(saved.background);
    }
    if (saved.onScreen) {
      this.stage.clear();
      this.stage.rememberEmotions(saved.emotions ?? {});
      for (const entry of saved.onScreen) {
        this.stage.add(entry.name, entry.portrait);
      }
      if (saved.speaker) {
        this.stage.speak(saved.speaker);
      }
    }
    // if the author added lines since, the saved place can be an enter/exit/background or goto line,
    // which is never shown, so move on to the line the reader would reach from it
    const line = this.chapter()?.lines[lineId];
    if (line && ('goto_line' in line || isStageLine(line))) {
      this.goTo(lineId);
    }
  }

  // leaves the reader
  // preview goes back to writer, a story goes back to the story list
  protected exit() {
    if (this.isPreview) {
      this.router.navigate(this.writerLink);
    } else {
      this.router.navigate(['/']);
    }
  }

  // the saved position for this story, or null to start from the beginning
  // previews always start from the beginning and without a story id there's nothing to look up
  private loadSavedPosition() {
    if (this.isPreview || !this.storyId) {
      return null;
    }
    return this.progress.get(this.storyId);
  }

  // space or enter goes to the next line
  // 1 2 3 4 on keyboard selects that option
  // esc asks if they want to exit
  protected onKeydown(event: KeyboardEvent) {
    if (this.exitConfirmOpen()) {
      return;
    }

    if (event.key === 'Escape') {
      this.exitConfirmOpen.set(true);
      return;
    }

    // only count first press and not if the user holds the key down as it skips through everything otherwise
    if (event.repeat || this.hasError()) {
      return;
    }

    // space or enter on the exit button should press it, not move the story on
    if (event.target instanceof Element && event.target.closest('.exit-button')) {
      return;
    }

    const page = this.page();

    // should not skip through choice page
    if (
      (event.key === ' ' || event.key === 'Enter') &&
      (page.kind === 'title' || page.kind === 'text')
    ) {
      // stops space from scrolling the page
      event.preventDefault();
      this.nextLine();
      return;
    }

    // number keys pick that option on a choice screen
    if (page.kind === 'choice') {
      const option = page.options[Number(event.key) - 1];
      if (option) {
        this.goTo(option.goto_line);
      }
    }
  }
}
