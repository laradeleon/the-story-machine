import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PreviewService } from '../../services/writer/preview.service';
import { WriterStateService } from '../../services/writer/writer-state.service';
import { MetadataDialog } from '../../components/metadata-dialog/metadata-dialog';
import { CharactersDialog } from '../../components/characters-dialog/characters-dialog';
import { BackgroundsDialog } from '../../components/backgrounds-dialog/backgrounds-dialog';
import { ErrorDialog } from '../../components/error-dialog/error-dialog';
import { AstDialog } from '../../components/ast-dialog/ast-dialog';
import Parser, { MAX_OPTIONS } from '../../../scripting_language/parser';
import { StoryNode } from '../../../scripting_language/ast';
import { lineFromError, setErrorLine } from './error-line';
import { createEditor } from './editor-setup';
import { choiceSnippet, insertOnOwnLine, SNIPPETS } from './editor-commands';
import { EditorView } from '@codemirror/view';
import { StoryService } from '../../services/stories/story.service';
import { AssetSyncService } from '../../services/writer/asset-sync.service';
import { newId, toCharacterRequests } from '../../rules/characters-rules';
import { toBackgroundRequests } from '../../rules/backgrounds-rules';
import { toJSON } from '../../../scripting_language/to_json';
import { StoryJSON } from '../../../models/story';
import { apiReason } from '../../services/shared/api-errors';

const exampleStory = `Welcome to The Story Machine!

This is where you write your interactive story. Any line written on its own like this one is narration.

Dialogue is the character's name, then a colon, then their words in quotes.
Everyone who speaks has to be in Characters (the button above). We already added the ones below for you.

Arthur: "Good morning Lauren, welcome to Interactive fiction!"
Paul: "We worked very hard on this, Adejare and I got zero sleep!"
Adejare looks at you with sleepless eyes.
Krupal: "Wake up dude.."

A choice lets the reader decide what happens next. Each option jumps to a flag.

Choice:
Say good morning -> good morning
Stay quiet -> stay quiet

# good morning
A line starting with # is a flag, a place in the story you can jump to.
Arthur: "Good morning to you too!"
-> the end

# stay quiet
Krupal: "Tough crowd..."
-> the end

# the end
That's the whole story! Press Preview to play through it, and try both choices.
END
`;

// the characters who speak in the example story, so a new story can be previewed right away
const exampleCharacters = ['Arthur', 'Paul', 'Krupal'];

//setup for writer component
@Component({
  imports: [
    RouterLink,
    MetadataDialog,
    CharactersDialog,
    BackgroundsDialog,
    ErrorDialog,
    AstDialog,
  ],
  selector: 'app-writer',
  styleUrl: './writer.css',
  templateUrl: './writer.html',
  host: {
    //the browser is refreshing or closing the page, which skips onDestroy, so save here too
    '(window:pagehide)': 'saveScript()',
    //the tab was hidden. fires earlier and more reliably than pagehide, especially on phones
    '(document:visibilitychange)': 'saveScriptIfHidden()',
  },
})
export class Writer {
  //the CodeMirror editor, made once the page has rendered
  editorView?: EditorView;

  private previewService = inject(PreviewService); //plays the script in the reader when Preview is pressed
  protected state = inject(WriterStateService); //protected so the template can use the metadata in it
  private router = inject(Router);
  private destroyRef = inject(DestroyRef);
  private storyService = inject(StoryService);
  private assetSync = inject(AssetSyncService); //deletes the pictures the story stopped using

  //the div in the .html the editor goes in
  private editorHost = viewChild.required<ElementRef<HTMLElement>>('editor');

  //whether the metadata popup is showing
  protected metadataOpen = signal(false);

  //whether the characters popup is showing
  protected charactersOpen = signal(false);

  //whether the backgrounds popup is showing
  protected backgroundsOpen = signal(false);

  //the numbered buttons next to "Choice", each adds a choice with that many options
  protected choiceCounts = Array.from({ length: MAX_OPTIONS }, (_, i) => i + 1); //[1, 2, 3, 4], the parser's limit

  //what's wrong with the story when Preview or Publish can't use it (a mistake in the script,
  //or no title to publish with), null when there isn't anything
  protected previewError = signal<string | null>(null);

  //the parser's AST as formatted text, shown in the AST popup. null when the popup is closed
  protected astOutput = signal<string | null>(null);

  //what's being sent to the backend, so Save Draft and Publish can't run at the same time
  protected busy = signal<'saving' | 'publishing' | null>(null);

  //whether the story is already published, so the button says Publish Changes instead of Publish
  protected isPublished = signal(false);

