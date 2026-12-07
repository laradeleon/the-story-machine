import { TestBed } from '@angular/core/testing';
import { ApplicationRef } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { routes } from './app.routes';
import { clearAll, saveDraft } from './services/shared/saved-values';
import { WriterStateService } from './services/writer/writer-state.service';

describe('Integration: finding and reading a story', () => {
  let harness: RouterTestingHarness;
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      // the real routes from app.routes.ts, not an empty list
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    httpTesting = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    httpTesting.verify();
  });

  // whatever page the router is showing right now
  function page(): HTMLElement {
    return harness.routeNativeElement!;
  }

  // lets angular send requests and update the page
  async function waitForPage() {
    TestBed.inject(ApplicationRef).tick();
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.inject(ApplicationRef).tick();
  }

  // clicks the link that has this text on it
  async function clickLink(text: string) {
    const links = Array.from(page().querySelectorAll('a'));
    const link = links.find((l) => l.textContent?.includes(text)) as HTMLAnchorElement;
    link.click();
    await waitForPage();
  }

  // clicks the reader page to go to the next line
  async function clickPage() {
    const readerPage = page().querySelector('button.reader-page') as HTMLButtonElement;
    readerPage.click();
    await waitForPage();
  }

  // pretends to be the backend answering the landing page's requests
  async function answerStoryList() {
    httpTesting.expectOne('/api/v1/story?status=published').flush({
      success: true,
      message: 'ok',
      data: [
        {
          _id: 's1',
          title: 'The Lion at the Door',
          authorId: 'a1',
          author: { displayName: 'Lara' },
          description: 'Who is there?',
          updatedAt: '2026-10-20',
        },
      ],
    });
    await waitForPage();
  }

  // pretends to be the backend answering the reader's requests: first the list of chapters, then chapter 1
  async function answerChapter() {
    const chapterSummary = {
      title: 'The Lion at the Door',
      author: 'lara',
      story_id: 's1',
      chapter_id: 'c1',
      chapter_name: 'Chapter 1: The Lion at the Door',
    };
    httpTesting
      .expectOne('/api/v1/story/s1/chapter')
      .flush({ success: true, message: 'ok', data: [chapterSummary] });
    await waitForPage();

    httpTesting.expectOne('/api/v1/story/s1/chapter/c1').flush({
      success: true,
      message: 'ok',
      data: {
        ...chapterSummary,
        characters: {},
        story: {
          flags: {},
          variables: [],
          lines: [
            { line_id: 0, prose: { text: { words: ['Someone', 'knocks.'] }, text_color: null } },
            { line_id: 1, end: true },
          ],
        },
      },
    });
    await waitForPage();
  }

  it('should show the stories from the backend with their author names', async () => {
    await harness.navigateByUrl('/');
    await waitForPage();
    await answerStoryList();

    expect(page().querySelector('.story-title')?.textContent).toContain('The Lion at the Door');
    expect(page().querySelector('.story-author')?.textContent).toContain('Lara');
  });

  it('should let a user pick a story and read it to the end', async () => {
    // 1. open the home page
    await harness.navigateByUrl('/');
    await waitForPage();
    await answerStoryList();

    // 2. click the story card to open the preview
    (page().querySelector('.story-card') as HTMLButtonElement).click();
    await waitForPage();
    expect(page().querySelector('#preview-title')?.textContent).toContain('The Lion at the Door');

    // 3. click read story, which should take us to the reader
    await clickLink('Read Story');
    expect(TestBed.inject(Router).url).toBe('/read/s1');

    // 4. the reader asks for the chapter
    await answerChapter();
    expect(page().textContent).toContain('Chapter 1: The Lion at the Door');

    // 5. click through the chapter
    await clickPage();
    expect(page().textContent).toContain('Someone knocks.');

    await clickPage();
    expect(page().textContent).toContain('The End.');

    // 6. go back to the stories, which loads the list again
    await clickLink('Back to stories');
    expect(TestBed.inject(Router).url).toBe('/');
    await answerStoryList();
    expect(page().querySelector('.story-title')?.textContent).toContain('The Lion at the Door');
  });

  it('should open the reader straight away if someone goes to a story link', async () => {
    // like pasting the link into the browser instead of clicking through the home page
    await harness.navigateByUrl('/read/s1');
    await waitForPage();
    await answerChapter();

    expect(page().textContent).toContain('Chapter 1: The Lion at the Door');
    // we never answered a story list request, and verify() in afterEach checks none was sent
  });

  it('should show a sorry message if the chapter could not be loaded', async () => {
    await harness.navigateByUrl('/read/s1');
    await waitForPage();

    // the backend says the chapter doesn't exist
    httpTesting.expectOne('/api/v1/story/s1/chapter').flush('Not found', {
      status: 404,
      statusText: 'Not Found',
    });
    await waitForPage();

    expect(page().textContent).toContain('Sorry, this chapter could not be retrieved.');
  });

  it('should send /write with no story to the home page, since Write Story has to make one first', async () => {
    await harness.navigateByUrl('/write');
    await waitForPage();

    expect(TestBed.inject(Router).url).toBe('/');
    await answerStoryList();
  });

  it('should open the editor with the script of the story in the url', async () => {
    // like refreshing the writer page while editing story s1
    await clearAll();
    await saveDraft({
      story_id: 's1',
      script: 'Someone knocks.',
      metadata: { title: '', genres: [], description: '' },
      characters: [],
      updated_at: 0,
    });

    await harness.navigateByUrl('/write/s1');
    await waitForPage();

    // the writer asks if the story is already published
    httpTesting
      .expectOne('/api/v1/story/s1')
      .flush({ success: true, message: 'ok', data: { status: 'draft' } });

    expect(TestBed.inject(WriterStateService).storyId()).toBe('s1');
    expect(page().querySelector('.cm-content')?.textContent).toContain('Someone knocks.');
  });

  it('should show a sorry message if the stories could not be loaded', async () => {
    await harness.navigateByUrl('/');
    await waitForPage();

    // the backend is broken and sends back an error
    httpTesting.expectOne('/api/v1/story?status=published').flush('Server error', {
      status: 500,
      statusText: 'Internal Server Error',
    });
    await waitForPage();

    expect(page().textContent).toContain("Sorry, stories couldn't be loaded right now.");
    expect(page().querySelectorAll('.story-card').length).toBe(0);
  });
});
