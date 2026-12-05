import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CommentPage, StoryComment } from '../../../models/comment';
import { GUEST_USER, User } from '../../../models/auth';
import { AuthService } from '../../services/account/auth.service';
import {
  CommentService,
  FIRST_PAGE,
  MAX_COMMENT_LENGTH,
} from '../../services/stories/comment.service';
import {
  CommentsPanel,
  HOURS_PER_DAY,
  MINUTES_PER_HOUR,
  MS_PER_MINUTE,
  postedTime,
} from './comments-panel';

describe('postedTime', () => {
  const now = new Date('2026-12-04T15:00'); // so its 3pm wherever the tests run

  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(now.getTime());
  });

  afterEach(() => vi.restoreAllMocks());

  function minutesAgo(minutes: number) {
    return postedTime(new Date(now.getTime() - minutes * MS_PER_MINUTE).toISOString());
  }

  // checks both sides of each switch to find off by one errors
  it('should show minutes, then hours, then the date and time', () => {
    const minutesPerDay = HOURS_PER_DAY * MINUTES_PER_HOUR;
    expect(minutesAgo(0)).toBe('just now');
    expect(minutesAgo(1)).toBe('1 min ago');
    expect(minutesAgo(MINUTES_PER_HOUR - 1)).toBe('59 min ago');
    expect(minutesAgo(MINUTES_PER_HOUR)).toBe('1h ago');
    expect(minutesAgo(minutesPerDay - 1)).toBe('23h ago');
    expect(minutesAgo(minutesPerDay)).toBe('Dec 3, 2026, 3:00 PM');
  });
});

