import { inject, Injectable } from '@angular/core';
import { StoryService } from '../stories/story.service';
import { WriterStateService } from './writer-state.service';

// deletes the pictures the open story stopped using from Azure, on Save Draft and Publish.
// on a published story the backend keeps ones readers still see until it's published again
@Injectable({ providedIn: 'root' })
export class AssetSyncService {
  private stories = inject(StoryService);
  private state = inject(WriterStateService);

  // deletes the uploaded pictures the story stopped using. ones that fail stay queued for the next save
  async deleteRemoved(storyId: string) {
    if (this.state.storyId() !== storyId) {
      return;
    }
    const urls = this.state.removedUrls();
    const results = await Promise.allSettled(
      urls.map((url) => this.stories.deleteAsset(storyId, url)),
    );
    const deleted = new Set(urls.filter((_, i) => results[i].status === 'fulfilled'));
    if (this.state.storyId() === storyId) {
      this.state.removedUrls.update((queued) => queued.filter((url) => !deleted.has(url)));
    }
  }
}
