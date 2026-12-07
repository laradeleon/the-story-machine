import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { Chapter } from '../../../models/chapter';
import { StoryJSON } from '../../../models/story';
import { load, save } from '../shared/saved-values';
import { WriterStateService } from './writer-state.service';

// the key the previewed script is saved under in the browser's IndexedDB
const CHAPTER_KEY = 'story-machine:preview-chapter';

// what Preview saves: the chapter without its characters and backgrounds
type PreviewScript = Omit<Chapter, 'characters' | 'backgrounds'>;

// passes the writer's parsed script to the reader when Preview is pressed.
// the writer and reader are different pages, a 'root' service is shared by both
// and stays alive when moving from one page to the other.
// also saved in IndexedDB so refreshing the /preview page still plays it
@Injectable({ providedIn: 'root' }) // global singleton
export class PreviewService {
  private state = inject(WriterStateService); // the title and characters come from the writer

  // the title and lines from the last Preview press
  private script = signal<PreviewScript | null>(null);

  // the chapter for the reader to play. characters and backgrounds aren't saved with it but always come
  // from the writer, so pictures uploaded or removed since Preview was pressed still show right
  chapter = computed((): Chapter | null => {
    const script = this.script();
    return (
      script && {
        ...script,
        characters: this.state.characters(),
        backgrounds: this.state.backgrounds(),
      }
    );
  });

  // false until restore() runs, so the empty start value isn't saved over the saved script
  private restored = signal(false);

  constructor() {
    // whenever the script changes (after restoring), save the new value
    effect(() => {
      const script = this.script();
      if (this.restored()) save(CHAPTER_KEY, script);
    });
  }

  // puts the saved script back, unless a newer one was built while loading
  async restore() {
    const saved = await load<(PreviewScript & Partial<Chapter>) | null>(CHAPTER_KEY, null);
    if (this.script() === null && saved) {
      // previews saved before this change also have characters, those are out of date
      this.script.set({ title: saved.title, lines: saved.lines });
    }
    this.restored.set(true);
  }

  // makes the chapter the reader plays from the script's story JSON (the writer has already
  // checked it for mistakes), with the title from the metadata popup
  buildPreview(script: StoryJSON['story']) {
    this.script.set({
      title: this.state.metadata().title || 'Untitled Story',
      lines: script.lines,
    });
  }
}