  //"Draft saved." or "Story published." after the last one worked
  protected statusMessage = signal<string | null>(null);

  //what went wrong talking to the backend, shown in a popup. null when the popup is closed
  protected apiError = signal<{ title: string; message: string } | null>(null);

  constructor() {
    void this.checkIfPublished();

    //a brand new story starts with the example, so it also needs the example's characters,
    //otherwise Preview would say they aren't one of the story's characters
    const isNewStory = this.state.script() === null && this.state.characters().length === 0;
    if (isNewStory) {
      this.state.characters.set(
        exampleCharacters.map((name) => ({ id: newId(), name, description: '', emotions: [] })),
      );
    }

    //the editor div only exists once the page has rendered
    afterNextRender(() => {
      this.editorView = createEditor(
        this.editorHost().nativeElement,
        //the open story's script (opened by the route before this page), or the example for a new story
        this.state.script() ?? exampleStory,
        () => this.previewError.set(null),
        //the autosave waits for typing to stop, so a missed pagehide loses half a second at most
        (text) => this.state.script.set(text),
      );
    });

    //runs when the writer page closes, however the writer leaves (Back, Preview, browser back...)
    this.destroyRef.onDestroy(() => {
      //keep the latest script (has to happen before destroy, the text can't be read after that)
      this.saveScript();
      //remove CodeMirror's listeners and free its copy of the document,
      //otherwise every visit to the writer leaves an old editor behind
      this.editorView?.destroy();
    });
  }

  //asks backend if story is already published
  private async checkIfPublished() {
    try {
      if (await this.storyService.isPublished(this.state.storyId())) {
        this.isPublished.set(true);
      }
    } catch (error) {
      //not worth a popup since the button just says Publish and still works but logging anyways
      console.error("Couldn't check if the story is published:", error);
    }
  }

  //the text in the editor, empty if the editor hasn't been made yet
  private currentScript(): string {
    return this.editorView?.state.doc.toString() ?? '';
  }

  //saves the editor's text straight away (on leave, refresh, hiding the tab or Preview), skipping the autosave's wait
  protected saveScript() {
    if (this.editorView) {
      this.state.saveScriptNow(this.currentScript());
    }
  }

  protected saveScriptIfHidden() {
    if (document.hidden) {
      this.saveScript();
    }
  }

  //adds a flag where the cursor is in the editor, with a placeholder for the writer to replace
  protected insertFlag() {
    this.insert(SNIPPETS.flag);
  }

  //adds a goto (jumps to a flag) where the cursor is in the editor
  protected insertGoto() {
    this.insert(SNIPPETS.goto);
  }

  //adds an end (the story finishes here) where the cursor is in the editor
  protected insertEnd() {
    this.insert(SNIPPETS.end);
  }

  //adds an enter (a character comes on screen) where the cursor is in the editor
  protected insertEnter() {
    this.insert(SNIPPETS.enter);
  }

  //adds an exit (a character leaves the screen) where the cursor is in the editor
  protected insertExit() {
    this.insert(SNIPPETS.exit);
  }

  //adds a choice with this many options where the cursor is in the editor
  protected insertChoice(count: number) {
    this.insert(choiceSnippet(count));
  }

  //puts text on its own line where the cursor is, see editor-commands.ts
  private insert(text: string) {
    if (this.editorView) {
      insertOnOwnLine(this.editorView, text);
    }
  }

  //parse the script in the editor and show the AST the parser made, before it's turned into JSON
  protected showAst() {
    const ast = this.parseScript();
    if (ast) {
      this.astOutput.set(JSON.stringify(ast, null, 2)); //indented 2 spaces so it's readable
    }
  }

  //turn the script in the editor into story JSON and open it in the reader to play through it
  protected preview() {
    const script = this.scriptJson();
    if (!script) {
      return; //the mistake is already showing under the editor
    }

    this.previewService.buildPreview(script);
    this.saveScript();
    this.router.navigate(['/preview', this.state.storyId()]);
  }

  //runs the parser on the script in the editor.
  //the parser throws an Error when the script has a mistake in it, so that message is shown
  //to the writer and null is given back. otherwise any old error is cleared
  private parseScript(): StoryNode | null {
    try {
      const ast = new Parser().produceAST(this.currentScript());
      this.clearParseError();
      return ast;
    } catch (error) {
      this.showParseError(error);
      return null;
    }
  }

  //shows the parser's error message under the editor and colours the line it's on,
  //if the message says which line
  private showParseError(error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    this.previewError.set(message);
    this.editorView?.dispatch({ effects: setErrorLine.of(lineFromError(error)) });
  }

