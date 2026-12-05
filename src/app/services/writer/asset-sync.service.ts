import { inject, Injectable } from '@angular/core';
import { imagesOf } from '../../rules/characters-rules';
import { StoryService } from '../stories/story.service';
import { AssetService } from './asset.service';
import { WriterStateService } from './writer-state.service';

// sends the open story's pictures to Azure on Save Draft and Publish, and deletes the ones it stopped using
@Injectable({ providedIn: 'root' })
export class AssetSyncService {
  private stories = inject(StoryService);
  private state = inject(WriterStateService);
  private assets = inject(AssetService);

  // uploads every picture the story uses that only this device has, one at a time. throws if one fails
  async uploadNew(storyId: string) {
    for (const image of imagesOf(this.state.characters())) {
      // the writer may switch stories during an upload
      if (this.state.storyId() !== storyId) {
        return;
      }
      const file = this.assets.fileToUpload(image);
      if (!file) {
        continue; // uploaded already, or its local copy is gone (the popup tells the writer to add it again)
      }
      const url = await this.stories.uploadAsset(storyId, file);
      if (!(await this.state.assetUploaded(image.asset_id, url))) {
        // nothing uses it now, so don't leave it in Azure
        await this.stories.deleteAsset(storyId, url).catch(() => undefined);
      }
    }
  }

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
