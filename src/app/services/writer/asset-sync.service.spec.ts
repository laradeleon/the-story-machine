import { TestBed } from '@angular/core/testing';
import { clearAll } from '../shared/saved-values';
import { StoryService } from '../stories/story.service';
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
