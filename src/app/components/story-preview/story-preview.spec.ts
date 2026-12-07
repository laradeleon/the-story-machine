import { ComponentFixture, TestBed } from '@angular/core/testing';
import { computed, signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { StoryPreview } from './story-preview';
import { provideRouter, Router } from '@angular/router';
import { ReadingProgressService } from '../../services/stories/reading-progress.service';
import { AuthService } from '../../services/account/auth.service';
import { WriterStateService } from '../../services/writer/writer-state.service';
import { StoryService } from '../../services/stories/story.service';
import { COMMENTS_PER_PAGE, FIRST_PAGE } from '../../services/stories/comment.service';
import { SavedStory } from '../../../models/saved-story';
import { GUEST_USER, User } from '../../../models/auth';
import { StoryStatus } from '../../../models/story-details';

describe('StoryPreview closing', () => {
  let component: StoryPreview;
  let fixture: ComponentFixture<StoryPreview>;
  let compiled: HTMLElement;
  let dialog: HTMLDialogElement;

  // the real showModal and close (these don't exist in the test browser, so they're undefined)
  const realShowModal = HTMLDialogElement.prototype.showModal;
  const realClose = HTMLDialogElement.prototype.close;

  beforeEach(async () => {
    // the test browser can't open or close popups, so we give it fake versions we can check
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();

    await TestBed.configureTestingModule({
      imports: [StoryPreview],
      // the read story link needs a router, and checking who's signed in needs http
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(StoryPreview);
    fixture.componentRef.setInput('story', {
      story_id: '1',
      title: 'Test story',
      author: 'Test author',
      author_id: 'a1',
      description: 'A test description',
      updatedAt: '2026-10-19T11:03:46.435Z',
    });
    component = fixture.componentInstance;
    compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();

    dialog = compiled.querySelector('dialog')!;

    // the test browser doesn't know where things are on the screen either,
    // so we pretend the popup is a box from 100 to 300 (left to right and top to bottom)
    const fakeBox = { left: 100, right: 300, top: 100, bottom: 300 } as DOMRect;
    vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue(fakeBox);
  });

  afterEach(() => {
    // put the real ones back so the fakes don't affect other tests
    HTMLDialogElement.prototype.showModal = realShowModal;
    HTMLDialogElement.prototype.close = realClose;
  });

  // presses the mouse button down at (x, y)
  function mouseDownAt(x: number, y: number) {
    dialog.dispatchEvent(new MouseEvent('mousedown', { clientX: x, clientY: y }));
  }

  // lets go of the mouse button at (x, y), which counts as a click
  function clickAt(x: number, y: number) {
    dialog.dispatchEvent(new MouseEvent('click', { clientX: x, clientY: y }));
  }

  it('should open as a popup when it first appears', () => {
    expect(dialog.showModal).toHaveBeenCalled();
  });

  it('should close when you click outside the popup', () => {
    // (10, 10) is outside the box
    mouseDownAt(10, 10);
    clickAt(10, 10);

    expect(dialog.close).toHaveBeenCalled();
  });

  it('should close when you click to the right, above or below the popup', () => {
    // right of the box
    mouseDownAt(400, 200);
    clickAt(400, 200);

    // above the box
    mouseDownAt(200, 50);
    clickAt(200, 50);

    // below the box
    mouseDownAt(200, 400);
    clickAt(200, 400);

    expect(dialog.close).toHaveBeenCalledTimes(3);
  });

  it('should not close when you click inside the popup', () => {
    // (200, 200) is inside the box
    mouseDownAt(200, 200);
    clickAt(200, 200);

    expect(dialog.close).not.toHaveBeenCalled();
  });

  it('should not close when you drag from inside the popup to outside', () => {
    mouseDownAt(200, 200); // start inside
    clickAt(10, 10); // let go outside

    expect(dialog.close).not.toHaveBeenCalled();
  });

  it('should not close when you drag from outside the popup to inside', () => {
    mouseDownAt(10, 10); // start outside
    clickAt(200, 200); // let go inside

    expect(dialog.close).not.toHaveBeenCalled();
  });

  it('should not close when you click on text inside the popup', () => {
    // this time the click lands on the description, not on the dialog itself
    const description = compiled.querySelector('.preview-description')!;
    description.dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, clientX: 10, clientY: 10 }),
    );
    description.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 10, clientY: 10 }));

    expect(dialog.close).not.toHaveBeenCalled();
  });

  it('should close when the x button is clicked', () => {
    const xButton = compiled.querySelector('.close-button') as HTMLButtonElement;
    xButton.click();

    expect(dialog.close).toHaveBeenCalled();
  });

  it('should tell the landing page when it closes', () => {
    // a fake function that remembers if it was called
    const onClosed = vi.fn();
    component.closed.subscribe(onClosed);

    // the browser fires a "close" event whenever the popup closes
    dialog.dispatchEvent(new Event('close'));

    expect(onClosed).toHaveBeenCalled();
  });
});

