import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { By } from '@angular/platform-browser';
import { clearAll, loadDraft } from '../../services/shared/saved-values';
import { PreviewService } from '../../services/writer/preview.service';
import { WriterStateService } from '../../services/writer/writer-state.service';
import { StoryService } from '../../services/stories/story.service';
import { HttpErrorResponse } from '@angular/common/http';
import { AUTH_MESSAGES } from '../../../models/auth-messages';
import { Writer } from './writer';
import { ErrorKind, ErrorMessageManager } from '../../../scripting_language/error_message_manager';

const errors = new ErrorMessageManager();

describe('Writer', () => {
  let component: Writer;
  let fixture: ComponentFixture<Writer>;

  // finds a button on the page by the text it shows, e.g. "Flag" or "Preview"
  function buttonNamed(name: string): HTMLButtonElement {
    return Array.from(fixture.nativeElement.querySelectorAll('button')).find(
      (button) => (button as HTMLButtonElement).textContent?.trim() === name,
    ) as HTMLButtonElement;
  }

  // replaces everything in the editor with this text, like the writer typing it
  function setEditorText(text: string) {
    const view = component.editorView!;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
  }

  // the text currently in the editor
  function editorText(): string {
    return component.editorView!.state.doc.toString();
  }

  beforeEach(async () => {
    // clear saved values so every test starts the same
    await clearAll();

    await TestBed.configureTestingModule({
      imports: [Writer],
      providers: [provideRouter([])], // the back button and preview() both need a router
    }).compileComponents();

    // the /write/:storyId route opens the story before the writer page is made
    await TestBed.inject(WriterStateService).openStory('story-1');

    // a draft unless a test says it's published
    vi.spyOn(TestBed.inject(StoryService), 'isPublished').mockResolvedValue(false);

    fixture = TestBed.createComponent(Writer);
    component = fixture.componentInstance;
    fixture.detectChanges(); // the editor is made once the page has rendered
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should add a flag where the cursor is when Flag is pressed', () => {
    setEditorText('');

    buttonNamed('Flag').click();

    expect(editorText()).toBe('# [put your flag name here]');
  });

  it('should add a goto and an end when Goto and End are pressed', () => {
    setEditorText('');

    buttonNamed('Goto').click();
    buttonNamed('End').click();

    expect(editorText()).toContain('-> [flag name]');
    expect(editorText()).toContain('END');
  });

  it('should add an enter and an exit on their own lines when Enter and Exit are pressed', () => {
    setEditorText('');

    buttonNamed('Enter').click();
    buttonNamed('Exit').click();

    expect(editorText()).toBe('(enter [character name])\n(exit [character name])');
  });

  it('should add a choice with the number of options that was pressed', () => {
    setEditorText('');

    // the numbers next to "Choice" are 1 to 4, so the second button adds 2 options
    (
      fixture.nativeElement.querySelectorAll('.choice-count-button')[1] as HTMLButtonElement
    ).click();

    expect(editorText()).toBe(
      'Choice:\n[option 1 text] -> [flag name]\n[option 2 text] -> [flag name]',
    );
  });

  it('should open the metadata popup when Metadata is pressed', () => {
    buttonNamed('Metadata').click();
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('app-metadata-dialog'))).not.toBeNull();
  });

  it('should open the characters popup when Characters is pressed', () => {
    buttonNamed('Characters').click();
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('app-characters-dialog'))).not.toBeNull();
  });

  it('should go to the reader when Preview is pressed with a valid script', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    setEditorText('Hello, world.');

    buttonNamed('Preview').click();

    expect(TestBed.inject(PreviewService).chapter()).not.toBeNull();
    // the story id lets the reader's Back to writing return to this story
    expect(navigate).toHaveBeenCalledWith(['/preview', 'story-1']);
  });

  it('should show the error and stay on the writer when Preview is pressed with a mistake', () => {
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    // the goto points at a flag that doesn't exist, so the preview can't be built
    setEditorText('Hello.\n-> nowhere');

    buttonNamed('Preview').click();
    fixture.detectChanges();

    expect(navigate).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.preview-error').textContent).toContain(
      errors.formatError(ErrorKind.FlagDoesNotExist, 2).message,
    );
  });

  it("should show an error on Preview when dialogue is by someone who isn't a character", () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    setEditorText('Hello.\nDave: "Hi!"');

    buttonNamed('Preview').click();
    fixture.detectChanges();

    expect(navigate).not.toHaveBeenCalled();
    expect(fixture.nativeElement.querySelector('.preview-error').textContent).toContain(
      errors.formatError(ErrorKind.CharacterDoesNotExist, 2, 'Dave').message,
    );
  });

  it('should give a new story the example story characters so it previews right away', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const names = TestBed.inject(WriterStateService)
      .characters()
      .map((c) => c.name);
    expect(names).toEqual(['Arthur', 'Paul', 'Krupal']);

    buttonNamed('Preview').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.preview-error')).toBeNull();
    expect(navigate).toHaveBeenCalled();
  });

  it('should preview dialogue by a character from the Characters popup', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    // a stray space in the popup's name still matches, it's trimmed like Save Draft sends it
    TestBed.inject(WriterStateService).characters.set([
      { id: 'c1', name: 'Arthur ', description: '', emotions: [] },
    ]);
    setEditorText('Arthur: "Hi!"');

    buttonNamed('Preview').click();

    expect(navigate).toHaveBeenCalledWith(['/preview', 'story-1']);
  });

  it('should hide the error once the script parses again', () => {
    // stub the navigation, since the test browser has no /preview route to go to
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    setEditorText('Hello.\n-> nowhere');
    buttonNamed('Preview').click();

    setEditorText('Hello, world.');
    buttonNamed('Preview').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.preview-error')).toBeNull();
  });

  it('should keep the script when the writer page is closed', async () => {
    setEditorText('Keep me');

    fixture.destroy();
    await new Promise((resolve) => setTimeout(resolve, 10)); // the IndexedDB save is async

    expect((await loadDraft('story-1'))?.script).toBe('Keep me');
  });

  describe('saving to the backend', () => {
    // the real showModal (doesn't exist in the test browser), the error popup opens with it
    const realShowModal = HTMLDialogElement.prototype.showModal;

    beforeEach(() => {
      HTMLDialogElement.prototype.showModal = vi.fn();
    });

    afterEach(() => {
      HTMLDialogElement.prototype.showModal = realShowModal;
    });

    // lets saveDraft() or publish() finish after its faked requests, then shows the result
    async function settle() {
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
    }

    function statusMessage() {
      return fixture.nativeElement.querySelector('.status-message')?.textContent ?? null;
    }

    function errorPopup(): HTMLElement | null {
      return fixture.nativeElement.querySelector('app-error-dialog');
    }

    function scriptProblem() {
      return fixture.nativeElement.querySelector('.preview-error')?.textContent ?? null;
    }

    // fakes every request Save Draft and Publish make, so each test only changes the one it's about
    function fakeBackend() {
      const stories = TestBed.inject(StoryService);
      return {
        patch: vi.spyOn(stories, 'updateStory').mockResolvedValue({} as never),
        upload: vi.spyOn(stories, 'uploadScript').mockResolvedValue(),
        chapter: vi.spyOn(stories, 'saveChapter').mockResolvedValue(),
      };
    }

    function setTitle(title: string) {
      TestBed.inject(WriterStateService).metadata.set({ title, genres: [], description: '' });
    }

    it('Save Draft should send the metadata, characters and backgrounds, then upload the script', async () => {
      const stories = TestBed.inject(StoryService);
      const patch = vi.spyOn(stories, 'updateStory').mockResolvedValue({} as never);
      const upload = vi.spyOn(stories, 'uploadScript').mockResolvedValue();
      const state = TestBed.inject(WriterStateService);
      state.metadata.set({ title: 'The Lighthouse', genres: ['Horror'], description: 'A storm' });
      state.characters.set([{ id: 'c1', name: 'Dave', description: '', emotions: [] }]);
      state.backgrounds.set([
        { id: 'b1', background: 'Cabin', image_url: null, portrait_x: 0, portrait_y: 0, zoom: 100 },
      ]);
      setEditorText('Hello, world.');

      buttonNamed('Save Draft').click();
      fixture.detectChanges();
      expect(buttonNamed('Saving...').disabled).toBe(true);
      await settle();

      expect(patch).toHaveBeenCalledWith('story-1', {
        title: 'The Lighthouse',
        description: 'A storm',
        characters: [{ name: 'Dave', description: null, emotions: [] }],
        backgrounds: [
          { background: 'Cabin', image: null, portrait_x: 0, portrait_y: 0, zoom: 100 },
        ],
      });
      expect(upload).toHaveBeenCalledWith('story-1', 'Hello, world.');
      expect(statusMessage()).toContain('Draft saved.');
      expect(statusMessage()).not.toContain('publish');
      expect(buttonNamed('Save Draft').disabled).toBe(false);
    });

    it('Save Draft should say readers wait for Publish when the story is already published', async () => {
      const { patch } = fakeBackend();
      patch.mockResolvedValue({ status: 'published' } as never);

      buttonNamed('Save Draft').click();
      await settle();

      expect(statusMessage()).toContain('Readers will see it once you publish.');
    });

    it('Save Draft should delete the removed pictures last', async () => {
      const { upload } = fakeBackend();
      const deletePicture = vi
        .spyOn(TestBed.inject(StoryService), 'deleteAsset')
        .mockResolvedValue();
      const state = TestBed.inject(WriterStateService);
      state.removedUrls.set(['https://x/old.webp']);

      buttonNamed('Save Draft').click();
      await settle();

      expect(deletePicture).toHaveBeenCalledExactlyOnceWith('story-1', 'https://x/old.webp');
      expect(deletePicture.mock.invocationCallOrder[0]).toBeGreaterThan(
        upload.mock.invocationCallOrder[0],
      );
      expect(state.removedUrls()).toEqual([]);
    });

    it('Save Draft should send the story as it was when pressed, even if it changes meanwhile', async () => {
      const { patch, upload } = fakeBackend();
      setEditorText('Before');
      patch.mockImplementation(async () => {
        setEditorText('After'); // e.g. another story opened while the request was out
        return {} as never;
      });

      buttonNamed('Save Draft').click();
      await settle();

      expect(upload).toHaveBeenCalledWith('story-1', 'Before');
    });

    it('Save Draft should leave out a blank title, since the backend needs one', async () => {
      const { patch } = fakeBackend();

      buttonNamed('Save Draft').click();
      await settle();

      expect(patch.mock.calls[0][1]).not.toHaveProperty('title');
    });

    it('Save Draft should show the error in a popup and not upload the script if the save fails', async () => {
      const { patch, upload } = fakeBackend();
      patch.mockRejectedValue(new Error('Server Error'));

      buttonNamed('Save Draft').click();
      await settle();

      expect(upload).not.toHaveBeenCalled();
      expect(errorPopup()?.textContent).toContain("Couldn't save the draft");
      expect(statusMessage()).toBeNull();
      expect(buttonNamed('Save Draft').disabled).toBe(false);
    });

    it('Publish should save the draft and the chapter, then publish the story', async () => {
      const { patch, upload, chapter } = fakeBackend();
      setTitle('The Lighthouse');
      setEditorText('Hello, world.');

      buttonNamed('Publish').click();
      fixture.detectChanges();
      expect(buttonNamed('Publishing...').disabled).toBe(true);
      expect(buttonNamed('Save Draft').disabled).toBe(true); // can't save while publishing
      await settle();

      expect(patch.mock.calls[0][1]).toMatchObject({ title: 'The Lighthouse' }); // the draft
      expect(upload).toHaveBeenCalledWith('story-1', 'Hello, world.');
      expect(chapter).toHaveBeenCalledWith(
        'story-1',
        expect.objectContaining({ lines: [expect.objectContaining({ prose: expect.anything() })] }),
      );
      // published last, after the chapter is saved
      expect(patch).toHaveBeenLastCalledWith('story-1', { status: 'published' });
      expect(chapter.mock.invocationCallOrder[0]).toBeLessThan(
        patch.mock.invocationCallOrder.at(-1)!,
      );
      expect(statusMessage()).toContain('Story published.');
    });

    // so the writer knows readers can already see the story
    it('should say Publish Changes when the story is already published', async () => {
      vi.spyOn(TestBed.inject(StoryService), 'isPublished').mockResolvedValue(true);
      fixture.destroy();
      fixture = TestBed.createComponent(Writer);
      await settle();

      expect(buttonNamed('Publish Changes')).toBeDefined();
      expect(buttonNamed('Publish')).toBeUndefined();
    });

    it("Publish should show a friendly message, not the server's, when the backend crashes", async () => {
      const { patch } = fakeBackend();
      patch.mockRejectedValue(
        new HttpErrorResponse({ status: 500, error: { message: 'Internal server error' } }),
      );
      setTitle('The Lighthouse');
      setEditorText('Hello, world.');

      buttonNamed('Publish').click();
      await settle();

      expect(errorPopup()?.textContent).toContain(AUTH_MESSAGES.unknownError);
      expect(errorPopup()?.textContent).not.toContain('Internal server error');
    });

    it('should not start Save Draft while Publish is running, even when called directly', async () => {
      const { patch } = fakeBackend();
      setTitle('The Lighthouse');
      setEditorText('Hello, world.');

      buttonNamed('Publish').click();
      // like a keyboard shortcut would, skipping the disabled button
      (component as unknown as { saveDraft: () => Promise<void> }).saveDraft();
      await settle();

      // only Publish's two PATCHes (the draft, then the status), none from Save Draft
      expect(patch).toHaveBeenCalledTimes(2);
      expect(statusMessage()).toContain('Story published.');
    });

    it('Publish should ask for a title and save nothing without one', async () => {
      const { patch } = fakeBackend();
      setEditorText('Hello, world.');

      buttonNamed('Publish').click();
      await settle();

      expect(scriptProblem()).toContain('Give the story a title');
      expect(patch).not.toHaveBeenCalled();
    });

    it('Publish should show a mistake in the script like Preview does and save nothing', async () => {
      const { patch, chapter } = fakeBackend();
      setTitle('The Lighthouse');
      // the goto points at a flag that doesn't exist, so toJSON throws
      setEditorText('Hello.\n-> nowhere');

      buttonNamed('Publish').click();
      await settle();

      expect(scriptProblem()).toContain(errors.formatError(ErrorKind.FlagDoesNotExist, 2).message);
      expect(errorPopup()).toBeNull(); // the popup is only for backend problems
      expect(patch).not.toHaveBeenCalled();
      expect(chapter).not.toHaveBeenCalled();
    });

    it('Publish should show an unknown speaker under the editor and save nothing', async () => {
      const { patch, chapter } = fakeBackend();
      setTitle('The Lighthouse');
      setEditorText('Dave: "Hi!"');

      buttonNamed('Publish').click();
      await settle();

      expect(scriptProblem()).toContain(
        errors.formatError(ErrorKind.CharacterDoesNotExist, 1, 'Dave').message,
      );
      expect(errorPopup()).toBeNull(); // it's a script problem, not a backend one
      expect(patch).not.toHaveBeenCalled();
      expect(chapter).not.toHaveBeenCalled();
    });

    it('Publish should not publish an empty story', async () => {
      const { patch } = fakeBackend();
      setTitle('The Lighthouse');
      setEditorText('');

      buttonNamed('Publish').click();
      await settle();

      expect(scriptProblem()).toContain('Write the story before publishing it.');
      expect(patch).not.toHaveBeenCalled();
    });

    it("Publish should show the backend's reason in a popup and not publish if the chapter is turned away", async () => {
      const { patch, chapter } = fakeBackend();
      chapter.mockRejectedValue(
        new HttpErrorResponse({
          status: 400,
          error: { success: false, message: 'Dialogue uses a character that is not in the story' },
        }),
      );
      setTitle('The Lighthouse');
      setEditorText('Hello, world.');

      buttonNamed('Publish').click();
      await settle();

      expect(errorPopup()?.textContent).toContain("Couldn't publish the story");
      expect(errorPopup()?.textContent).toContain(
        'Dialogue uses a character that is not in the story',
      );
      expect(patch).not.toHaveBeenCalledWith('story-1', { status: 'published' });
      expect(buttonNamed('Publish').disabled).toBe(false);
    });
  });

  it('should show the parser output when AST is pressed with a valid script', () => {
    setEditorText('Hello, world.');

    buttonNamed('AST').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.ast-output').textContent).toContain(
      '"kind": "StoryNode"',
    );
  });

  it('should show the parser error and no AST when AST is pressed with a syntax mistake', () => {
    // a flag with no name is a syntax mistake, so the parser throws
    setEditorText('#');

    buttonNamed('AST').click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.ast-output')).toBeNull();
    expect(fixture.nativeElement.querySelector('.preview-error').textContent).toContain(
      errors.formatError(ErrorKind.MissingFlagName, 1).message,
    );
  });
});
