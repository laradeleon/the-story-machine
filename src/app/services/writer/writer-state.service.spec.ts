import { TestBed } from '@angular/core/testing';
import { Draft } from '../../../models/draft';
import { StoryService } from '../stories/story.service';
import { clearAll, loadDraft, saveDraft } from '../shared/saved-values';
import { SAVE_DELAY, WriterStateService } from './writer-state.service';

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// IndexedDB saves are async and the effect doesn't wait for them, so give them a moment to finish
function savesFinished() {
  return wait(10);
}

// a saved draft for a story, with only the script filled in
function draftWithScript(storyId: string, script: string): Draft {
  return {
    story_id: storyId,
    script,
    metadata: { title: '', genres: [], description: '' },
    characters: [],
    updated_at: 0,
  };
}

describe('WriterStateService', () => {
  beforeEach(async () => {
    // clear storage so every test starts the same
    await clearAll();
  });

  it('should open a saved story with its script, metadata and characters', async () => {
    const state = TestBed.inject(WriterStateService);
    await saveDraft({
      ...draftWithScript('story-1', 'Old text'),
      metadata: { title: 'Old', genres: ['Horror'], description: 'Old' },
    });

    // the draft was saved at 0, so the backend copy is newer
    await state.openSavedStory('story-1', {
      script: 'Saved text',
      metadata: { title: 'The Lighthouse', description: 'A storm' },
      characters: [{ name: 'Dave', description: null, emotions: [] }],
      updated_at: 1000,
    });

    expect(state.storyId()).toBe('story-1');
    expect(state.script()).toBe('Saved text');
    // the backend has no genres, so the draft's are kept
    expect(state.metadata()).toEqual({
      title: 'The Lighthouse',
      genres: ['Horror'],
      description: 'A storm',
    });
    expect(state.characters()).toEqual([
      { id: expect.any(String), name: 'Dave', description: '', emotions: [] },
    ]);
  });

  it('should keep the local draft when it is newer than the saved story', async () => {
    const state = TestBed.inject(WriterStateService);
    await saveDraft({
      ...draftWithScript('story-1', 'Unsaved changes'),
      metadata: { title: 'Local title', genres: [], description: '' },
      updated_at: 2000,
    });

    await state.openSavedStory('story-1', {
      script: 'Saved text',
      metadata: { title: 'The Lighthouse', description: 'A storm' },
      characters: [{ name: 'Dave', description: null, emotions: [] }],
      updated_at: 1000,
    });

    expect(state.storyId()).toBe('story-1');
    expect(state.script()).toBe('Unsaved changes');
    expect(state.metadata().title).toBe('Local title');
    expect(state.characters()).toEqual([]);
  });

  it('should use the saved story when there is no local draft', async () => {
    const state = TestBed.inject(WriterStateService);

    await state.openSavedStory('story-1', {
      script: 'Saved text',
      metadata: { title: 'The Lighthouse', description: 'A storm' },
      characters: [],
      updated_at: 0,
    });

    expect(state.script()).toBe('Saved text');
    expect(state.metadata().title).toBe('The Lighthouse');
  });

  it('should set the characters from the backend, keeping pictures of ones with the same name', async () => {
    const state = TestBed.inject(WriterStateService);
    await state.openStory('story-1');
    const image_url = 'https://example.com/a1.webp';
    state.characters.set([
      {
        id: 'c1',
        name: 'Dave',
        description: '',
        emotions: [
          { id: 'e1', emotion: 'happy', image_url, portrait_x: 0, portrait_y: 0, zoom: 100 },
        ],
      },
    ]);

    state.setCharacters([
      {
        name: 'Dave',
        description: 'A farmer',
        emotions: [{ emotion: 'happy', portrait_x: null, portrait_y: null }],
      },
    ]);

    expect(state.characters()).toEqual([
      {
        id: 'c1',
        name: 'Dave',
        description: 'A farmer',
        emotions: [
          { id: 'e1', emotion: 'happy', image_url, portrait_x: 0, portrait_y: 0, zoom: 100 },
        ],
      },
    ]);
  });

  it('should not reload a story that is already open', async () => {
    const state = TestBed.inject(WriterStateService);
    await state.openStory('story-1');
    state.script.set('Not saved yet');

    await state.openStory('story-1');

    expect(state.script()).toBe('Not saved yet');
  });

  it('should save the script straight away', async () => {
    const state = TestBed.inject(WriterStateService);
    await state.openStory('story-1');

    await state.saveScriptNow('Hello, world.');

    expect((await loadDraft('story-1'))!.script).toBe('Hello, world.');
  });

  it('should save the metadata and characters after they change', async () => {
    const state = TestBed.inject(WriterStateService);
    await state.openStory('story-1');

    state.metadata.set({ title: 'The Lighthouse', genres: [], description: '' });
    state.characters.set([{ id: 'c1', name: 'Dave', description: '', emotions: [] }]);
    TestBed.tick(); // the save happens in an effect, so run the effects first
    await wait(SAVE_DELAY);
    await savesFinished();

    const saved = (await loadDraft('story-1'))!;
    expect(saved.metadata.title).toBe('The Lighthouse');
    expect(saved.characters[0].name).toBe('Dave');
    expect(saved.updated_at).toBeGreaterThan(0);
  });

  it('should wait for the changes to stop before saving them', async () => {
    const state = TestBed.inject(WriterStateService);
    await state.openStory('story-1');

    state.characters.set([{ id: 'c1', name: 'Dave', description: '', emotions: [] }]);
    TestBed.tick();
    await savesFinished();

    expect(await loadDraft('story-1')).toBeNull(); // still waiting
  });

  it('should drop the waiting save once the draft is saved straight away', async () => {
    const state = TestBed.inject(WriterStateService);
    await state.openStory('story-1');

    state.characters.set([{ id: 'c1', name: 'Dave', description: '', emotions: [] }]);
    TestBed.tick();
    await state.saveNow();
    const firstSave = (await loadDraft('story-1'))!.updated_at;
    TestBed.tick();
    await wait(SAVE_DELAY);
    await savesFinished();

    // a second save would have a later time
    expect((await loadDraft('story-1'))!.updated_at).toBe(firstSave);
  });

  it('should not save anything before a story is opened', async () => {
    TestBed.inject(WriterStateService);

    TestBed.tick(); // runs the effect with the empty starting values
    await savesFinished();

    expect(await loadDraft('')).toBeNull(); // '' is the id before a story is opened
  });

  it("should restore the story's saved draft", async () => {
    await saveDraft(draftWithScript('story-1', 'Saved text'));
    const state = TestBed.inject(WriterStateService);

    await state.openStory('story-1');

    expect(state.script()).toBe('Saved text');
  });

  it('should start empty when the story has no draft', async () => {
    const state = TestBed.inject(WriterStateService);

    await state.openStory('story-1');

    expect(state.script()).toBeNull();
    expect(state.metadata()).toEqual({ title: '', genres: [], description: '' });
    expect(state.characters()).toEqual([]);
  });

  it('should keep each story separate', async () => {
    await saveDraft(draftWithScript('story-1', 'First story'));
    await saveDraft(draftWithScript('story-2', 'Second story'));
    const state = TestBed.inject(WriterStateService);

    await state.openStory('story-2');

    expect(state.script()).toBe('Second story');
  });

  describe('pictures', () => {
    const oldUrl = 'https://example.blob.core.windows.net/images/story-1/old.webp';
    const newUrl = 'https://example.blob.core.windows.net/images/story-1/new.webp';

    // opens story-1 with one character whose one emotion has oldUrl, moved and zoomed. uploads give back newUrl
    async function storyWithPicture() {
      const state = TestBed.inject(WriterStateService);
      const stories = TestBed.inject(StoryService);
      const upload = vi.spyOn(stories, 'uploadAsset').mockResolvedValue(newUrl);
      const remove = vi.spyOn(stories, 'deleteAsset').mockResolvedValue();
      await state.openStory('story-1');
      state.characters.set([
        {
          id: 'c1',
          name: 'Dave',
          description: '',
          emotions: [
            {
              id: 'e1',
              emotion: 'happy',
              image_url: oldUrl,
              portrait_x: 10,
              portrait_y: 0,
              zoom: 150,
            },
          ],
        },
      ]);
      return { state, upload, remove };
    }

    // an upload that only finishes when finish() is called
    function pendingUpload(upload: ReturnType<typeof vi.fn>) {
      let finish!: (url: string) => void;
      upload.mockReturnValue(new Promise<string>((resolve) => (finish = resolve)));
      return (url: string) => finish(url);
    }

    const urlInStory = (state: WriterStateService) => state.characters()[0].emotions[0].image_url;

    it('should upload a new picture, put it on the emotion centred at 100% and queue the old one', async () => {
      const { state, upload } = await storyWithPicture();
      const picture = new Blob(['y']);

      expect(await state.setEmotionImage('story-1', 'c1', 'e1', picture)).toBe(true);

      expect(upload).toHaveBeenCalledWith('story-1', picture);
      expect(state.characters()[0].emotions[0]).toMatchObject({
        image_url: newUrl,
        portrait_x: 0,
        portrait_y: 0,
        zoom: 100,
      });
      expect(state.removedUrls()).toEqual([oldUrl]);
    });

    it('should save the new picture and the queued old one in the draft before giving back', async () => {
      const { state } = await storyWithPicture();

      await state.setEmotionImage('story-1', 'c1', 'e1', new Blob(['y']));

      // no autosave wait, a reload straight after must not lose the upload
      const saved = (await loadDraft('story-1'))!;
      expect(saved.characters[0].emotions[0].image_url).toBe(newUrl);
      expect(saved.removed_urls).toEqual([oldUrl]);
    });

    it('should mark the emotion as uploading until the upload finishes', async () => {
      const { state, upload } = await storyWithPicture();
      const finish = pendingUpload(upload);

      const setting = state.setEmotionImage('story-1', 'c1', 'e1', new Blob(['y']));
      expect(state.uploading().has('e1')).toBe(true);
      finish(newUrl);
      await setting;

      expect(state.uploading().has('e1')).toBe(false);
    });

    it('should not start a second upload for an emotion that is still uploading', async () => {
      const { state, upload } = await storyWithPicture();
      const finish = pendingUpload(upload);

      const first = state.setEmotionImage('story-1', 'c1', 'e1', new Blob(['y']));
      expect(await state.setEmotionImage('story-1', 'c1', 'e1', new Blob(['z']))).toBe(false);
      finish(newUrl);
      await first;

      expect(upload).toHaveBeenCalledTimes(1);
    });

    it('should not upload when another story was opened since the picture was picked', async () => {
      const { state, upload } = await storyWithPicture();
      await state.openStory('story-2');

      expect(await state.setEmotionImage('story-1', 'c1', 'e1', new Blob(['y']))).toBe(false);
      expect(upload).not.toHaveBeenCalled();
    });

    it('should delete the upload when another story was opened during it', async () => {
      const { state, upload, remove } = await storyWithPicture();
      upload.mockImplementation(async () => {
        await state.openStory('story-2');
        return newUrl;
      });

      expect(await state.setEmotionImage('story-1', 'c1', 'e1', new Blob(['y']))).toBe(false);
      expect(remove).toHaveBeenCalledWith('story-1', newUrl);
      expect(state.uploading().size).toBe(0);
    });

    it('should delete the upload when its emotion was removed during it', async () => {
      const { state, upload, remove } = await storyWithPicture();
      upload.mockImplementation(async () => {
        state.removeEmotion('c1', 'e1');
        return newUrl;
      });

      expect(await state.setEmotionImage('story-1', 'c1', 'e1', new Blob(['y']))).toBe(false);
      expect(remove).toHaveBeenCalledWith('story-1', newUrl);
      expect(state.removedUrls()).toEqual([oldUrl]); // queued by the removal
    });

    it('should throw and keep the old picture when the upload fails', async () => {
      const { state, upload } = await storyWithPicture();
      upload.mockRejectedValue(new Error('offline'));

      await expect(state.setEmotionImage('story-1', 'c1', 'e1', new Blob(['y']))).rejects.toThrow(
        'offline',
      );
      expect(urlInStory(state)).toBe(oldUrl);
      expect(state.removedUrls()).toEqual([]);
      expect(state.uploading().size).toBe(0);
    });

    it('should queue a picture for deletion when it is taken off its emotion', async () => {
      const { state } = await storyWithPicture();

      state.removeEmotionImage('c1', 'e1');
      await savesFinished(); // saved straight away, no autosave wait

      expect(urlInStory(state)).toBeNull();
      expect(state.removedUrls()).toEqual([oldUrl]);
      expect((await loadDraft('story-1'))!.removed_urls).toEqual([oldUrl]);
    });

    it("should queue an emotion's picture when the emotion is removed", async () => {
      const { state } = await storyWithPicture();

      state.removeEmotion('c1', 'e1');

      expect(state.characters()[0].emotions).toEqual([]);
      expect(state.removedUrls()).toEqual([oldUrl]);
    });

    it("should queue a character's pictures when the character is removed", async () => {
      const { state } = await storyWithPicture();

      state.removeCharacter('c1');
      await savesFinished(); // saved straight away, no autosave wait

      expect(state.characters()).toEqual([]);
      expect(state.removedUrls()).toEqual([oldUrl]);
      const saved = (await loadDraft('story-1'))!;
      expect(saved.characters).toEqual([]);
      expect(saved.removed_urls).toEqual([oldUrl]);
    });

    it('should not save a queued picture before a story is opened', async () => {
      const state = TestBed.inject(WriterStateService);
      state.characters.set([
        {
          id: 'c1',
          name: 'Dave',
          description: '',
          emotions: [
            {
              id: 'e1',
              emotion: 'happy',
              image_url: oldUrl,
              portrait_x: 0,
              portrait_y: 0,
              zoom: 100,
            },
          ],
        },
      ]);

      state.removeCharacter('c1');
      await savesFinished();

      expect(await loadDraft('')).toBeNull(); // '' is the id before a story is opened
    });

    it('should not queue a picture another emotion still uses', async () => {
      const { state } = await storyWithPicture();
      const [happy] = state.characters()[0].emotions;
      state.characters.update(([dave]) => [{ ...dave, emotions: [happy, { ...happy, id: 'e2' }] }]);

      state.removeEmotion('c1', 'e1');

      expect(state.removedUrls()).toEqual([]);
    });

    it('should queue the pictures of emotions the backend no longer has', async () => {
      const { state } = await storyWithPicture();

      state.setCharacters([{ name: 'Dave', description: null, emotions: [] }]);

      expect(state.removedUrls()).toEqual([oldUrl]);
    });

    it('should not queue a picture the backend still has', async () => {
      const { state } = await storyWithPicture();

      state.setCharacters([
        {
          name: 'Dave',
          description: null,
          emotions: [{ emotion: 'happy', portrait_x: null, portrait_y: null }],
        },
      ]);

      expect(state.removedUrls()).toEqual([]);
    });

    it('should keep the queue when the story is reopened', async () => {
      const { state } = await storyWithPicture();
      state.removeEmotionImage('c1', 'e1');
      await state.saveNow();

      TestBed.resetTestingModule();
      const reloaded = TestBed.inject(WriterStateService);
      await reloaded.openStory('story-1');

      expect(reloaded.removedUrls()).toEqual([oldUrl]);
    });

    it('should drop the pictures of older drafts, which were never uploaded', async () => {
      const emotion = { id: 'e1', emotion: 'happy', image: { asset_id: 'a1', url: null } };
      const character = { id: 'c1', name: 'Dave', description: '', emotions: [emotion] };
      await saveDraft({
        ...draftWithScript('story-1', ''),
        characters: [character] as unknown as Draft['characters'],
      });
      const state = TestBed.inject(WriterStateService);

      await state.openStory('story-1');

      expect(state.characters()[0].emotions).toEqual([
        { id: 'e1', emotion: 'happy', image_url: null },
      ]);
    });
  });

  describe('background pictures', () => {
    const oldUrl = 'https://example.blob.core.windows.net/images/story-1/cabin.webp';
    const newUrl = 'https://example.blob.core.windows.net/images/story-1/forest.webp';

    // opens story-1 with one background whose picture is oldUrl, moved and zoomed. uploads give back newUrl
    async function storyWithBackground() {
      const state = TestBed.inject(WriterStateService);
      const stories = TestBed.inject(StoryService);
      const upload = vi.spyOn(stories, 'uploadAsset').mockResolvedValue(newUrl);
      const remove = vi.spyOn(stories, 'deleteAsset').mockResolvedValue();
      await state.openStory('story-1');
      state.backgrounds.set([
        {
          id: 'b1',
          background: 'Cabin',
          image_url: oldUrl,
          portrait_x: 10,
          portrait_y: 5,
          zoom: 150,
        },
      ]);
      return { state, upload, remove };
    }

    it('should upload a new picture, put it on the background centred at 100% and queue the old one', async () => {
      const { state, upload } = await storyWithBackground();
      const picture = new Blob(['y']);

      expect(await state.setBackgroundImage('story-1', 'b1', picture)).toBe(true);

      expect(upload).toHaveBeenCalledWith('story-1', picture);
      expect(state.backgrounds()[0]).toMatchObject({
        image_url: newUrl,
        portrait_x: 0,
        portrait_y: 0,
        zoom: 100,
      });
      expect(state.removedUrls()).toEqual([oldUrl]);
      // saved straight away, a reload must not lose the upload
      const saved = (await loadDraft('story-1'))!;
      expect(saved.backgrounds![0].image_url).toBe(newUrl);
      expect(saved.removed_urls).toEqual([oldUrl]);
    });

    it('should mark the background as uploading and not start a second upload for it', async () => {
      const { state, upload } = await storyWithBackground();
      let finish!: (url: string) => void;
      upload.mockReturnValue(new Promise<string>((resolve) => (finish = resolve)));

      const first = state.setBackgroundImage('story-1', 'b1', new Blob(['y']));
      expect(state.uploading().has('b1')).toBe(true);
      expect(await state.setBackgroundImage('story-1', 'b1', new Blob(['z']))).toBe(false);
      finish(newUrl);
      await first;

      expect(upload).toHaveBeenCalledTimes(1);
      expect(state.uploading().has('b1')).toBe(false);
    });

    it('should delete the upload when its background was removed during it', async () => {
      const { state, upload, remove } = await storyWithBackground();
      upload.mockImplementation(async () => {
        state.removeBackground('b1');
        return newUrl;
      });

      expect(await state.setBackgroundImage('story-1', 'b1', new Blob(['y']))).toBe(false);
      expect(remove).toHaveBeenCalledWith('story-1', newUrl);
      expect(state.removedUrls()).toEqual([oldUrl]); // queued by the removal
    });

    it('should delete the upload when another story was opened during it', async () => {
      const { state, upload, remove } = await storyWithBackground();
      upload.mockImplementation(async () => {
        await state.openStory('story-2');
        return newUrl;
      });

      expect(await state.setBackgroundImage('story-1', 'b1', new Blob(['y']))).toBe(false);
      expect(remove).toHaveBeenCalledWith('story-1', newUrl);
    });

    it('should queue the picture when it is taken off the background, keeping the background', async () => {
      const { state } = await storyWithBackground();

      state.removeBackgroundImage('b1');

      expect(state.backgrounds()[0]).toMatchObject({ background: 'Cabin', image_url: null });
      expect(state.removedUrls()).toEqual([oldUrl]);
    });

    it('should not queue a picture an emotion still uses', async () => {
      const { state } = await storyWithBackground();
      state.characters.set([
        {
          id: 'c1',
          name: 'Dave',
          description: '',
          emotions: [
            {
              id: 'e1',
              emotion: 'happy',
              image_url: oldUrl,
              portrait_x: 0,
              portrait_y: 0,
              zoom: 100,
            },
          ],
        },
      ]);

      state.removeBackground('b1');

      expect(state.backgrounds()).toEqual([]);
      expect(state.removedUrls()).toEqual([]);
    });

    it('should not queue an emotion picture a background still uses', async () => {
      const { state } = await storyWithBackground();
      state.characters.set([
        {
          id: 'c1',
          name: 'Dave',
          description: '',
          emotions: [
            {
              id: 'e1',
              emotion: 'happy',
              image_url: oldUrl,
              portrait_x: 0,
              portrait_y: 0,
              zoom: 100,
            },
          ],
        },
      ]);

      state.removeCharacter('c1');

      expect(state.removedUrls()).toEqual([]);
    });

    it('should keep the backgrounds when the story is reopened, and start drafts without them empty', async () => {
      const { state } = await storyWithBackground();
      await state.saveNow();
      await saveDraft(draftWithScript('story-2', 'Older draft')); // saved before backgrounds existed

      TestBed.resetTestingModule();
      const reloaded = TestBed.inject(WriterStateService);
      await reloaded.openStory('story-1');
      expect(reloaded.backgrounds()[0].background).toBe('Cabin');

      await reloaded.openStory('story-2');
      expect(reloaded.backgrounds()).toEqual([]);
    });
  });

  it('should save the open story before switching to another', async () => {
    const state = TestBed.inject(WriterStateService);
    await state.openStory('story-1');
    state.script.set('Unsaved change'); // not saved yet, the effect hasn't run

    await state.openStory('story-2');

    expect((await loadDraft('story-1'))!.script).toBe('Unsaved change');
    expect(state.script()).toBeNull();
  });

  it('should open stories one at a time when asked to open two at once', async () => {
    const state = TestBed.inject(WriterStateService);
    await state.openStory('story-1');
    state.script.set('Unsaved change');

    await Promise.all([state.openStory('story-2'), state.openStory('story-3')]);

    expect((await loadDraft('story-1'))!.script).toBe('Unsaved change');
    expect(state.storyId()).toBe('story-3');
  });
});
