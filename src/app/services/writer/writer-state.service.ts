import { computed, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';
import { CharacterResponse } from '../../../models/api';
import { AssetRef } from '../../../models/asset';
import { Draft } from '../../../models/draft';
import { SavedStory } from '../../../models/saved-story';
import { Character } from '../../../models/story';
import { StoryMetadata } from '../../../models/story-metadata';
import {
  findEmotion,
  fromCharacterResponses,
  imagesOf,
  placementFields,
  removeCharacter,
  removeEmotion,
  setImageUrl,
  updateEmotion,
} from '../../rules/characters-rules';
import { defaultPlacement } from '../../rules/placement';
import { AssetService } from './asset.service';
import { loadDraft, saveDraft } from '../shared/saved-values';

// ms to wait after the last change before saving, so a burst of changes is one save
export const SAVE_DELAY = 500;

function emptyMetadata(): StoryMetadata {
  return { title: '', genres: [], description: '' };
}

// the writer's work on the open story, autosaved to IndexedDB as one draft per story
@Injectable({ providedIn: 'root' })
export class WriterStateService {
  private assets = inject(AssetService);

  storyId = signal(''); // the backend's id for the open story, '' until openStory() runs
  script = signal<string | null>(null); // the editor text
  metadata = signal<StoryMetadata>(emptyMetadata());
  characters = signal<Character[]>([]);
  // uploaded pictures the story stopped using, deleted from Azure on the next Save Draft or Publish
  removedUrls = signal<string[]>([]);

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
    let loaded = true;
    try {
      saved = await loadDraft(storyId);
    } catch {
      loaded = false;
    }
    this.storyId.set(storyId);
    this.draftUpdatedAt = saved?.updated_at ?? null;
    this.script.set(saved?.script ?? null);
    this.metadata.set(saved?.metadata ?? emptyMetadata());
    this.characters.set(saved?.characters ?? []);
    this.removedUrls.set(saved?.removed_urls ?? []);
    // null if the draft couldn't be read, so no picture is thrown away as unused
    const used = loaded
      ? new Set(imagesOf(this.characters()).map((image) => image.asset_id))
      : null;
    await this.assets.restore(storyId, used);
    this.lastSaved = this.draft();
    this.opened = true;
  }

  // removes a character and throws away its pictures
  removeCharacter(id: string) {
    const removed = this.characters().find((c) => c.id === id);
    this.characters.update((characters) => removeCharacter(characters, id));
    void this.saveThenForget(...imagesOf(removed ? [removed] : []));
  }

  // removes an emotion and throws away its picture
  removeEmotion(characterId: string, emotionId: string) {
    this.changeEmotionAndForgetImage(characterId, emotionId, (characters) =>
      removeEmotion(characters, characterId, emotionId),
    );
  }

  // throws away an emotion's picture, keeping the emotion
  removeEmotionImage(characterId: string, emotionId: string) {
    this.changeEmotionAndForgetImage(characterId, emotionId, (characters) =>
      updateEmotion(characters, characterId, emotionId, (e) => ({ ...e, image: null })),
    );
  }

  // puts a new picture on an emotion, unless the story changed or the emotion is gone (gives back false)
  async setEmotionImage(
    storyId: string,
    characterId: string,
    emotionId: string,
    picture: Blob,
  ): Promise<boolean> {
    if (this.storyId() !== storyId) {
      return false;
    }
    const image = await this.assets.add(storyId, picture);
    // checked again, the writer may have switched stories while it was stored
    const emotion = findEmotion(this.characters(), characterId, emotionId);
    if (this.storyId() !== storyId || !emotion) {
      await this.assets.forget(image.asset_id);
      return false;
    }

    this.characters.update((characters) =>
      updateEmotion(characters, characterId, emotionId, (e) => ({
        ...e,
        image,
        ...placementFields(defaultPlacement),
      })),
    );
    await this.saveThenForget(emotion.image);
    return true;
  }

  // swaps a local picture for its Azure url, dropping the local copy only once that's saved.
  // gives back false if the open story doesn't use the picture (e.g. it was removed during the upload)
  async assetUploaded(assetId: string, url: string): Promise<boolean> {
    if (!imagesOf(this.characters()).some((image) => image.asset_id === assetId)) {
      return false;
    }
    this.characters.update((characters) => setImageUrl(characters, assetId, url));
    if (await this.saveNow()) {
      await this.assets.forget(assetId);
    }
    return true;
  }

  // replaces the characters with ones from the backend, keeping pictures of any with the same names
  setCharacters(characters: CharacterResponse[]) {
    const before = imagesOf(this.characters());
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

  // applies a change that takes away an emotion's picture, then throws that picture away
  private changeEmotionAndForgetImage(
    characterId: string,
    emotionId: string,
    change: (characters: Character[]) => Character[],
  ) {
    const removed = findEmotion(this.characters(), characterId, emotionId);
    this.characters.update(change);
    void this.saveThenForget(removed?.image);
  }

  // saves first so the draft never points at a deleted picture. if the save fails they're kept, restore() clears them later.
  // uploaded ones are queued straight away, since nothing is deleted from Azure until Save Draft or Publish
  private async saveThenForget(...images: (AssetRef | null | undefined)[]) {
    this.queueDeletion(...images);
    if (await this.saveNow()) {
      this.forget(...images);
    }
  }

  // queues the urls of uploaded pictures for deletion, skipping any the characters still use
  private queueDeletion(...images: (AssetRef | null | undefined)[]) {
    const used = new Set(imagesOf(this.characters()).map((image) => image.url));
    const urls = images.flatMap((image) => (image?.url && !used.has(image.url) ? [image.url] : []));
    if (urls.length > 0) {
      this.removedUrls.update((queued) => [...new Set([...queued, ...urls])]);
    }
  }

  // throws away pictures, skipping missing ones. not waited for
  private forget(...images: (AssetRef | null | undefined)[]) {
    for (const image of images) {
      if (image) {
        void this.assets.forget(image.asset_id);
      }
    }
  }
}
