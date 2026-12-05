import { TestBed } from '@angular/core/testing';
import { AssetRef } from '../../../models/asset';
import { clearAll, loadDraft, loadStoryAssets } from '../shared/saved-values';
import { StoryService } from '../stories/story.service';
import { AssetService } from './asset.service';
import { AssetSyncService } from './asset-sync.service';
import { WriterStateService } from './writer-state.service';

const azureUrl = 'https://example.blob.core.windows.net/images/story-1/a.webp';

describe('AssetSyncService', () => {
  let state: WriterStateService;
  let sync: AssetSyncService;
  let stories: StoryService;

  beforeEach(async () => {
    await clearAll();
    state = TestBed.inject(WriterStateService);
    sync = TestBed.inject(AssetSyncService);
    stories = TestBed.inject(StoryService);
    await state.openStory('story-1');
  });

  // gives story-1 one character whose only emotion has this picture
  function useImage(image: AssetRef) {
    state.characters.set([
      {
        id: 'c1',
        name: 'Dave',
        description: '',
        emotions: [{ id: 'e1', emotion: 'happy', image, portrait_x: 0, portrait_y: 0, zoom: 100 }],
      },
    ]);
  }

  const imageInStory = () => state.characters()[0].emotions[0].image;

  describe('uploadNew', () => {
    it('should upload a picture only on this device and put its url in the story', async () => {
      const image = await TestBed.inject(AssetService).add('story-1', new Blob(['x']));
      useImage(image);
      const upload = vi.spyOn(stories, 'uploadAsset').mockResolvedValue(azureUrl);

      await sync.uploadNew('story-1');

      expect(upload).toHaveBeenCalledWith('story-1', expect.any(Blob));
      expect(imageInStory()).toEqual({ asset_id: image.asset_id, url: azureUrl });
      expect((await loadDraft('story-1'))!.characters[0].emotions[0].image!.url).toBe(azureUrl);
      expect(await loadStoryAssets('story-1')).toEqual([]); // the local copy is dropped
    });

    it('should not upload a picture that is uploaded already', async () => {
      useImage({ asset_id: 'a1', url: azureUrl });
      const upload = vi.spyOn(stories, 'uploadAsset');

      await sync.uploadNew('story-1');

      expect(upload).not.toHaveBeenCalled();
    });

    it('should skip a picture whose local copy is gone', async () => {
      useImage({ asset_id: 'missing', url: null });
      const upload = vi.spyOn(stories, 'uploadAsset');

      await sync.uploadNew('story-1');

      expect(upload).not.toHaveBeenCalled();
    });

    it('should delete the upload when the emotion was removed while it was uploading', async () => {
      useImage(await TestBed.inject(AssetService).add('story-1', new Blob(['x'])));
      vi.spyOn(stories, 'uploadAsset').mockImplementation(async () => {
        state.removeEmotion('c1', 'e1');
        return azureUrl;
      });
      const remove = vi.spyOn(stories, 'deleteAsset').mockResolvedValue();

      await sync.uploadNew('story-1');

      expect(remove).toHaveBeenCalledWith('story-1', azureUrl);
    });

    it('should fail and keep the local copy when the upload fails', async () => {
      const image = await TestBed.inject(AssetService).add('story-1', new Blob(['x']));
      useImage(image);
      vi.spyOn(stories, 'uploadAsset').mockRejectedValue(new Error('offline'));

      await expect(sync.uploadNew('story-1')).rejects.toThrow('offline');
      expect(imageInStory()!.url).toBeNull();
      expect(await loadStoryAssets('story-1')).toHaveLength(1);
    });
  });

  describe('deleteRemoved', () => {
    const otherUrl = 'https://example.blob.core.windows.net/images/story-1/b.webp';

    it('should delete each removed picture and empty the queue', async () => {
      state.removedUrls.set([azureUrl, otherUrl]);
      const remove = vi.spyOn(stories, 'deleteAsset').mockResolvedValue();

      await sync.deleteRemoved('story-1');

      expect(remove).toHaveBeenCalledWith('story-1', azureUrl);
      expect(remove).toHaveBeenCalledWith('story-1', otherUrl);
      expect(state.removedUrls()).toEqual([]);
    });

    it('should keep the pictures that could not be deleted for the next save', async () => {
      state.removedUrls.set([azureUrl, otherUrl]);
      vi.spyOn(stories, 'deleteAsset').mockImplementation(async (_, url) => {
        if (url === otherUrl) {
          throw new Error('offline');
        }
      });

      await sync.deleteRemoved('story-1');

      expect(state.removedUrls()).toEqual([otherUrl]);
    });

    it("should not delete another story's pictures", async () => {
      state.removedUrls.set([azureUrl]);
      const remove = vi.spyOn(stories, 'deleteAsset');

      await sync.deleteRemoved('story-2');

      expect(remove).not.toHaveBeenCalled();
    });
  });
});
