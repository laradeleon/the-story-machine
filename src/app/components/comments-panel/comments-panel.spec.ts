import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CommentPage } from '../../../models/comment';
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
  const isSignedIn = signal(true);
  const getComments = vi.fn<(storyId: string, page: number) => Promise<CommentPage>>();
  const postComment = vi.fn<(storyId: string, text: string) => Promise<void>>();

  beforeEach(async () => {
    isSignedIn.set(true);
    postComment.mockReset().mockResolvedValue();
    getComments.mockReset().mockImplementation(async (_storyId, page) => ({
      comments: [
        {
          comment_id: `c${page}`,
          displayName: 'John Doe',
          username: 'johndoe',
          text: `comment on page ${page}`,
          createdAt: new Date().toISOString(),
        },
      ],
      total: totalComments,
      totalPages,
    }));

    await TestBed.configureTestingModule({
      imports: [CommentsPanel],
      providers: [
        { provide: AuthService, useValue: { isSignedIn } },
        { provide: CommentService, useValue: { getComments, postComment } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(CommentsPanel);
    fixture.componentRef.setInput('storyId', '1');
    compiled = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  function click(selector: string) {
    (compiled.querySelector(selector) as HTMLButtonElement).click();
    return fixture.whenStable();
  }

  function type(text: string) {
    const box = compiled.querySelector('textarea')!;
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
});
