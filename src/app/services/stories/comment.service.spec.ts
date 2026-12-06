import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { COMMENTS_PER_PAGE, CommentService } from './comment.service';

describe('CommentService', () => {
  let service: CommentService;
  let httpTesting: HttpTestingController;

  // user ids from backend
  const USER_ID_LENGTH = 24;
  const adaId = 'a'.repeat(USER_ID_LENGTH);
  const bobId = 'b'.repeat(USER_ID_LENGTH);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CommentService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  function comment(id: string, authorId: string, displayName: string) {
    return {
      _id: id,
      authorId,
      author: { displayName },
      text: `comment ${id}`,
      editedAt: null,
      createdAt: '2026-12-01T12:00:00.000Z',
    };
  }

  // usernames aren't sent with comments, so this makes sure each person is looked up (only once)
  // and that a failed lookup doesn't take the comments down with it
  it('should get a page of comments with usernames', async () => {
    const page = 2;
    const total = 8;
    const totalPages = 2;
    const logError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const result = service.getComments('1', page);

    httpTesting.expectOne(`/api/v1/story/1/comment?page=${page}&limit=${COMMENTS_PER_PAGE}`).flush({
      data: [comment('c1', adaId, 'Ada'), comment('c2', bobId, 'Bob'), comment('c3', adaId, 'Ada')],
      meta: { page, limit: COMMENTS_PER_PAGE, total, totalPages },
    });
    await new Promise((resolve) => setTimeout(resolve)); // the lookups start after the comments arrive
    httpTesting.expectOne(`/api/v1/user/${adaId}/profile`).flush({ data: { username: 'ada' } });
    httpTesting
      .expectOne(`/api/v1/user/${bobId}/profile`)
      .flush({}, { status: 500, statusText: 'Server Error' });

    const loaded = await result;
    expect(loaded.comments.map((c) => c.username)).toEqual(['ada', null, 'ada']);
    expect(loaded.comments[1].displayName).toBe('Bob');
    expect(loaded.total).toBe(total);
    expect(loaded.totalPages).toBe(totalPages);
    // bob's lookup failing has to be logged, not swallowed
    expect(logError).toHaveBeenCalledWith(
      `Couldn't get the username for user ${bobId}`,
      expect.anything(),
    );
    logError.mockRestore();
  });

  it('should post a comment to the story', async () => {
    const result = service.postComment('1', 'Loved it!');
    const request = httpTesting.expectOne({ method: 'POST', url: '/api/v1/story/1/comment' });
    expect(request.request.body).toEqual({ text: 'Loved it!' });
    request.flush({});
    await result;
  });

  // the panel shows the saved text and edited time straight from what the backend sends back
  it('should edit a comment and give back the saved text and edit time', async () => {
    const editedAt = '2026-12-05T10:00:00.000Z';
    const result = service.updateComment('1', 'c1', 'Fixed it');
    const request = httpTesting.expectOne({ method: 'PATCH', url: '/api/v1/story/1/comment/c1' });
    expect(request.request.body).toEqual({ text: 'Fixed it' });
    request.flush({ data: { ...comment('c1', adaId, 'Ada'), text: 'Fixed it', editedAt } });

    expect(await result).toEqual({ text: 'Fixed it', editedAt });
  });

  it('should delete a comment', async () => {
    const result = service.deleteComment('1', 'c1');
    httpTesting.expectOne({ method: 'DELETE', url: '/api/v1/story/1/comment/c1' }).flush({});
    await result;
  });
});
