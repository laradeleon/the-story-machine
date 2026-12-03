import { Injectable } from '@angular/core';

export const allowedTypes = ['image/jpeg', 'image/png'];

// the allowed types as the writer would say them
export const allowedTypeNames = 'jpg or png';

const maxBytes = 5 * 1024 * 1024; // 5 MB

// longest side a picture is shrunk to, sharp enough for a full-screen background
export const maxSide = 2048;

// 0 to 1. 0.85 looks the same as the original but is much smaller
const webpQuality = 0.85;

// checks and prepares uploaded pictures
@Injectable({ providedIn: 'root' })
export class ImageService {
  // an error message if the file can't be used, otherwise null
  checkImage(file: File): string | null {
    if (!allowedTypes.includes(file.type)) {
      return `Please choose a ${allowedTypeNames} file.`;
    }
    if (file.size > maxBytes) {
      return 'The file must be 5 MB or smaller.';
    }
    return null;
  }

  // checks the file and gives back a smaller WebP copy, or the original if that isn't possible
  async prepareImage(file: File): Promise<Blob> {
    const problem = this.checkImage(file);
    if (problem) {
      throw new Error(problem);
    }

    try {
      const webp = await toWebp(file);
      return webp.size < file.size ? webp : file; // a tiny png can come out bigger
    } catch {
      return file;
    }
  }
}

export function scaledSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

// shrinks the picture to maxSide and saves it as WebP, throwing if the browser can't
async function toWebp(file: File): Promise<Blob> {
  // 'from-image' turns sideways phone photos the right way up
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const { width, height } = scaledSize(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('This browser cannot draw pictures.');
    }
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', webpQuality),
    );
    // browsers that can't make WebP give back a png
    if (!blob || blob.type !== 'image/webp') {
      throw new Error('This browser cannot make WebP pictures.');
    }
    return blob;
  } finally {
    bitmap.close();
  }
}
