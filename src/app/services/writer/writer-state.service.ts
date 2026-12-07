import { computed, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';
import { CharacterResponse } from '../../../models/api';
import { Draft } from '../../../models/draft';
import { SavedStory } from '../../../models/saved-story';
import { Background, Character } from '../../../models/story';
import { StoryMetadata } from '../../../models/story-metadata';
import {
  backgroundUrlsOf,
  findBackground,
  fromSavedBackgrounds,
  removeBackground,
  updateBackground,
} from '../../rules/backgrounds-rules';
import {
  findEmotion,
  fromCharacterResponses,
  fromSavedCharacters,
  imageUrlsOf,
  placementFields,
  removeCharacter,
  removeEmotion,
  updateEmotion,
} from '../../rules/characters-rules';
import { defaultPlacement } from '../../rules/placement';
import { StoryService } from '../stories/story.service';
import { loadDraft, saveDraft } from '../shared/saved-values';

// ms to wait after the last change before saving, so a burst of changes is one save
export const SAVE_DELAY = 500;

function emptyMetadata(): StoryMetadata {
  return { title: '', genres: [], description: '' };
}

// a just-uploaded picture's fields, centred at 100%
function newPicture(url: string) {
  return { image_url: url, ...placementFields(defaultPlacement) };
}

// the writer's work on the open story, autosaved to IndexedDB as one draft per story
@Injectable({ providedIn: 'root' })
export class WriterStateService {
  private stories = inject(StoryService);

  storyId = signal(''); // the backend's id for the open story, '' until openStory() runs
  script = signal<string | null>(null); // the editor text
  metadata = signal<StoryMetadata>(emptyMetadata());
  characters = signal<Character[]>([]);
  backgrounds = signal<Background[]>([]);
  // uploaded pictures the story stopped using, deleted from Azure on the next Save Draft or Publish
  removedUrls = signal<string[]>([]);
  // ids of the emotions and backgrounds whose picture is being uploaded
  uploading = signal<ReadonlySet<string>>(new Set());

  // false until openStory() has loaded the draft, so the empty starting values aren't saved over it
  private opened = false;

  // when the open story's draft was last saved, null if it had none or it couldn't be read
  private draftUpdatedAt: number | null = null;

  // the latest openStory call, so opens run one at a time
  private opening: Promise<void> = Promise.resolve();

  // the draft as it's saved (updated_at is added when saving)
  private draft = computed<Omit<Draft, 'updated_at'>>(() => ({
    story_id: this.storyId(),
    script: this.script(),
    metadata: this.metadata(),
    characters: this.characters(),
    backgrounds: this.backgrounds(),
    removed_urls: this.removedUrls(),
  }));

  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  // the draft last saved or loaded, so the effect doesn't save it again
  private lastSaved: Omit<Draft, 'updated_at'> | null = null;

  constructor() {
    // save once the draft stops changing
    effect(() => {
      const draft = this.draft();
      if (this.opened && draft !== this.lastSaved) this.saveLater();
    });
    inject(DestroyRef).onDestroy(() => this.cancelSaveLater());
  }

  // saves the open story, then loads another one, waiting for any open already running
  openStory(storyId: string): Promise<void> {
    const open = () => this.switchStory(storyId);
    this.opening = this.opening.then(open, open);
    return this.opening;
  }

  // loads a story (empty if it has no draft), saving the open one first. does nothing if it's already open
  private async switchStory(storyId: string) {
    if (this.opened && this.storyId() === storyId) {
      return;
    }
    if (this.opened) {
      this.opened = false;
      await this.saveNow();
    }

    let saved: Draft | null = null;
    try {
      saved = await loadDraft(storyId);
    } catch {
      // opens empty, like a story with no draft
    }
    this.storyId.set(storyId);
    this.draftUpdatedAt = saved?.updated_at ?? null;
    this.script.set(saved?.script ?? null);
    this.metadata.set(saved?.metadata ?? emptyMetadata());
    this.characters.set(fromSavedCharacters(saved?.characters ?? []));
    this.backgrounds.set(fromSavedBackgrounds(saved?.backgrounds ?? []));
    this.removedUrls.set(saved?.removed_urls ?? []);
    this.lastSaved = this.draft();
    this.opened = true;
  }

  // removes a character and queues its pictures for deletion
  removeCharacter(id: string) {
    const removed = this.characters().find((c) => c.id === id);
    this.characters.update((characters) => removeCharacter(characters, id));
    this.queueDeletion(...imageUrlsOf(removed ? [removed] : []));
  }

  // removes an emotion and queues its picture for deletion
  removeEmotion(characterId: string, emotionId: string) {
    this.changeEmotionAndQueueImage(characterId, emotionId, (characters) =>
      removeEmotion(characters, characterId, emotionId),
    );
  }

  // takes away an emotion's picture, keeping the emotion
  removeEmotionImage(characterId: string, emotionId: string) {
    this.changeEmotionAndQueueImage(characterId, emotionId, (characters) =>
      updateEmotion(characters, characterId, emotionId, (e) => ({ ...e, image_url: null })),
    );
  }

  // uploads a picture and puts it on an emotion, queueing the old one for deletion. gives back false if
  // that emotion is already uploading, or the story changed or the emotion went during the upload.
  // throws if the upload fails
  setEmotionImage(
    storyId: string,
    characterId: string,
    emotionId: string,
    picture: Blob,
  ): Promise<boolean> {
    return this.uploadPicture(storyId, emotionId, picture, (url) => {
      const emotion = findEmotion(this.characters(), characterId, emotionId);
      if (!emotion) {
        return false;
      }
      this.characters.update((characters) =>
        updateEmotion(characters, characterId, emotionId, (e) => ({ ...e, ...newPicture(url) })),
      );
      this.queueDeletion(emotion.image_url);
      return true;
    });
  }

  // removes a background and queues its picture for deletion
  removeBackground(id: string) {
    const removed = findBackground(this.backgrounds(), id);
    this.backgrounds.update((backgrounds) => removeBackground(backgrounds, id));
    this.queueDeletion(removed?.image_url);
  }

  // takes away a background's picture, keeping the background
  removeBackgroundImage(id: string) {
    const removed = findBackground(this.backgrounds(), id);
    this.backgrounds.update((backgrounds) =>
      updateBackground(backgrounds, id, (b) => ({ ...b, image_url: null })),
    );
    this.queueDeletion(removed?.image_url);
  }

  // setEmotionImage for a background
  setBackgroundImage(storyId: string, backgroundId: string, picture: Blob): Promise<boolean> {
    return this.uploadPicture(storyId, backgroundId, picture, (url) => {
      const background = findBackground(this.backgrounds(), backgroundId);
      if (!background) {
        return false;
      }
      this.backgrounds.update((backgrounds) =>
        updateBackground(backgrounds, backgroundId, (b) => ({ ...b, ...newPicture(url) })),
      );
      this.queueDeletion(background.image_url);
      return true;
    });
  }

  // replaces the characters with ones from the backend, keeping pictures of any with the same names
  setCharacters(characters: CharacterResponse[]) {
    const before = imageUrlsOf(this.characters());
    this.characters.set(fromCharacterResponses(characters, this.characters()));
    this.queueDeletion(...before);
  }

  // opens a saved story, using the backend's script, metadata and characters unless the local
  // draft is newer. the draft's genres and pictures are kept since the backend doesn't have them yet
  async openSavedStory(storyId: string, saved: SavedStory) {
    await this.openStory(storyId);
    // the draft has changes the backend doesn't, keep them
    if (this.draftUpdatedAt !== null && this.draftUpdatedAt > saved.updated_at) {
      return;
    }
    this.script.set(saved.script);
    this.metadata.update((metadata) => ({ ...metadata, ...saved.metadata }));
    this.setCharacters(saved.characters);
  }

  saveScriptNow(script: string) {
    this.script.set(script);
    return this.saveNow();
  }

  // saves the draft straight away, replacing any save that was waiting
  saveNow(): Promise<boolean> {
    this.cancelSaveLater();
    const draft = this.draft();
    this.lastSaved = draft;
    return saveDraft({ ...draft, updated_at: Date.now() });
  }

  private saveLater() {
    this.cancelSaveLater();
    this.saveTimer = setTimeout(() => void this.saveNow(), SAVE_DELAY);
  }

  private cancelSaveLater() {
    if (this.saveTimer !== null) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
  }

  // applies a change that takes away an emotion's picture, then queues that picture for deletion
  private changeEmotionAndQueueImage(
    characterId: string,
    emotionId: string,
    change: (characters: Character[]) => Character[],
  ) {
    const removed = findEmotion(this.characters(), characterId, emotionId);
    this.characters.update(change);
    this.queueDeletion(removed?.image_url);
  }

  // uploads a picture while id (an emotion's or background's) is marked uploading, then gives its url to
  // place, which puts it in the story and gives back false if what it was for has gone. gives back false
  // if id is already uploading, or the story changed or place couldn't use it. throws if the upload fails
  private async uploadPicture(
    storyId: string,
    id: string,
    picture: Blob,
    place: (url: string) => boolean,
  ): Promise<boolean> {
    if (this.storyId() !== storyId || this.uploading().has(id)) {
      return false;
    }
    this.setUploading(id, true);
    try {
      const url = await this.stories.uploadAsset(storyId, picture);
      // checked again, the writer may have switched stories or removed what it was for meanwhile
      if (this.storyId() !== storyId || !place(url)) {
        // nothing uses it, so don't leave it in Azure
        void this.stories.deleteAsset(storyId, url).catch(() => undefined);
        return false;
      }
      // saved straight away, so a reload can't lose the only record of the uploaded picture
      await this.saveIfStory();
      return true;
    } finally {
      this.setUploading(id, false);
    }
  }

  // queues pictures to delete on the next Save Draft or Publish, skipping any the characters or
  // backgrounds still use. not deleted straight away, since the backend may still use them until then.
  // saved straight away, so the draft on disk never points at a picture Save Draft has deleted
  private queueDeletion(...urls: (string | null | undefined)[]) {
    const used = new Set([
      ...imageUrlsOf(this.characters()),
      ...backgroundUrlsOf(this.backgrounds()),
    ]);
    const unused = urls.filter((url): url is string => !!url && !used.has(url));
    if (unused.length > 0) {
      this.removedUrls.update((queued) => [...new Set([...queued, ...unused])]);
      void this.saveIfStory();
    }
  }

  // saves now unless no story has been opened yet, which would save a draft with no story id
  private async saveIfStory() {
    if (this.storyId()) {
      await this.saveNow();
    }
  }

  private setUploading(emotionId: string, uploading: boolean) {
    this.uploading.update((ids) => {
      const next = new Set(ids);
      if (uploading) {
        next.add(emotionId);
      } else {
        next.delete(emotionId);
      }
      return next;
    });
  }
}
