import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ImageService } from '../../services/writer/image.service';
import { StoryService } from '../../services/stories/story.service';
import { clearAll } from '../../services/shared/saved-values';
import { WriterStateService } from '../../services/writer/writer-state.service';
import { CharactersDialog } from './characters-dialog';

describe('CharactersDialog', () => {
  let fixture: ComponentFixture<CharactersDialog>;
  let dialog: CharactersDialog;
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
      imports: [CharactersDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(CharactersDialog);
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

  // a png-typed file, the same kind of file a writer would pick
  function png(name = 'happy.png') {
    return new File(['x'], name, { type: 'image/png' });
  }

  // makes two characters with the same name, the case that stops the popup closing
  function twoCharactersNamed(name: string) {
    dialog.addCharacter();
    const first = dialog.selectedCharacterId()!;
    dialog.addCharacter();
    const second = dialog.selectedCharacterId()!;
    dialog.renameCharacter(first, name);
    dialog.renameCharacter(second, name);
  }

  it('should say there are no characters yet', () => {
    expect(compiled.querySelector('.column-empty')).not.toBeNull();
  });

  it('should not close while two characters share a name', () => {
    twoCharactersNamed('Dave');

    dialog.close();

    expect(HTMLDialogElement.prototype.close).not.toHaveBeenCalled();
    expect(dialog.error()).toBe('Fix the problems above before closing.');
  });

  it('should clear the error once a character is changed', () => {
    twoCharactersNamed('Dave');
    dialog.close();

    dialog.renameCharacter(state.characters()[1].id, 'Eve');

    expect(dialog.error()).toBeNull();
  });

  it('should close once the duplicate has been renamed', () => {
    twoCharactersNamed('Dave');
    dialog.renameCharacter(state.characters()[1].id, 'Sam');

    dialog.close();

    expect(HTMLDialogElement.prototype.close).toHaveBeenCalled();
  });

  it('should stop Esc while there are problems', () => {
    twoCharactersNamed('Dave');
    const esc = new Event('cancel', { cancelable: true });

    compiled.querySelector('dialog')!.dispatchEvent(esc);

    expect(esc.defaultPrevented).toBe(true);
  });

  it('should let Esc close the popup when there are no problems', () => {
    dialog.addCharacter();
    const esc = new Event('cancel', { cancelable: true });

    compiled.querySelector('dialog')!.dispatchEvent(esc);

    expect(esc.defaultPrevented).toBe(false);
  });

  it('should select an emotion as soon as it is added', () => {
    dialog.addCharacter();

    dialog.addEmotion();
    dialog.addEmotion();

    expect(dialog.selectedEmotionId()).toBe(state.characters()[0].emotions[1].id);
  });

  it('should flag two emotions with the same name and stop the popup closing', () => {
    dialog.addCharacter();
    dialog.addEmotion();
    dialog.addEmotion();
    const [first, second] = state.characters()[0].emotions;

    dialog.selectEmotion(first.id);
    dialog.renameEmotion('happy');
    dialog.selectEmotion(second.id);
    dialog.renameEmotion(' Happy ');
    dialog.close();

    expect(dialog.duplicateEmotionKeys().has('happy')).toBe(true);
    expect(dialog.problems()).toContain(
      'An emotion has no name, or a character has two emotions with the same name.',
    );
    expect(HTMLDialogElement.prototype.close).not.toHaveBeenCalled();
  });

  it('should put a dropped or uploaded image on the selected emotion', async () => {
    dialog.addCharacter();
    dialog.addEmotion();

    expect(await dialog.setImageFromFile(png())).toBe(true);

    // uploaded straight away, the story holds the url it was given
    expect(upload).toHaveBeenCalledWith('', expect.any(Blob));
    expect(state.characters()[0].emotions[0].image_url).toBe('https://example.com/0.webp');
    expect(dialog.imageUrlOf(state.characters()[0].emotions[0])).toBe('https://example.com/0.webp');
  });

  it('should leave the picture out when another story is opened while it is stored', async () => {
    dialog.addCharacter();
    dialog.addEmotion();
    const images = TestBed.inject(ImageService);
    vi.spyOn(images, 'prepareImage').mockImplementation(async (file) => {
      await state.openStory('story-2'); // the writer switches stories during the conversion
      return file;
    });

    expect(await dialog.setImageFromFile(png())).toBe(false);
    expect(state.storyId()).toBe('story-2');
    expect(state.characters()).toEqual([]);
  });

  it('should reject an image that is not a jpg or png', async () => {
    dialog.addCharacter();
    dialog.addEmotion();
    const text = new File(['x'], 'notes.txt', { type: 'text/plain' });

    expect(await dialog.setImageFromFile(text)).toBe(false);
    expect(dialog.error()).toBe('Please choose a jpg or png file.');
    expect(state.characters()[0].emotions[0].image_url).toBeNull();
  });

  it('should start a new picture centred at 100% when one replaces another', async () => {
    dialog.addCharacter();
    dialog.addEmotion();
    await dialog.setImageFromFile(png());
    dialog.setPlacement({ x: 20, y: 20, zoom: 200 });

    await dialog.setImageFromFile(png('another.png'));

    expect(state.characters()[0].emotions[0]).toMatchObject({
      portrait_x: 0,
      portrait_y: 0,
      zoom: 100,
    });
  });

  it('should store the placement the image editor reports on the selected emotion', () => {
    dialog.addCharacter();
    dialog.addEmotion();

    dialog.setPlacement({ x: -7.5, y: 12, zoom: 220 });

    expect(state.characters()[0].emotions[0]).toMatchObject({
      portrait_x: -7.5,
      portrait_y: 12,
      zoom: 220,
    });
  });

  it('should remove the portrait but keep the emotion', async () => {
    dialog.addCharacter();
    dialog.addEmotion();
    await dialog.setImageFromFile(png());

    dialog.deleteImage();

    expect(state.characters()[0].emotions[0]).toMatchObject({
      emotion: 'Emotion 1',
      image_url: null,
    });
  });

  describe('uploading', () => {
    // an upload that only finishes when the returned function is called
    function pendingUpload() {
      let finish!: (url: string) => void;
      upload.mockReturnValue(new Promise<string>((resolve) => (finish = resolve)));
      return finish;
    }

    function uploadingText() {
      fixture.detectChanges();
      return compiled.querySelector('.image-problem')?.textContent ?? null;
    }

    it('should say the picture is uploading until it is done', async () => {
      dialog.addCharacter();
      dialog.addEmotion();
      const finish = pendingUpload();

      const setting = dialog.setImageFromFile(png());
      await vi.waitFor(() => expect(upload).toHaveBeenCalled());
      expect(uploadingText()).toContain('Uploading');
      finish('https://example.com/done.webp');
      await setting;

      expect(uploadingText()).toBeNull();
    });

    it('should not take another picture for the emotion while one is uploading', async () => {
      dialog.addCharacter();
      dialog.addEmotion();
      const finish = pendingUpload();
      const first = dialog.setImageFromFile(png());
      await vi.waitFor(() => expect(upload).toHaveBeenCalled());

      expect(await dialog.setImageFromFile(png('another.png'))).toBe(false);
      finish('https://example.com/done.webp');
      await first;
      expect(upload).toHaveBeenCalledTimes(1);
    });

    it('should keep a delete or move made during the upload from being undone by it', async () => {
      dialog.addCharacter();
      dialog.addEmotion();
      await dialog.setImageFromFile(png());
      const finish = pendingUpload();
      const setting = dialog.setImageFromFile(png('another.png'));
      await vi.waitFor(() => expect(upload).toHaveBeenCalledTimes(2));

      // ignored, the editor is turned off while uploading
      dialog.deleteImage();
      dialog.setPlacement({ x: 20, y: 20, zoom: 200 });
      fixture.detectChanges();
      const del = Array.from(compiled.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Delete image',
      )!;
      expect(del.disabled).toBe(true);

      finish('https://example.com/done.webp');
      await setting;
      expect(state.characters()[0].emotions[0]).toMatchObject({
        image_url: 'https://example.com/done.webp',
        portrait_x: 0,
        portrait_y: 0,
        zoom: 100,
      });
      expect(state.removedUrls()).toEqual(['https://example.com/0.webp']);
    });

    it('should not close while a picture is uploading', async () => {
      dialog.addCharacter();
      dialog.addEmotion();
      const finish = pendingUpload();
      const setting = dialog.setImageFromFile(png());
      await vi.waitFor(() => expect(upload).toHaveBeenCalled());

      dialog.close();

      expect(HTMLDialogElement.prototype.close).not.toHaveBeenCalled();
      expect(dialog.error()).toBe('Wait for the picture to finish uploading before closing.');
      finish('https://example.com/done.webp');
      await setting;
    });

    it('should show why the upload failed and keep the emotion without a picture', async () => {
      dialog.addCharacter();
      dialog.addEmotion();
      upload.mockRejectedValue(new Error('offline'));

      expect(await dialog.setImageFromFile(png())).toBe(false);

      expect(dialog.error()).toMatch(/^Couldn't upload the picture: /);
      expect(state.characters()[0].emotions[0].image_url).toBeNull();
    });
  });

  it('should show the first emotion portrait as the character thumbnail', async () => {
    dialog.addCharacter();
    dialog.addEmotion();
    await dialog.setImageFromFile(png());
    fixture.detectChanges();

    const thumbnail = compiled.querySelector(
      '.column-scroll.character-list img',
    ) as HTMLImageElement;
    expect(thumbnail.src).toBe('https://example.com/0.webp');
  });

  it('should draw the emotion thumbnail with the same offset and zoom', async () => {
    dialog.addCharacter();
    dialog.addEmotion();
    await dialog.setImageFromFile(png());
    dialog.setPlacement({ x: 10, y: -5, zoom: 150 });
    fixture.detectChanges();

    // the centre (50%) plus the offsets: 50 + 10 = 60% across, 50 - 5 = 45% down
    const thumbnail = compiled.querySelector('.emotion-list img') as HTMLImageElement;
    expect(thumbnail.style.left).toBe('calc(60%)');
    expect(thumbnail.style.top).toBe('calc(45%)');
    expect(thumbnail.style.transform).toContain('scale(1.5)');
  });

  it('should remove the selected character once the delete is confirmed', () => {
    dialog.addCharacter();
    dialog.addCharacter();
    dialog.selectCharacter(state.characters()[0].id);

    dialog.removeSelectedCharacter();

    expect(state.characters().map((c) => c.name)).toEqual(['Character 2']);
    expect(dialog.selectedCharacterId()).toBeNull();
  });

  describe('through the buttons and boxes', () => {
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

    // types into a box the way the writer does, then reports the input
    function type(selector: string, value: string) {
      const box = compiled.querySelector(selector) as HTMLInputElement;
      box.value = value;
      box.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    }

    // the text of every row in a list
    function rows(selector: string): string[] {
      return Array.from(compiled.querySelectorAll(`${selector} .item-name`)).map((name) =>
        name.textContent!.trim(),
      );
    }

    it('should add a character from the Add character button and show it selected', () => {
      click('Add character');

      expect(rows('.character-list')).toEqual(['Character 1']);
      expect(compiled.querySelector('.character-list .item.selected')).not.toBeNull();
    });

    it('should select a character when its row is clicked', () => {
      click('Add character');
      click('Add character');
      const first = compiled.querySelectorAll('.character-list .item')[0] as HTMLButtonElement;

      first.click();
      fixture.detectChanges();

      expect(dialog.selectedCharacterId()).toBe(state.characters()[0].id);
    });

    it('should rename a character and describe it from the boxes in the middle column', () => {
      click('Add character');

      type('.column-character input[type="text"]', 'Dave');
      type('.column-character textarea', 'A sailor');

      expect(state.characters()[0]).toMatchObject({ name: 'Dave', description: 'A sailor' });
      expect(rows('.character-list')).toEqual(['Dave']);
    });

    it('should show "Unnamed" for a character with a blank name in the list', () => {
      click('Add character');
      type('.column-character input[type="text"]', '   ');

      expect(rows('.character-list')).toEqual(['Unnamed']);
    });

    it('should add an emotion from the Add emotion button and list it', () => {
      click('Add character');
      click('Add emotion');

      expect(rows('.emotion-list')).toEqual(['Emotion 1']);
      expect(compiled.querySelector('.emotion-list .item.selected')).not.toBeNull();
    });

    it('should rename the selected emotion from the emotion name box', () => {
      click('Add character');
      click('Add emotion');

      type('.column-emotion input[type="text"]', 'happy');

      expect(rows('.emotion-list')).toEqual(['happy']);
    });

    it('should select an emotion when its row is clicked', () => {
      click('Add character');
      click('Add emotion');
      click('Add emotion');
      const first = compiled.querySelectorAll('.emotion-list .item')[0] as HTMLButtonElement;

      first.click();
      fixture.detectChanges();

      expect(dialog.selectedEmotionId()).toBe(state.characters()[0].emotions[0].id);
    });

    it('should tell the writer when two characters share a name', () => {
      click('Add character');
      click('Add character');

      dialog.renameCharacter(state.characters()[0].id, 'Dave');
      dialog.renameCharacter(state.characters()[1].id, 'Dave');
      fixture.detectChanges();

      expect(compiled.querySelector('.modal-warning')!.textContent).toContain(
        'Two or more characters share a name.',
      );
      expect(compiled.querySelectorAll('.tag-warning').length).toBe(2);
    });

    it('should show the empty messages when a character has no emotions and nothing is selected', () => {
      expect(compiled.querySelector('.column-character > .column-empty')!.textContent).toContain(
        'Select a character, or add one.',
      );
      click('Add character');

      expect(compiled.querySelector('.emotion-list .column-empty')!.textContent).toContain(
        'No emotions yet.',
      );
      expect(compiled.querySelector('.column-emotion > .column-empty')!.textContent).toContain(
        'Select an emotion to see its portrait.',
      );
    });

    it('should remove the selected character once Remove character is confirmed', () => {
      click('Add character');
      click('Remove character');

      expect(compiled.querySelector('app-confirm-dialog')).not.toBeNull();
      click('Delete');

      expect(state.characters()).toEqual([]);
    });

    it('should keep the character when its delete popup is closed without confirming', () => {
      click('Add character');
      click('Remove character');

      const confirm = compiled.querySelector('app-confirm-dialog dialog') as HTMLDialogElement;
      confirm.dispatchEvent(new Event('close'));
      fixture.detectChanges();

      expect(compiled.querySelector('app-confirm-dialog')).toBeNull();
      expect(state.characters().length).toBe(1);
    });

    it('should remove only the selected emotion from the Delete emotion button once confirmed', () => {
      click('Add character');
      click('Add emotion');
      click('Add emotion');
      dialog.selectEmotion(state.characters()[0].emotions[0].id);
      fixture.detectChanges();
      click('Delete emotion');

      expect(compiled.querySelector('app-confirm-dialog')).not.toBeNull();
      click('Delete');

      expect(rows('.emotion-list')).toEqual(['Emotion 2']);
      expect(dialog.selectedEmotionId()).toBeNull();
      expect(state.characters()).toHaveLength(1);
    });

    it('should hide and show the see-through guide from the outline button', () => {
      click('Add character');
      click('Add emotion');
      expect(compiled.querySelector('.silhouette')).not.toBeNull();

      click('Hide outline');
      expect(compiled.querySelector('.silhouette')).toBeNull();
      expect(buttonNamed('Show outline')).toBeDefined();

      click('Show outline');
      expect(compiled.querySelector('.silhouette')).not.toBeNull();
    });

    it('should show the empty picture as a darker square in the emotion list', () => {
      click('Add character');
      click('Add emotion');

      expect(compiled.querySelector('.emotion-list .thumbnail-empty')).not.toBeNull();
    });

    it('should show the picture error when the file cannot be read', async () => {
      const images = TestBed.inject(ImageService);
      vi.spyOn(images, 'prepareImage').mockRejectedValue(new Error('The file is damaged.'));
      click('Add character');
      click('Add emotion');

      await dialog.setImageFromFile(png());
      fixture.detectChanges();

      expect(compiled.querySelector('.modal-error')!.textContent).toContain('The file is damaged.');
    });

    it('should use a general message when the read fails with something that is not an error', async () => {
      const images = TestBed.inject(ImageService);
      vi.spyOn(images, 'prepareImage').mockRejectedValue('oops');
      click('Add character');
      click('Add emotion');

      await dialog.setImageFromFile(png());

      expect(dialog.error()).toBe('Could not read the image.');
    });

    it('should do nothing for emotion actions when no emotion is selected', () => {
      click('Add character');
      const before = JSON.stringify(state.characters());

      dialog.renameEmotion('x');
      dialog.deleteImage();
      dialog.removeSelectedEmotion();
      dialog.setPlacement({ x: 5, y: 5, zoom: 200 });

      expect(JSON.stringify(state.characters())).toBe(before);
    });

    it('should do nothing for emotion actions when no character is selected', () => {
      dialog.addEmotion();
      dialog.renameEmotion('x');
      dialog.deleteImage();
      dialog.removeSelectedEmotion();
      dialog.removeSelectedCharacter();

      expect(state.characters()).toEqual([]);
    });

    it('should not put a picture on a character with no emotion selected', async () => {
      click('Add character');

      expect(await dialog.setImageFromFile(png())).toBe(false);
      expect(state.characters()[0].emotions).toEqual([]);
    });
  });

  it('should close the popup when Close is pressed and there are no problems', () => {
    const closeButton = Array.from(compiled.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'Close',
    )!;

    closeButton.click();

    expect(HTMLDialogElement.prototype.close).toHaveBeenCalled();
  });
});
