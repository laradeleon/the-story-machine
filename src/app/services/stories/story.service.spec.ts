import { TestBed } from '@angular/core/testing';
import { ApplicationRef, Injector, runInInjectionContext } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { FIRST_CHAPTER_NAME, StoryService, toStoryDetails } from './story.service';
import { ChapterNotFoundError } from '../../../models/errors';

describe('StoryService', () => {
  let service: StoryService;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      // provideHttpClientTesting means no real requests get sent, we answer them ourselves in the test
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(StoryService);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    // makes sure there are no requests left over that we didnt check
    httpTesting.verify();
  });

  // gives the resource time to send its request and get the response back
  async function waitForResource() {
    TestBed.inject(ApplicationRef).tick();
    await new Promise((resolve) => setTimeout(resolve));
  }

  // resource() only works inside an injection context (like inside a component) so we make one here
  function getChapter(storyId: string, chapterIndex: number) {
    return runInInjectionContext(TestBed.inject(Injector), () =>
      service.getChapter(
        () => storyId,
        () => chapterIndex,
      ),
    );
  }

  // pretends to be the backend answering the list of chapters for story s1 (two chapters)
  async function answerChapterList() {
    httpTesting.expectOne('/api/v1/story/s1/chapter').flush({
      success: true,
      message: 'Chapters fetched',
      data: [
        {
          title: 'The Clockwork Heist',
          author: 'mock-author',
          story_id: 's1',
          chapter_id: 'c1',
          chapter_name: 'Chapter 1: The Vault',
        },
        {
          title: 'The Clockwork Heist',
          author: 'mock-author',
          story_id: 's1',
          chapter_id: 'c2',
          chapter_name: 'Chapter 2: The Escape',
        },
      ],
    });
    await waitForResource();
  }

  // the single chapter response, with these lines in its script
  function chapterResponse(chapterId: string, chapterName: string, lines: object[]) {
    return {
      success: true,
      message: 'Chapter fetched',
      data: {
        title: 'The Clockwork Heist',
        author: 'mock-author',
        story_id: 's1',
        chapter_id: chapterId,
        chapter_name: chapterName,
        characters: {},
        story: { flags: {}, variables: [], lines },
      },
    };
  }

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should get the first chapter title and lines', async () => {
    const chapter = getChapter('s1', 0);
    await waitForResource();
    await answerChapterList();

    httpTesting
      .expectOne('/api/v1/story/s1/chapter/c1')
      .flush(chapterResponse('c1', 'Chapter 1: The Vault', [{ line_id: 0, end: true }]));
    await waitForResource();

    expect(chapter.value()).toEqual({
      title: 'Chapter 1: The Vault',
      lines: [{ line_id: 0, end: true }],
      hasNextChapter: true,
      characters: [],
      backgrounds: [],
    });
  });

  it("should give the reader the chapter's character and background pictures", async () => {
    const chapter = getChapter('s1', 0);
    await waitForResource();
    await answerChapterList();

    const picture = { image: 'https://x/p.webp', portrait_x: 10, portrait_y: 0, zoom: 120 };
    const response = chapterResponse('c1', 'Chapter 1', []);
    httpTesting.expectOne('/api/v1/story/s1/chapter/c1').flush({
      ...response,
      data: {
        ...response.data,
        characters: {
          Dave: { name: 'Dave', description: null, emotions: [{ emotion: 'happy', ...picture }] },
        },
        backgrounds: { Cabin: { background: 'Cabin', ...picture } },
      },
    });
    await waitForResource();

    const loaded = { image_url: 'https://x/p.webp', portrait_x: 10, portrait_y: 0, zoom: 120 };
    expect(chapter.value()?.characters?.[0].emotions).toEqual([
      { id: expect.any(String), emotion: 'happy', ...loaded },
    ]);
    expect(chapter.value()?.backgrounds).toEqual([
      { id: expect.any(String), background: 'Cabin', ...loaded },
    ]);
  });

  it('should get a later chapter and know it is the last one', async () => {
    const chapter = getChapter('s1', 1);
    await waitForResource();
    await answerChapterList();

    httpTesting
      .expectOne('/api/v1/story/s1/chapter/c2')
      .flush(chapterResponse('c2', 'Chapter 2: The Escape', []));
    await waitForResource();

    expect(chapter.value()?.title).toBe('Chapter 2: The Escape');
    expect(chapter.value()?.hasNextChapter).toBe(false);
  });

  it('should give back no lines if the chapter has no script yet', async () => {
    const chapter = getChapter('s1', 0);
    await waitForResource();
    await answerChapterList();

    httpTesting
      .expectOne('/api/v1/story/s1/chapter/c1')
      .flush(chapterResponse('c1', 'Chapter 1: The Vault', []));
    await waitForResource();

    expect(chapter.value()?.lines).toEqual([]);
  });

  it('should have an error if the story has no chapter at that position', async () => {
    const chapter = getChapter('s1', 5);
    await waitForResource();
    await answerChapterList(); // only two chapters, so there is no chapter 6 to request

    expect(chapter.error()).toBeInstanceOf(ChapterNotFoundError);
  });

  it('should have an error if the request fails', async () => {
    const chapter = getChapter('s1', 0);
    await waitForResource();

    httpTesting
      .expectOne('/api/v1/story/s1/chapter')
      .flush('Not found', { status: 404, statusText: 'Not Found' });
    await waitForResource();

    expect(chapter.error()).toBeTruthy();
    expect(chapter.error()).not.toBeInstanceOf(ChapterNotFoundError);
  });

  function getStories() {
    return runInInjectionContext(TestBed.inject(Injector), () => service.getStories());
  }

  it('should get published stories with their author names', async () => {
    const stories = getStories();
    await waitForResource();

    httpTesting.expectOne('/api/v1/story?status=published').flush({
      success: true,
      message: 'ok',
      data: [
        {
          _id: 's1',
          title: 'Story 1',
          authorId: 'a1',
          author: { displayName: 'Lara' },
          description: 'd1',
          updatedAt: '2026-10-01',
        },
        {
          _id: 's2',
          title: 'Story 2',
          authorId: 'a1',
          author: { displayName: 'Lara' },
          description: 'd2',
          updatedAt: '2026-10-02',
        },
      ],
    });
    await waitForResource();

    // the name comes with each story
    expect(stories.value()).toEqual([
      {
        story_id: 's1',
        title: 'Story 1',
        author: 'Lara',
        author_id: 'a1', // so the popup can link to the author's profile
        description: 'd1',
        updatedAt: '2026-10-01',
      },
      {
        story_id: 's2',
        title: 'Story 2',
        author: 'Lara',
        author_id: 'a1',
        description: 'd2',
        updatedAt: '2026-10-02',
      },
    ]);
  });

  it("should use 'Unknown author' if the story has no author name", async () => {
    const stories = getStories();
    await waitForResource();

    // no author object on the story
    httpTesting.expectOne('/api/v1/story?status=published').flush({
      success: true,
      message: 'ok',
      data: [
        { _id: 's1', title: 'Story 1', authorId: 'a1', description: 'd1', updatedAt: '2026-10-01' },
      ],
    });
    await waitForResource();

    expect(stories.value()[0].author).toBe('Unknown author');
  });

  it('should give back no stories if there are none published', async () => {
    const stories = getStories();
    await waitForResource();

    httpTesting.expectOne('/api/v1/story?status=published').flush({
      success: true,
      message: 'ok',
      data: [],
    });
    await waitForResource();

    // verify() in afterEach fails the test if any /api/v1/user request was sent
    expect(stories.value()).toEqual([]);
  });

  // answers GET /story/s1 with a story that has one character
  function answerStory() {
    httpTesting.expectOne('/api/v1/story/s1').flush({
      success: true,
      message: 'Story fetched',
      data: {
        _id: 's1',
        title: 'The Lighthouse',
        authorId: 'a1',
        description: 'A storm',
        updatedAt: '2026-10-01',
        characters: [{ name: 'Dave', description: null, emotions: [] }],
      },
    });
  }

  it('should get the saved script, metadata and characters for editing', async () => {
    const saved = service.getSavedStory('s1');

    answerStory();
    const file = httpTesting.expectOne('/api/v1/story/s1/file');
    expect(file.request.responseType).toBe('text');
    file.flush('Hello, world.');

    expect(await saved).toEqual({
      script: 'Hello, world.',
      metadata: { title: 'The Lighthouse', description: 'A storm' },
      characters: [{ name: 'Dave', description: null, emotions: [] }],
      updated_at: Date.parse('2026-10-01'),
    });
  });

  it('should give back an empty script if the story has no file yet', async () => {
    const saved = service.getSavedStory('s1');

    answerStory();
    httpTesting
      .expectOne('/api/v1/story/s1/file')
      .flush('No file', { status: 404, statusText: 'Not Found' });

    expect((await saved).script).toBe('');
  });

  it('should send only the fields given when changing a story', async () => {
    const patched = service.updateStory('s1', { status: 'published', title: 'The Lighthouse' });

    const request = httpTesting.expectOne({ method: 'PATCH', url: '/api/v1/story/s1' });
    expect(request.request.body).toEqual({ status: 'published', title: 'The Lighthouse' });
    request.flush({ success: true, message: 'Story updated', data: { _id: 's1' } });

    expect(await patched).toEqual({ _id: 's1' });
  });

  it('should upload the script as a plain text file in the "file" field', async () => {
    // the test browser's FormData gives files back as text, so check what's put into it instead
    const append = vi.spyOn(FormData.prototype, 'append');
    const uploaded = service.uploadScript('s1', 'Hello, world.');

    const request = httpTesting.expectOne({ method: 'PUT', url: '/api/v1/story/s1/file' });
    expect(request.request.body).toBeInstanceOf(FormData);
    const [field, file] = append.mock.calls[0] as [string, File];
    expect(field).toBe('file');
    expect(file.type).toBe('text/plain'); // the backend turns anything else away
    expect(await file.text()).toBe('Hello, world.');
    request.flush({ success: true, message: 'Story file uploaded', data: { _id: 's1' } });

    await uploaded;
    append.mockRestore();
  });

  describe('pictures', () => {
    const url = 'https://example.blob.core.windows.net/images/s1/a1.webp';

    it('should upload a picture in the "file" field and give back its url', async () => {
      const append = vi.spyOn(FormData.prototype, 'append');
      const picture = new Blob(['x'], { type: 'image/webp' });
      const uploaded = service.uploadAsset('s1', picture);

      const request = httpTesting.expectOne({ method: 'POST', url: '/api/v1/story/s1/asset' });
      expect(request.request.body).toBeInstanceOf(FormData);
      const [field, file] = append.mock.calls[0] as [string, Blob];
      expect(field).toBe('file');
      expect(file.type).toBe('image/webp');
      request.flush({ success: true, message: 'Asset uploaded', data: { url } });

      expect(await uploaded).toBe(url);
      append.mockRestore();
    });

    it('should delete a picture by its url', async () => {
      const deleted = service.deleteAsset('s1', url);

      const request = httpTesting.expectOne(
        (r) => r.method === 'DELETE' && r.url === '/api/v1/story/s1/asset',
      );
      expect(request.request.params.get('url')).toBe(url);
      request.flush({ success: true, message: 'Asset deleted', data: null });

      await deleted;
    });

    it('should count a picture that is already gone as deleted', async () => {
      const deleted = service.deleteAsset('s1', url);

      httpTesting
        .expectOne((r) => r.url === '/api/v1/story/s1/asset')
        .flush('Asset not found', { status: 404, statusText: 'Not Found' });

      await deleted;
    });

    it('should fail if a picture could not be deleted for another reason', async () => {
      const deleted = service.deleteAsset('s1', url);

      httpTesting
        .expectOne((r) => r.url === '/api/v1/story/s1/asset')
        .flush('Forbidden', { status: 403, statusText: 'Forbidden' });

      await expect(deleted).rejects.toBeTruthy();
    });
  });

  describe('saveChapter', () => {
    const script = {
      flags: {},
      variables: [] as [],
      lines: [{ line_id: 0, end: true as const }],
    };

    // lets saveChapter() send its next request after the last one was answered
    const nextRequest = () => new Promise((resolve) => setTimeout(resolve));

    it('should make the first chapter with the script when the story has none', async () => {
      const saved = service.saveChapter('s1', script);

      httpTesting.expectOne('/api/v1/story/s1/chapter').flush({ success: true, data: [] });
      await nextRequest();
      const create = httpTesting.expectOne({ method: 'POST', url: '/api/v1/story/s1/chapter' });
      expect(create.request.body).toEqual({ chapter_name: FIRST_CHAPTER_NAME, story: script });
      create.flush({ success: true, data: {} });

      await saved;
    });

    it("should replace the first chapter's script instead of adding another chapter", async () => {
      const saved = service.saveChapter('s1', script);

      httpTesting.expectOne('/api/v1/story/s1/chapter').flush({
        success: true,
        data: [{ chapter_id: 'c1', chapter_name: 'Chapter 1' }],
      });
      await nextRequest();
      const replace = httpTesting.expectOne({
        method: 'PUT',
        url: '/api/v1/story/s1/chapter/c1/script',
      });
      expect(replace.request.body).toEqual(script);
      replace.flush({ success: true, data: {} });

      await saved;
    });
  });

  // make sure that the writer properly changes between "Publish" and "Publish Changes" depending on whether the story is a draft or not
  it('should say whether a story is published', async () => {
    const published = service.isPublished('s1');
    httpTesting
      .expectOne('/api/v1/story/s1')
      .flush({ success: true, data: { status: 'published' } });
    expect(await published).toBe(true);

    const draft = service.isPublished('s2');
    httpTesting.expectOne('/api/v1/story/s2').flush({ success: true, data: { status: 'draft' } });
    expect(await draft).toBe(false);
  });

  it('should fail if the script request fails for another reason', async () => {
    const script = service.getScript('s1');

    httpTesting
      .expectOne('/api/v1/story/s1/file')
      .flush('Oops', { status: 500, statusText: 'Server Error' });

    await expect(script).rejects.toBeTruthy();
  });
});

describe('toStoryDetails', () => {
  // the preview popup uses the status to know if it's a draft
  it('should keep whether the story is a draft or published', () => {
    const story = {
      _id: 's1',
      authorId: 'a1',
      author: { displayName: 'Ada' },
      title: 'The Clockwork Heist',
      description: 'A heist.',
      updatedAt: '2026-11-30T12:00:00.000Z',
    };

    expect(toStoryDetails({ ...story, status: 'draft' }).status).toBe('draft');
    expect(toStoryDetails({ ...story, status: 'published' }).status).toBe('published');
  });
});
