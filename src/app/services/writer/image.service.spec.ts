import { TestBed } from '@angular/core/testing';
import { ImageService, maxSide, scaledSize } from './image.service';

// stands in for the browser decoding and drawing a picture of this size,
// with toBlob giving back `result` (what a real browser would make from the canvas)
function fakeBrowser(width: number, height: number, result: Blob | null) {
  const close = vi.fn();
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width, height, close }));
  const drawImage = vi.fn();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    drawImage,
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(result));
  return { drawImage, close };
}

// a png file big enough that the fake WebP below is smaller than it
function bigPng() {
  return new File(['x'.repeat(100)], 'hero.png', { type: 'image/png' });
}

const webp = new Blob(['small'], { type: 'image/webp' });

describe('ImageService', () => {
  let service: ImageService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ImageService);
  });

  it('accepts a png under the size limit', () => {
    const file = new File(['x'], 'hero.png', { type: 'image/png' });
    expect(service.checkImage(file)).toBeNull();
  });

  it('accepts a jpeg under the size limit', () => {
    const file = new File(['x'], 'hero.jpg', { type: 'image/jpeg' });
    expect(service.checkImage(file)).toBeNull();
  });

  it('rejects other file types', () => {
    const file = new File(['x'], 'notes.txt', { type: 'text/plain' });
    expect(service.checkImage(file)).toBe('Please choose a jpg or png file.');
  });

  it('rejects files over 5 MB', () => {
    const file = new File(['x'], 'big.png', { type: 'image/png' });
    Object.defineProperty(file, 'size', { value: 6 * 1024 * 1024 });
    expect(service.checkImage(file)).toBe('The file must be 5 MB or smaller.');
  });

  it('prepareImage rejects a bad file', async () => {
    const file = new File(['x'], 'notes.txt', { type: 'text/plain' });
    await expect(service.prepareImage(file)).rejects.toThrow('Please choose a jpg or png file.');
  });

  describe('prepareImage conversion', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it('gives back a WebP copy of the picture', async () => {
      fakeBrowser(800, 600, webp);

      expect(await service.prepareImage(bigPng())).toBe(webp);
    });

    it('shrinks a picture that is too big, keeping its shape', async () => {
      const { drawImage } = fakeBrowser(4096, 2048, webp);

      await service.prepareImage(bigPng());

      expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, maxSide, maxSide / 2);
    });

    it('turns a phone photo the right way up', async () => {
      fakeBrowser(800, 600, webp);
      const file = bigPng();

      await service.prepareImage(file);

      expect(createImageBitmap).toHaveBeenCalledWith(file, { imageOrientation: 'from-image' });
    });

    it('frees the decoded picture once it is drawn', async () => {
      const { close } = fakeBrowser(800, 600, webp);

      await service.prepareImage(bigPng());

      expect(close).toHaveBeenCalled();
    });

    it('keeps the original when the browser makes a png instead of WebP', async () => {
      fakeBrowser(800, 600, new Blob(['png'], { type: 'image/png' }));
      const file = bigPng();

      expect(await service.prepareImage(file)).toBe(file);
    });

    it('keeps the original when the WebP is not smaller', async () => {
      fakeBrowser(800, 600, new Blob(['x'.repeat(500)], { type: 'image/webp' }));
      const file = bigPng();

      expect(await service.prepareImage(file)).toBe(file);
    });

    it('keeps the original when the browser cannot decode pictures', async () => {
      vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(new Error('not supported')));
      const file = bigPng();

      expect(await service.prepareImage(file)).toBe(file);
    });
  });
});

describe('scaledSize', () => {
  it('keeps a picture that is small enough the same size', () => {
    expect(scaledSize(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it('shrinks a wide picture so its width is the largest allowed', () => {
    expect(scaledSize(4096, 1024)).toEqual({ width: maxSide, height: 512 });
  });

  it('shrinks a tall picture so its height is the largest allowed', () => {
    expect(scaledSize(1000, 4000)).toEqual({ width: 512, height: maxSide });
  });

  it('never makes a picture bigger', () => {
    expect(scaledSize(100, 50)).toEqual({ width: 100, height: 50 });
  });
});
