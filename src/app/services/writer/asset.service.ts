import { Injectable, signal } from '@angular/core';
import { AssetRef } from '../../../models/asset';
import { deleteAsset, loadStoryAssets, saveAsset } from '../shared/saved-values';

// how long an unused picture is kept before it's thrown away (one day, in ms)
export const UNUSED_ASSET_LIFETIME = 24 * 60 * 60 * 1000;

// a picture not uploaded yet: the file, and the blob: URL it's shown from
interface LocalCopy {
  url: string;
  blob: Blob;
}

// the story's pictures: kept in IndexedDB and shown from blob: URLs until they're uploaded to Azure
@Injectable({ providedIn: 'root' })
export class AssetService {
  // asset_id -> local copy, for every picture not uploaded yet
  private local = signal<ReadonlyMap<string, LocalCopy>>(new Map());

  // assetIds of pictures IndexedDB couldn't save, so they're gone after a reload
  private unsaved = signal<ReadonlySet<string>>(new Set());

  // the Azure url, else the local copy, else null
  urlOf(image: AssetRef | null | undefined): string | null {
    if (!image) {
      return null;
    }
    return image.url ?? this.local().get(image.asset_id)?.url ?? null;
  }

  // the file to upload, null if the picture is uploaded already or its local copy is gone
  fileToUpload(image: AssetRef): Blob | null {
    return image.url ? null : (this.local().get(image.asset_id)?.blob ?? null);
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
    const copies = new Map<string, LocalCopy>();
    for (const asset of await loadStoryAssets(storyId)) {
      const isUsed = !usedAssetIds || usedAssetIds.has(asset.asset_id);
      if (!isUsed && Date.now() - asset.created_at > UNUSED_ASSET_LIFETIME) {
        unused.push(asset.asset_id);
      } else {
        copies.set(asset.asset_id, { url: URL.createObjectURL(asset.blob), blob: asset.blob });
      }
    }
    this.local.set(copies);
    await Promise.all(unused.map(deleteAsset));
  }

  // drops a picture's local copy from memory and IndexedDB
  async forget(assetId: string) {
    const copy = this.local().get(assetId);
    if (copy) {
      URL.revokeObjectURL(copy.url);
      this.local.update((copies) => new Map([...copies].filter(([id]) => id !== assetId)));
    }
    this.unsaved.update((ids) => new Set([...ids].filter((id) => id !== assetId)));
    await deleteAsset(assetId);
  }

  private showLocally(assetId: string, blob: Blob) {
    const url = URL.createObjectURL(blob);
    this.local.update((copies) => new Map(copies).set(assetId, { url, blob }));
  }

  // frees every local URL, e.g. when switching stories
  private forgetAllLocal() {
    for (const copy of this.local().values()) {
      URL.revokeObjectURL(copy.url);
    }
    this.local.set(new Map());
    this.unsaved.set(new Set());
  }
}
