import { computed, Injectable, signal } from '@angular/core';
import { Character } from '../../models/story';
import { DEFAULT_EMOTION, nameKey, portraitOf } from '../rules/characters-rules';

// the most characters on screen at once
export const MAX_ON_SCREEN = 3;

// the widest one portrait can be, as a % of the screen width, so a lone character isn't huge
const MAX_PORTRAIT_WIDTH = 40;

// one character on screen and the emotion they're showing
export interface OnScreen {
  name: string;
  portrait: string; // the emotion's name, e.g. "happy"
}

// where one character goes, worked out from how many are on screen
export interface ScreenSlot extends OnScreen {
  left: number; // the middle of the portrait, as a % of the screen width
  width: number; // the widest the portrait can be, as a % of the screen width
  greyed: boolean; // true while someone else is talking
}

// the characters on screen, left to right in the order they came on, and who is talking.
// it doesn't decide when characters come or go, whoever uses it does.
// not providedIn root: each page that shows characters provides its own
@Injectable()
export class PortraitManager {
  private list = signal<OnScreen[]>([]);
  private speakerName = signal<string | null>(null);
  // the last emotion each character showed, on screen or not, so a line naming none keeps it
  private lastEmotions = signal<Record<string, string>>({});

  readonly onScreen = this.list.asReadonly();
  readonly speaker = this.speakerName.asReadonly();
  readonly emotions = this.lastEmotions.asReadonly();

  // where the pictures are found. null until useCharacters() is called, and then every emotion counts as having one
  private characters: (() => Character[]) | null = null;

  // the characters whose pictures decide who can go on screen, e.g. the chapter's
  useCharacters(characters: () => Character[]) {
    this.characters = characters;
  }

  // the screen split into equal columns, one each, centred in it. everyone but the speaker greyed out
  readonly slots = computed((): ScreenSlot[] => {
    const list = this.list();
    const speaker = this.speakerName();
    return list.map((entry, i) => ({
      ...entry,
      left: ((i + 0.5) / list.length) * 100,
      width: Math.min(MAX_PORTRAIT_WIDTH, 100 / list.length),
      greyed: speaker !== null && nameKey(speaker) !== nameKey(entry.name),
    }));
  });

  // puts a character on the right, or changes the emotion of one already on. a 4th pushes off the one on longest.
  // without a portrait they show the last emotion they had, or the default one.
  // an emotion with no picture doesn't take a slot: someone already on keeps the picture they have
  add(name: string, portrait?: string | null) {
    if (portrait) {
      this.lastEmotions.update((emotions) => ({ ...emotions, [nameKey(name)]: portrait }));
    }
    const shown = this.lastEmotions()[nameKey(name)] ?? DEFAULT_EMOTION;
    if (!this.hasPicture(name, shown)) {
      return;
    }
    this.list.update((list) => {
      const i = indexOf(list, name);
      if (i !== -1) {
        return list.map((entry, j) => (j === i ? { ...entry, portrait: shown } : entry));
      }
      return [...list, { name, portrait: shown }].slice(-MAX_ON_SCREEN);
    });
    this.forgetMissingSpeaker();
  }

  // puts back emotions saved earlier, e.g. when the reader resumes
  rememberEmotions(emotions: Record<string, string>) {
    this.lastEmotions.set({ ...emotions });
  }

  // takes one character off screen
  remove(name: string) {
    this.list.update((list) => list.filter((entry) => nameKey(entry.name) !== nameKey(name)));
    this.forgetMissingSpeaker();
  }

  // takes everyone off screen and forgets their emotions
  clear() {
    this.list.set([]);
    this.speakerName.set(null);
    this.lastEmotions.set({});
  }

  // makes this character the one talking, bringing them on if they aren't already
  speak(name: string, portrait?: string | null) {
    this.add(name, portrait);
    this.speakerName.set(name);
  }

  // nobody is talking (e.g. prose), so nobody is greyed out
  stopSpeaking() {
    this.speakerName.set(null);
  }

  private hasPicture(name: string, portrait: string): boolean {
    return !this.characters || portraitOf(this.characters(), name, portrait) !== null;
  }

  // the speaker can't be someone who was just taken off
  private forgetMissingSpeaker() {
    const speaker = this.speakerName();
    if (speaker !== null && indexOf(this.list(), speaker) === -1) {
      this.speakerName.set(null);
    }
  }
}

// where the character is in the list, -1 if not on screen. names match ignoring case and spaces
function indexOf(list: OnScreen[], name: string): number {
  return list.findIndex((entry) => nameKey(entry.name) === nameKey(name));
}