describe('StoryPreview author link', () => {
  const realShowModal = HTMLDialogElement.prototype.showModal;

  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = vi.fn();
  });

  afterEach(() => {
    HTMLDialogElement.prototype.showModal = realShowModal;
  });

  // clicking the author's name should take you to their profile
  it("should link the author's name to their profile", async () => {
    await TestBed.configureTestingModule({
      imports: [StoryPreview],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const fixture = TestBed.createComponent(StoryPreview);
    fixture.componentRef.setInput('story', {
      story_id: '1',
      title: 'Test story',
      author: 'Test author',
      author_id: 'a1',
      description: 'A test description',
      updatedAt: '2026-10-19T11:03:46.435Z',
    });
    await fixture.whenStable();

    const link = (fixture.nativeElement as HTMLElement).querySelector('.author-link');
    expect(link?.textContent).toContain('Test author');
    expect(link?.getAttribute('href')).toBe('/profile/a1');
  });
});

describe('StoryPreview reading buttons', () => {
  let fixture: ComponentFixture<StoryPreview>;
  let compiled: HTMLElement;
  let progress: ReadingProgressService;

  const realShowModal = HTMLDialogElement.prototype.showModal;

  beforeEach(async () => {
    localStorage.clear();
    HTMLDialogElement.prototype.showModal = vi.fn();

    await TestBed.configureTestingModule({
      imports: [StoryPreview],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    progress = TestBed.inject(ReadingProgressService);
  });

  afterEach(() => {
    HTMLDialogElement.prototype.showModal = realShowModal;
    localStorage.clear();
  });

  // shows the popup for story "1" (popup from clicking story on landing oage)
  async function openPreview() {
    fixture = TestBed.createComponent(StoryPreview);
    fixture.componentRef.setInput('story', {
      story_id: '1',
      title: 'Test story',
      author: 'Test author',
      author_id: 'a1',
      description: 'A test description',
      updatedAt: '2026-10-19T11:03:46.435Z',
    });
    compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  // the text of every button and link at the bottom of the popup, reading ones first then the author's
  function actions() {
    return Array.from(compiled.querySelectorAll('.preview-actions a, .preview-actions button')).map(
      (el) => el.textContent?.trim(),
    );
  }

  // someone who hasnt opened the story just gets the one button for Read Story
  it('should show read story for a story the reader has not started', async () => {
    await openPreview();
    expect(actions()).toEqual(['Read Story']);
  });

  // someone whos partway through gets to pick between picking up where they were or starting again
  it('should offer continue reading and start over for a story the reader has started', async () => {
    progress.save('1', { chapterIndex: 0, lineId: 3 });
    await openPreview();

    expect(actions()).toEqual(['Continue Reading', 'Start Over']);
    // continue reading goes to the same reader link which opens at their saved place
    const continueLink = compiled.querySelector('.preview-actions a');
    expect(continueLink?.getAttribute('href')).toBe('/read/1');
  });

  // start over has to wipe the saved place before opening
  it('should forget the saved place and open the story when start over is clicked', async () => {
    progress.save('1', { chapterIndex: 1, lineId: 3 });
    await openPreview();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const startOver = Array.from(compiled.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Start Over'),
    ) as HTMLButtonElement;
    startOver.click();

    expect(progress.get('1')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/read', '1']);
  });
});

describe('StoryPreview author buttons', () => {
  let fixture: ComponentFixture<StoryPreview>;
  let component: StoryPreview;
  let compiled: HTMLElement;
  let httpTesting: HttpTestingController;

  const author: User = { ...GUEST_USER, _id: 'a1', username: 'author' };
  const someoneElse: User = { ...GUEST_USER, _id: 'b2', username: 'reader' };
  const currentUser = signal<User>(GUEST_USER); // who's signed in

  const realShowModal = HTMLDialogElement.prototype.showModal;
  const realClose = HTMLDialogElement.prototype.close;

  beforeEach(async () => {
    localStorage.clear();
    currentUser.set(GUEST_USER);
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();

    await TestBed.configureTestingModule({
      imports: [StoryPreview],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        // a fake auth service so each test can pick who's signed in
        {
          provide: AuthService,
          useValue: {
            currentUser,
            isSignedIn: computed(() => currentUser()._id !== GUEST_USER._id),
          },
        },
      ],
    }).compileComponents();
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    HTMLDialogElement.prototype.showModal = realShowModal;
    HTMLDialogElement.prototype.close = realClose;
    vi.restoreAllMocks();
    httpTesting.verify();
    localStorage.clear();
  });

  // shows the popup for story "1", written by user "a1". published unless a status is given
  async function openPreview(status?: StoryStatus) {
    fixture = TestBed.createComponent(StoryPreview);
    fixture.componentRef.setInput('story', {
      story_id: '1',
      title: 'Test story',
      author: 'Test author',
      author_id: 'a1',
      description: 'A test description',
      updatedAt: '2026-10-19T11:03:46.435Z',
      status,
    });
    component = fixture.componentInstance;
    compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  // the text of every button and link in the bottom row, in order
  function actions() {
    return Array.from(compiled.querySelectorAll('.preview-actions a, .preview-actions button')).map(
      (el) => el.textContent?.trim(),
    );
  }

  function deleteButton() {
    return compiled.querySelector('.delete-button') as HTMLButtonElement;
  }

  // edit and unpublish go right of read story, delete at the end of the same row
  it('should show edit, unpublish and delete to the story author after read story', async () => {
    currentUser.set(author);
    await openPreview('published');
    expect(actions()).toEqual(['Read Story', 'Edit', 'Unpublish', 'Delete']);
  });

  // so edit, unpublish and delete don't look like more ways to read the story
  it("should keep the author's buttons in their own row under the reading buttons", async () => {
    currentUser.set(author);
    await openPreview('published');
    expect(compiled.querySelector('.reading-actions')?.textContent).toContain('Read Story');
    expect(compiled.querySelector('.reading-actions')?.textContent).not.toContain('Edit');
    expect(compiled.querySelector('.author-actions')?.textContent).toContain('Your story');
  });

  it('should not show the author row to someone else', async () => {
    currentUser.set(someoneElse);
    await openPreview('published');
    expect(compiled.querySelector('.author-actions')).toBeNull();
  });

  it('should put the author buttons after continue reading and start over', async () => {
    currentUser.set(author);
    TestBed.inject(ReadingProgressService).save('1', { chapterIndex: 0, lineId: 3 });
    await openPreview();
    expect(actions()).toEqual(['Continue Reading', 'Start Over', 'Edit', 'Unpublish', 'Delete']);
  });

  // a draft has nothing to read yet and is already unpublished
  it('should only show edit and delete for a draft, and say only the author can see it', async () => {
    currentUser.set(author);
    await openPreview('draft');
    expect(actions()).toEqual(['Edit', 'Delete']);
    expect(compiled.querySelector('.preview-draft-note')?.textContent).toContain(
      'only you can see this story',
    );
  });

  // the comments dont show up right away when someone clicks a story
  // also arent even loaded until someone asks for them
  it('should open the comments when the comments button is clicked', async () => {
    await openPreview('published');
    expect(compiled.querySelector('app-comments-panel')).toBeNull();

    (compiled.querySelector('.comments-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(compiled.querySelector('app-comments-panel')).not.toBeNull();
    httpTesting.expectOne(`/api/v1/story/1/comment?page=${FIRST_PAGE}&limit=${COMMENTS_PER_PAGE}`);
  });

  // backend shouldnt allow comments on drafts
  it('should not have comments on a draft', async () => {
    currentUser.set(author);
    await openPreview('draft');
    expect(compiled.querySelector('.comments-button')).toBeNull();
  });

  it('should not say a published story is a draft', async () => {
    currentUser.set(author);
    await openPreview('published');
    expect(compiled.querySelector('.preview-draft-note')).toBeNull();
  });

  it('should not show edit and delete to someone else', async () => {
    currentUser.set(someoneElse);
    await openPreview();
    expect(actions()).toEqual(['Read Story']);
  });

  it('should not show edit and delete to a guest', async () => {
    await openPreview();
    expect(actions()).toEqual(['Read Story']);
  });

  function confirmPopup() {
    return compiled.querySelector('app-confirm-dialog dialog') as HTMLDialogElement | null;
  }

  // presses Delete on the preview, then the popup's own Delete button
  async function confirmDelete() {
    deleteButton().click();
    fixture.detectChanges();
    (confirmPopup()!.querySelector('.primary-button') as HTMLButtonElement).click();
    await fixture.whenStable();
  }

  // lets the delete finish after its response, then shows the result
  async function settle() {
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  }

  // whether the preview itself was closed. close is one shared fake, so check which dialog it ran on
  function previewClosed() {
    const preview = compiled.querySelector('dialog.story-preview');
    return vi.mocked(HTMLDialogElement.prototype.close).mock.contexts.includes(preview);
  }

  it('should ask in the confirm popup before deleting', async () => {
    currentUser.set(author);
    await openPreview();

    deleteButton().click();
    fixture.detectChanges();

    expect(confirmPopup()).not.toBeNull();
    expect(confirmPopup()!.textContent).toContain('Delete this story?');
    expect(confirmPopup()!.textContent).toContain(
      `${component.story().title} will be deleted. This can't be undone.`,
    );
    httpTesting.expectNone('/api/v1/story/1');
  });

  it('should delete the story, tell the page and close when the author confirms', async () => {
    currentUser.set(author);
    await openPreview();
    const onDeleted = vi.fn();
    component.deleted.subscribe(onDeleted);

    await confirmDelete();
    httpTesting.expectOne({ method: 'DELETE', url: '/api/v1/story/1' }).flush({});
    await settle();

    expect(onDeleted).toHaveBeenCalled();
    expect(previewClosed()).toBe(true);
  });

  it('should not delete anything and drop the popup if the author cancels', async () => {
    currentUser.set(author);
    await openPreview();

    deleteButton().click();
    fixture.detectChanges();
    // Cancel or Esc fires the popup's close event. the test browser can't really close it, so it's sent by hand
    confirmPopup()!.dispatchEvent(new Event('close'));
    fixture.detectChanges();

    expect(confirmPopup()).toBeNull();
    httpTesting.expectNone('/api/v1/story/1');
    expect(previewClosed()).toBe(false);
  });

  function editButton() {
    return compiled.querySelector('.edit-button') as HTMLButtonElement;
  }

  // what getSavedStory gives back, story.service.spec checks how it's made from the backend's answer
  const saved: SavedStory = {
    script: 'Hello, world.',
    metadata: { title: 'Test story', description: 'A test description' },
    characters: [],
    updated_at: 0,
  };

  it('should get the saved story, put it in the writer and open the writer page', async () => {
    currentUser.set(author);
    await openPreview();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const openSavedStory = vi
      .spyOn(TestBed.inject(WriterStateService), 'openSavedStory')
      .mockResolvedValue();
    // held until the test lets it finish, so the button can be checked while it's opening
    let finishFetch!: (story: SavedStory) => void;
    const getSavedStory = vi
      .spyOn(TestBed.inject(StoryService), 'getSavedStory')
      .mockReturnValue(new Promise((resolve) => (finishFetch = resolve)));

    editButton().click();
    fixture.detectChanges();
    expect(editButton().disabled).toBe(true);

    finishFetch(saved);
    await settle();

    expect(getSavedStory).toHaveBeenCalledWith('1');
    expect(openSavedStory).toHaveBeenCalledWith('1', saved);
    expect(navigate).toHaveBeenCalledWith(['/write', '1']);
  });

  it('should show an error and stay on the page if the story cannot be fetched', async () => {
    currentUser.set(author);
    await openPreview();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    vi.spyOn(TestBed.inject(StoryService), 'getSavedStory').mockRejectedValue(
      new Error('Server Error'),
    );

    editButton().click();
    await settle();

    expect(compiled.querySelector('.edit-error')).not.toBeNull();
    expect(editButton().disabled).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('should show an error and stay open if the delete fails', async () => {
    currentUser.set(author);
    await openPreview();
    const onDeleted = vi.fn();
    component.deleted.subscribe(onDeleted);

    await confirmDelete();
    httpTesting
      .expectOne('/api/v1/story/1')
      .flush({ message: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });
    await settle();

    expect(onDeleted).not.toHaveBeenCalled();
    expect(compiled.querySelector('.delete-error')).not.toBeNull();
    expect(previewClosed()).toBe(false);
  });

  function unpublishButton() {
    return compiled.querySelector('.unpublish-button') as HTMLButtonElement;
  }

  // presses Unpublish on the preview, then the popup's own Unpublish button
  async function confirmUnpublish() {
    unpublishButton().click();
    fixture.detectChanges();
    (confirmPopup()!.querySelector('.primary-button') as HTMLButtonElement).click();
    await fixture.whenStable();
  }

  it('should ask in the confirm popup before unpublishing', async () => {
    currentUser.set(author);
    await openPreview('published');

    unpublishButton().click();
    fixture.detectChanges();

    expect(confirmPopup()!.textContent).toContain('Unpublish this story?');
    expect(confirmPopup()!.textContent).toContain(
      'Test story will be hidden from readers and moved to your drafts.',
    );
    httpTesting.expectNone('/api/v1/story/1');
  });

  it('should turn the story back into a draft, tell the page and close when the author confirms', async () => {
    currentUser.set(author);
    await openPreview('published');
    const onUnpublished = vi.fn();
    component.unpublished.subscribe(onUnpublished);

    await confirmUnpublish();
    const request = httpTesting.expectOne({ method: 'PATCH', url: '/api/v1/story/1' });
    expect(request.request.body).toEqual({ status: 'draft' });
    request.flush({ success: true, message: 'ok', data: {} });
    await settle();

    expect(onUnpublished).toHaveBeenCalled();
    expect(previewClosed()).toBe(true);
  });

  it('should not unpublish anything if the author cancels', async () => {
    currentUser.set(author);
    await openPreview('published');

    unpublishButton().click();
    fixture.detectChanges();
    confirmPopup()!.dispatchEvent(new Event('close'));
    fixture.detectChanges();

    expect(confirmPopup()).toBeNull();
    httpTesting.expectNone('/api/v1/story/1');
    expect(previewClosed()).toBe(false);
  });

  it('should show an error and stay open if the unpublish fails', async () => {
    currentUser.set(author);
    await openPreview('published');
    const onUnpublished = vi.fn();
    component.unpublished.subscribe(onUnpublished);

    await confirmUnpublish();
    httpTesting
      .expectOne('/api/v1/story/1')
      .flush({ message: 'Forbidden' }, { status: 403, statusText: 'Forbidden' });
    await settle();

    expect(onUnpublished).not.toHaveBeenCalled();
    expect(compiled.querySelector('.unpublish-error')?.textContent).toContain(
      "This story couldn't be unpublished.",
    );
    expect(unpublishButton().disabled).toBe(false);
    expect(previewClosed()).toBe(false);
  });
});