describe('CommentsPanel', () => {
  let fixture: ComponentFixture<CommentsPanel>;
  let compiled: HTMLElement;

  const totalComments = 6;
  const totalPages = 2;
  const me: User = { ...GUEST_USER, _id: 'u1', username: 'johndoe', displayName: 'John Doe' };
  const isSignedIn = signal(true);
  const currentUser = signal<User>(me);
  const getComments = vi.fn<(storyId: string, page: number) => Promise<CommentPage>>();
  const postComment = vi.fn<(storyId: string, text: string) => Promise<void>>();
  const updateComment =
    vi.fn<
      (
        storyId: string,
        commentId: string,
        text: string,
      ) => Promise<Pick<StoryComment, 'text' | 'editedAt'>>
    >();
  const deleteComment = vi.fn<(storyId: string, commentId: string) => Promise<void>>();

  // a comment by the signed in user on this page
  function myComment(page: number): StoryComment {
    return {
      comment_id: `c${page}`,
      authorId: me._id,
      displayName: me.displayName,
      username: me.username,
      text: `comment on page ${page}`,
      editedAt: null,
      createdAt: new Date().toISOString(),
    };
  }

  // someone else's comment, which the signed in user shouldnt be able to change
  const theirComment: StoryComment = {
    comment_id: 'theirs',
    authorId: 'u2',
    displayName: 'Ada Writes',
    username: 'ada',
    text: 'not yours',
    editedAt: '2026-12-01T12:00:00.000Z',
    createdAt: '2026-12-01T11:00:00.000Z',
  };

  // the actual showModal and close
  // put back after each test
  const realShowModal = HTMLDialogElement.prototype.showModal;
  const realClose = HTMLDialogElement.prototype.close;

  beforeEach(async () => {
    // the test browser doesn't have these
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();
    isSignedIn.set(true);
    currentUser.set(me);
    postComment.mockReset().mockResolvedValue();
    deleteComment.mockReset().mockResolvedValue();
    updateComment.mockReset().mockImplementation(async (_storyId, _commentId, text) => ({
      text,
      editedAt: new Date().toISOString(),
    }));
    // the first page has one of mine and one of theirs, the last page only has one of mine
    getComments.mockReset().mockImplementation(async (_storyId, page) => {
      const comments = [myComment(page)];
      if (page === FIRST_PAGE) {
        comments.push(theirComment);
      }
      return { comments, total: totalComments, totalPages };
    });

    await TestBed.configureTestingModule({
      imports: [CommentsPanel],
      providers: [
        { provide: AuthService, useValue: { isSignedIn, currentUser } },
        {
          provide: CommentService,
          useValue: { getComments, postComment, updateComment, deleteComment },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CommentsPanel);
    fixture.componentRef.setInput('storyId', '1');
    compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    HTMLDialogElement.prototype.showModal = realShowModal;
    HTMLDialogElement.prototype.close = realClose;
  });

  function click(selector: string) {
    (compiled.querySelector(selector) as HTMLButtonElement).click();
    return fixture.whenStable();
  }

  // types into the post box or the edit box if a selector is given
  function type(text: string, selector = '.comment-form textarea') {
    const box = compiled.querySelector(selector) as HTMLTextAreaElement;
    box.value = text;
    box.dispatchEvent(new Event('input'));
    return fixture.whenStable();
  }

  function postButton() {
    return compiled.querySelector('.post-button') as HTMLButtonElement;
  }

  it('should show who posted each comment', () => {
    expect(compiled.querySelector('.comment-display-name')?.textContent).toBe('John Doe');
    expect(compiled.querySelector('.comment-username')?.textContent).toBe('@johndoe');
    expect(compiled.querySelector('.comment-picture')?.getAttribute('src')).toBe(
      '/images/profile.png',
    );
  });

  it('should load the next page when next is clicked', async () => {
    await click('.next-page');
    expect(getComments).toHaveBeenLastCalledWith('1', FIRST_PAGE + 1);
    expect(compiled.querySelector('.comment-text')?.textContent).toBe('comment on page 2');
  });

  // consider spaces on their own as empty aswell
  it('should not let an empty comment be posted', async () => {
    expect(postButton().disabled).toBe(true);
    await type('   ');
    expect(postButton().disabled).toBe(true);
  });

  it('should show the max length', () => {
    expect(compiled.querySelector('.comment-length')?.textContent).toBe(`0/${MAX_COMMENT_LENGTH}`);
    expect(compiled.querySelector('textarea')?.maxLength).toBe(MAX_COMMENT_LENGTH);
  });

  // new comments are on the first page so posting from another page has to go back to it
  it('should go back to the first page and load the new comment after posting', async () => {
    await click('.next-page');
    await type(' Loved it! ');
    await click('.post-button');

    expect(postComment).toHaveBeenCalledWith('1', 'Loved it!');
    // first page, the next page, then the first page again
    expect(getComments).toHaveBeenCalledTimes(3);
    expect(getComments).toHaveBeenLastCalledWith('1', FIRST_PAGE);
    expect(compiled.querySelector('textarea')?.value).toBe('');
  });

  // same thing when already on the first page where the page number doesnt change
  it('should load the new comment when posting from the first page', async () => {
    await type('Loved it!');
    await click('.post-button');
    expect(getComments).toHaveBeenCalledTimes(2); // once when the panel opened, once after posting
  });

  // if comment doesnt post for some reason, keep what user typed
  it('should keep what was typed if posting fails', async () => {
    postComment.mockRejectedValue(new HttpErrorResponse({ status: 0 }));
    await type('Loved it!');
    await click('.post-button');

    expect(compiled.querySelector('textarea')?.value).toBe('Loved it!');
    expect(compiled.querySelector('.comments-error')?.textContent).toContain("couldn't be posted");
  });

  it('should let guests read comments but not post', async () => {
    isSignedIn.set(false);
    await fixture.whenStable();
    expect(compiled.querySelector('textarea')).toBeNull();
    expect(compiled.querySelector('.comment-text')).not.toBeNull();
    expect(compiled.textContent).toContain('Sign in to comment');
  });

  // the edit and delete buttons under the comment with this text
  function actionsFor(text: string) {
    const comments = Array.from(compiled.querySelectorAll('.comment'));
    const article = comments.find(
      (comment) => comment.querySelector('.comment-text')?.textContent === text,
    );
    return article?.querySelector('.comment-actions') ?? null;
  }

  it('should only show edit and delete on your own comments', () => {
    expect(actionsFor('comment on page 1')?.textContent).toContain('Edit');
    expect(actionsFor('comment on page 1')?.textContent).toContain('Delete');
    expect(actionsFor('not yours')).toBeNull();
  });

  it('should not show edit and delete to a guest', async () => {
    isSignedIn.set(false);
    currentUser.set(GUEST_USER);
    await fixture.whenStable();
    expect(compiled.querySelector('.comment-actions')).toBeNull();
  });

  it('should show the edited label only on edited comments', () => {
    const labels = Array.from(compiled.querySelectorAll('.comment')).map(
      (comment) => comment.querySelector('.edited-label')?.textContent ?? null,
    );
    expect(labels).toEqual([null, '(edited)']);
  });

  // the saved comment swaps in on screen with its label
  it('should save an edit and show it as edited', async () => {
    await click('.edit-comment');
    expect((compiled.querySelector('.edit-form textarea') as HTMLTextAreaElement).value).toBe(
      'comment on page 1',
    );
    await type(' fixed my typo ', '.edit-form textarea');
    await click('.save-edit');

    expect(updateComment).toHaveBeenCalledWith('1', 'c1', 'fixed my typo');
    expect(compiled.querySelector('.edit-form')).toBeNull();
    expect(compiled.querySelector('.comment-text')?.textContent).toBe('fixed my typo');
    expect(compiled.querySelector('.comment .edited-label')).not.toBeNull();
    expect(getComments).toHaveBeenCalledTimes(1);
  });

  // saving the same text would still mark it as edited
  // and an empty comment isn't allowed
  it('should not save an edit that is empty or unchanged', async () => {
    await click('.edit-comment');
    const save = compiled.querySelector('.save-edit') as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    await type('   ', '.edit-form textarea');
    expect(save.disabled).toBe(true);
  });

  it('should put the comment back the way it was when the edit is cancelled', async () => {
    await click('.edit-comment');
    await type('changed my mind', '.edit-form textarea');
    await click('.cancel-edit');

    expect(updateComment).not.toHaveBeenCalled();
    expect(compiled.querySelector('.comment-text')?.textContent).toBe('comment on page 1');
  });

  // they shouldnt lose what they typed because the save didnt go through
  it('should keep the edit box open if saving fails', async () => {
    updateComment.mockRejectedValue(new HttpErrorResponse({ status: 0 }));
    await click('.edit-comment');
    await type('fixed my typo', '.edit-form textarea');
    await click('.save-edit');

    expect((compiled.querySelector('.edit-form textarea') as HTMLTextAreaElement).value).toBe(
      'fixed my typo',
    );
    expect(compiled.querySelector('.comments-error')?.textContent).toContain("couldn't be saved");
  });

  function confirmPopup() {
    return compiled.querySelector('app-confirm-dialog dialog') as HTMLDialogElement | null;
  }

  // presses delete on the comment, then delete in the "are you sure?" popup
  async function confirmDelete() {
    await click('.delete-comment');
    (confirmPopup()!.querySelector('.primary-button') as HTMLButtonElement).click();
    await fixture.whenStable();
  }

  it('should ask before deleting a comment', async () => {
    await click('.delete-comment');
    expect(confirmPopup()?.textContent).toContain('Delete this comment?');
    expect(deleteComment).not.toHaveBeenCalled();
  });

  it('should delete the comment and load the page again once confirmed', async () => {
    await confirmDelete();
    expect(deleteComment).toHaveBeenCalledWith('1', 'c1');
    expect(getComments).toHaveBeenCalledTimes(2); // once when the panel opened, once after deleting
    expect(getComments).toHaveBeenLastCalledWith('1', FIRST_PAGE);
  });

  // the last page would be empty after deleting its only comment
  it('should go back a page after deleting the only comment on it', async () => {
    await click('.next-page');
    await confirmDelete();
    expect(getComments).toHaveBeenLastCalledWith('1', FIRST_PAGE);
  });

  it('should say so if the delete fails', async () => {
    deleteComment.mockRejectedValue(new HttpErrorResponse({ status: 0 }));
    await confirmDelete();
    expect(compiled.querySelector('.comments-error')?.textContent).toContain("couldn't be deleted");
  });
});