  //hides the error message and the line colouring once the script parses again
  private clearParseError() {
    this.previewError.set(null);
    this.editorView?.dispatch({ effects: setErrorLine.of(null) });
  }

  //a story needs a title to be published, genres and description can be left blank.
  //spaces don't count, the backend trims them and would turn the title away
  private hasTitle(): boolean {
    return this.state.metadata().title.trim() !== '';
  }

  //shows why the story can't be published under the editor, where Preview's mistakes go
  private showProblem(message: string) {
    this.clearParseError(); //an old line highlight would point at the wrong thing
    this.previewError.set(message);
  }

  //turns the script into story JSON, the one place Preview and Publish both check it.
  //a mistake is shown under the editor with its line coloured, and null is given back
  private scriptJson(): StoryJSON['story'] | null {
    const ast = this.parseScript();
    if (!ast) {
      return null;
    }
    //toJSON also throws when the script has a mistake, e.g. a goto to a flag that doesn't exist
    try {
      //only the story part is kept, so the title and author don't matter here.
      //names are trimmed like Save Draft sends them, so the check matches the backend's
      const characterNames = this.state.characters().map((c) => c.name.trim());
      const backgroundNames = this.state.backgrounds().map((b) => b.background);
      const info = { title: '', author: '', story_id: this.state.storyId() };
      return toJSON(ast, info, characterNames, backgroundNames).story;
    } catch (error) {
      this.showParseError(error);
      return null;
    }
  }

  //sends the title, description, characters, backgrounds and script, then deletes the pictures the story
  //stopped using. throws if any of it fails, except the deletes, which are tried again next time.
  //on a published story the backend keeps all of it as unpublished changes, readers don't see it.
  //gives back whether the story is published
  private async saveToBackend(storyId: string): Promise<boolean> {
    //all read before the first request, so a story opened meanwhile can't send its parts under this id
    const metadata = this.state.metadata();
    const changes = {
      //the backend won't take a blank title, so the story keeps the one it has
      ...(this.hasTitle() ? { title: metadata.title } : {}),
      description: metadata.description,
      characters: toCharacterRequests(this.state.characters()),
      backgrounds: toBackgroundRequests(this.state.backgrounds()),
    };
    const script = this.currentScript();
    const story = await this.storyService.updateStory(storyId, changes);
    await this.storyService.uploadScript(storyId, script);
    await this.assetSync.deleteRemoved(storyId);
    return story.status === 'published';
  }

  //runs Save Draft's or Publish's requests for the open story. only one runs at a time, or their
  //requests would mix. shows the done message when it works and a popup when the backend doesn't
  private async sendToBackend(
    busy: 'saving' | 'publishing',
    failedTitle: string,
    send: (storyId: string) => Promise<string>, //gives back the message for when it worked
  ) {
    if (this.busy() !== null) {
      return;
    }
    this.saveScript(); //keep a local copy first, like Preview does
    this.busy.set(busy);
    this.statusMessage.set(null);
    try {
      this.statusMessage.set(await send(this.state.storyId()));
    } catch (error) {
      this.apiError.set({ title: failedTitle, message: apiReason(error) });
    } finally {
      this.busy.set(null);
    }
  }

  //saves the script, title, description and characters to the backend without publishing
  protected saveDraft() {
    return this.sendToBackend('saving', "Couldn't save the draft", async (storyId) => {
      const published = await this.saveToBackend(storyId);
      return published ? 'Draft saved. Readers will see it once you publish.' : 'Draft saved.';
    });
  }

  //checks the story first and stops before saving anything if it can't be published.
  //then saves the draft, saves the script as the story's chapter, and publishes it
  protected publish() {
    if (this.busy() !== null) {
      return; //checked before the checks too, so they don't show problems while it's busy
    }
    if (!this.hasTitle()) {
      this.showProblem('Give the story a title in Metadata before publishing it.');
      return;
    }
    const script = this.scriptJson();
    if (!script) {
      return; //the mistake is already showing under the editor
    }
    if (script.lines.length === 0) {
      this.showProblem('Write the story before publishing it.');
      return;
    }

    return this.sendToBackend('publishing', "Couldn't publish the story", async (storyId) => {
      //the characters are saved before the chapter, the backend checks its dialogue against them
      await this.saveToBackend(storyId);
      await this.storyService.saveChapter(storyId, script);
      //last, so readers can't see the story until its chapter is saved
      await this.storyService.updateStory(storyId, { status: 'published' });
      this.isPublished.set(true);
      return 'Story published.';
    });
  }
}
