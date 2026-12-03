import { Injectable, signal } from '@angular/core';
import { AssetRef } from '../../../models/asset';
import { deleteAsset, loadStoryAssets, saveAsset } from '../shared/saved-values';

// how long an unused picture is kept before it's thrown away (one day, in ms)
export const UNUSED_ASSET_LIFETIME = 24 * 60 * 60 * 1000;

// the story's pictures: kept in IndexedDB and shown from blob: URLs until they're uploaded to Azure
@Injectable({ providedIn: 'root' })
export class AssetService {
  // asset_id -> blob: URL, for every picture not uploaded yet
  private localUrls = signal<ReadonlyMap<string, string>>(new Map());

  // assetIds of pictures IndexedDB couldn't save, so they're gone after a reload
  private unsaved = signal<ReadonlySet<string>>(new Set());

  // the Azure url, else the local copy, else null
  urlOf(image: AssetRef | null | undefined): string | null {
    if (!image) {
      return null;
    }
    return image.url ?? this.localUrls().get(image.asset_id) ?? null;
  }

  isUnsaved(image: AssetRef | null | undefined): boolean {
    return !!image && this.unsaved().has(image.asset_id);
  }

  // stores a new picture and gives back the reference to put in the story
  async add(storyId: string, blob: Blob): Promise<AssetRef> {
    const assetId = crypto.randomUUID();
    const saved = await saveAsset({
      asset_id: assetId,
      story_id: storyId,
      blob,
      created_at: Date.now(),
    });
    if (!saved) {
      this.unsaved.update((ids) => new Set(ids).add(assetId));
    }
    this.showLocally(assetId, blob);
    return { asset_id: assetId, url: null };
  }

  // shows a story's stored pictures, throwing away unused ones over a day old (none if usedAssetIds is null)
  async restore(storyId: string, usedAssetIds: ReadonlySet<string> | null) {
    this.forgetAllLocal();
    const unused: string[] = [];
    // one map set at the end, instead of copying it for every picture
    const urls = new Map<string, string>();
    for (const asset of await loadStoryAssets(storyId)) {
      const isUsed = !usedAssetIds || usedAssetIds.has(asset.asset_id);
      if (!isUsed && Date.now() - asset.created_at > UNUSED_ASSET_LIFETIME) {
        unused.push(asset.asset_id);
      } else {
        urls.set(asset.asset_id, URL.createObjectURL(asset.blob));
      }
    }
    this.localUrls.set(urls);
    await Promise.all(unused.map(deleteAsset));
  }

  // drops a picture's local copy from memory and IndexedDB
  async forget(assetId: string) {
    const url = this.localUrls().get(assetId);
    if (url) {
      URL.revokeObjectURL(url);
      this.localUrls.update((urls) => new Map([...urls].filter(([id]) => id !== assetId)));
    }
    this.unsaved.update((ids) => new Set([...ids].filter((id) => id !== assetId)));
    await deleteAsset(assetId);
  }

  private showLocally(assetId: string, blob: Blob) {
    const url = URL.createObjectURL(blob);
    this.localUrls.update((urls) => new Map(urls).set(assetId, url));
  }

  // frees every local URL, e.g. when switching stories
  private forgetAllLocal() {
    for (const url of this.localUrls().values()) {
      URL.revokeObjectURL(url);
    }
    this.localUrls.set(new Map());
    this.unsaved.set(new Set());
  }
}
