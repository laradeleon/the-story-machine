import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ImageService } from '../../services/writer/image.service';
import { StoryService } from '../../services/stories/story.service';
import { clearAll } from '../../services/shared/saved-values';
import { WriterStateService } from '../../services/writer/writer-state.service';
import { BackgroundsDialog } from './backgrounds-dialog';

describe('BackgroundsDialog', () => {
  let fixture: ComponentFixture<BackgroundsDialog>;
  let dialog: BackgroundsDialog;
  let state: WriterStateService;
  let compiled: HTMLElement;
  // uploads give back a new made-up url each time
  let upload: ReturnType<typeof vi.fn>;

  // the real showModal and close (these don't exist in the test browser, so they're undefined)
  const realShowModal = HTMLDialogElement.prototype.showModal;
  const realClose = HTMLDialogElement.prototype.close;

  beforeEach(async () => {
    await clearAll();
    // the test browser can't open or close popups, so we give it fake versions we can check
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();

    await TestBed.configureTestingModule({
      imports: [BackgroundsDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(BackgroundsDialog);
    dialog = fixture.componentInstance;
    state = TestBed.inject(WriterStateService);
    let uploads = 0;
    upload = vi
      .spyOn(TestBed.inject(StoryService), 'uploadAsset')
      .mockImplementation(async () => `https://example.com/${uploads++}.webp`);
    fixture.detectChanges();
    await fixture.whenStable();
    compiled = fixture.nativeElement as HTMLElement;
  });

  afterEach(() => {
    // put the real ones back so the fakes don't affect other tests
    HTMLDialogElement.prototype.showModal = realShowModal;
    HTMLDialogElement.prototype.close = realClose;
  });

  function png(name = 'cabin.png') {
    return new File(['x'], name, { type: 'image/png' });
  }

  // finds a button by the words on it
  function buttonNamed(text: string): HTMLButtonElement | undefined {
    return Array.from(compiled.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === text,
    ) as HTMLButtonElement | undefined;
  }

  function click(text: string) {
    buttonNamed(text)!.click();
    fixture.detectChanges();
  }

  // the name in every row of the list
  function rows(): string[] {
    return Array.from(compiled.querySelectorAll('.background-list .item-name')).map((name) =>
      name.textContent!.trim(),
    );
  }

  it('should say there are no backgrounds yet', () => {
    expect(compiled.querySelector('.background-list .column-empty')!.textContent).toContain(
      'No backgrounds yet.',
    );
    expect(compiled.querySelector('.column-picture > .column-empty')!.textContent).toContain(
      'Select a background, or add one.',
    );
  });

  it('should add a background from the Add background button and show it selected', () => {
    click('Add background');
    click('Add background');

    expect(rows()).toEqual(['Background 1', 'Background 2']);
    expect(dialog.selectedId()).toBe(state.backgrounds()[1].id);
    expect(compiled.querySelector('.background-list .item.selected')).not.toBeNull();
  });

  it('should select a background when its row is clicked', () => {
    click('Add background');
    click('Add background');

    (compiled.querySelectorAll('.background-list .item')[0] as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(dialog.selectedId()).toBe(state.backgrounds()[0].id);
  });

  it('should rename the selected background from the name box', () => {
    click('Add background');
    const box = compiled.querySelector('.column-picture input[type="text"]') as HTMLInputElement;

    box.value = 'Cabin interior';
    box.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(rows()).toEqual(['Cabin interior']);
  });

  it('should show the editor in the screen shape with no person outline', () => {
    click('Add background');

    expect(compiled.querySelector('.portrait-area.widescreen')).not.toBeNull();
    expect(compiled.querySelector('.silhouette')).toBeNull();
  });

  it('should upload a dropped or picked image and put it on the selected background', async () => {
    click('Add background');

    expect(await dialog.setImageFromFile(png())).toBe(true);
    fixture.detectChanges();

    expect(upload).toHaveBeenCalledWith('', expect.any(Blob));
    expect(state.backgrounds()[0].image_url).toBe('https://example.com/0.webp');
    const thumbnail = compiled.querySelector('.background-list img') as HTMLImageElement;
    expect(thumbnail.src).toBe('https://example.com/0.webp');
  });

  it('should not take a picture with no background selected', async () => {
    expect(await dialog.setImageFromFile(png())).toBe(false);
    expect(upload).not.toHaveBeenCalled();
  });

  it('should show why a file could not be read', async () => {
    vi.spyOn(TestBed.inject(ImageService), 'prepareImage').mockRejectedValue(
      new Error('The file is damaged.'),
    );
    click('Add background');

    expect(await dialog.setImageFromFile(png())).toBe(false);
    expect(dialog.error()).toBe('The file is damaged.');
  });

  it('should show why the upload failed and keep the background without a picture', async () => {
    click('Add background');
    upload.mockRejectedValue(new Error('offline'));

    expect(await dialog.setImageFromFile(png())).toBe(false);

    expect(dialog.error()).toMatch(/^Couldn't upload the picture: /);
    expect(state.backgrounds()[0].image_url).toBeNull();
  });

  it('should store the placement the image editor reports, and draw the thumbnail with it', async () => {
    click('Add background');
    await dialog.setImageFromFile(png());

    dialog.setPlacement({ x: 10, y: -5, zoom: 150 });
    fixture.detectChanges();

    expect(state.backgrounds()[0]).toMatchObject({ portrait_x: 10, portrait_y: -5, zoom: 150 });
    const thumbnail = compiled.querySelector('.background-list img') as HTMLImageElement;
    expect(thumbnail.style.left).toBe('calc(60%)');
    expect(thumbnail.style.transform).toContain('scale(1.5)');
  });

  it('should remove the picture but keep the background, queueing the picture for deletion', async () => {
    click('Add background');
    await dialog.setImageFromFile(png());

    dialog.deleteImage();

    expect(state.backgrounds()[0]).toMatchObject({ background: 'Background 1', image_url: null });
    expect(state.removedUrls()).toEqual(['https://example.com/0.webp']);
  });

  it('should remove the selected background once Delete background is confirmed', async () => {
    click('Add background');
    await dialog.setImageFromFile(png());
    fixture.detectChanges();

    click('Delete background');
    expect(compiled.querySelector('app-confirm-dialog')).not.toBeNull();
    click('Delete');

    expect(state.backgrounds()).toEqual([]);
    expect(dialog.selectedId()).toBeNull();
    expect(state.removedUrls()).toEqual(['https://example.com/0.webp']);
  });

  it('should flag two backgrounds with the same name and not close', () => {
    click('Add background');
    click('Add background');
    dialog.rename('Cabin');
    dialog.select(state.backgrounds()[0].id);
    dialog.rename(' cabin');
    fixture.detectChanges();

    expect(compiled.querySelectorAll('.tag-warning').length).toBe(2);
    expect(dialog.problems()).toEqual(['Two or more backgrounds share a name.']);

    dialog.close();

    expect(HTMLDialogElement.prototype.close).not.toHaveBeenCalled();
    expect(dialog.error()).toBe('Fix the problems above before closing.');
  });

  it('should stop Esc while a background has no name', () => {
    click('Add background');
    dialog.rename('  ');
    const esc = new Event('cancel', { cancelable: true });

    compiled.querySelector('dialog')!.dispatchEvent(esc);

    expect(esc.defaultPrevented).toBe(true);
  });

  it('should not close while a picture is uploading', async () => {
    click('Add background');
    let finish!: (url: string) => void;
    upload.mockReturnValue(new Promise<string>((resolve) => (finish = resolve)));
    const setting = dialog.setImageFromFile(png());
    await vi.waitFor(() => expect(upload).toHaveBeenCalled());
    fixture.detectChanges();

    expect(compiled.querySelector('.image-problem')!.textContent).toContain('Uploading');
    dialog.close();

    expect(HTMLDialogElement.prototype.close).not.toHaveBeenCalled();
    expect(dialog.error()).toBe('Wait for the picture to finish uploading before closing.');
    finish('https://example.com/done.webp');
    await setting;
  });

  it('should close when Close is pressed and there are no problems', () => {
    click('Add background');

    click('Close');

    expect(HTMLDialogElement.prototype.close).toHaveBeenCalled();
  });
});
