import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Reader } from './pages/reader/reader';
import Parser from '../scripting_language/parser.ts';
import { speakersOf, toJSON } from '../scripting_language/to_json.ts';
import { simpleStory, tresspassing } from '../scripting_language/examples/stories.ts';
import { APIResponse, ChapterResponse, ChapterSummaryResponse } from '../models/api';
import { StoryInfo, StoryJSON } from '../models/story';

//runs a script through the whole pipeline (lexer -> parser -> toJSON)
//new Parser each time since it remembers the last speaker.
//everyone who speaks counts as a character, these tests are about reading not the characters
function scriptToJson(source: string, info: StoryInfo): StoryJSON {
  const ast = new Parser().produceAST(source);
  return toJSON(ast, info, speakersOf(ast));
}

const simpleStoryInfo: StoryInfo = {
  title: 'Simple Story',
  author: 'loganlgr',
  story_id: 'story-3',
};

const tresspassingInfo: StoryInfo = {
  title: 'Tresspassing',
  author: 'lauren',
  story_id: 'story-2',
};

//the one chapter in the list the backend sends back for the story
function chapterSummary(chapterTitle: string, info: StoryInfo): ChapterSummaryResponse {
  return {
    title: info.title,
    author: info.author,
    story_id: info.story_id,
    chapter_id: 'chapter-1',
    chapter_name: chapterTitle,
  };
}

//turns a script into the chapter response the backend would send back
function chapterResponse(
  script: string,
  chapterTitle: string,
  info: StoryInfo,
): APIResponse<ChapterResponse> {
  const json = scriptToJson(script, info);
  return {
    success: true,
    message: 'ok',
    data: {
      ...chapterSummary(chapterTitle, info),
      characters: json.characters,
      story: json.story,
    },
  };
}

describe('script -> reader (integration)', () => {
  let fixture: ComponentFixture<Reader>;
  let compiled: HTMLElement;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Reader],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(), //catches requests so the test can answer them instead of the backend
        provideRouter([]),
        //the reader reads the story id from the url, so pretend we're on /read/story-1
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ storyId: 'story-1' }), data: {} } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Reader);
    compiled = fixture.nativeElement as HTMLElement;
    http = TestBed.inject(HttpTestingController);

    TestBed.tick(); //renders the page, which starts loading the chapter
    await new Promise((resolve) => setTimeout(resolve)); //lets the chapter request get sent before a test looks for it
  });

  //fails the test if the page made a request that no test answered
  afterEach(() => http.verify());

  //removes extra spaces and newlines the template adds around text
  function clean(text: string | null | undefined) {
    return text?.replace(/\s+/g, ' ').trim() ?? '';
  }

  //what the current page shows, written as one line:
  //title or end page -> the title, prose -> the text, dialogue -> "Speaker: text"
  function pageText() {
    const title = compiled.querySelector('.chapter-title');
    if (title) {
      return clean(title.textContent);
    }
    const speaker = clean(compiled.querySelector('.speaker-name')?.textContent);
    const text = clean(compiled.querySelector('.dialogue-box')?.textContent);
    return speaker ? `${speaker}: ${text}` : text;
  }

  //the options on the current choice page, e.g. "1. Accept it"
  function options() {
    return Array.from(compiled.querySelectorAll('.choice-option')).map((option) =>
      clean(option.textContent),
    );
  }

  //stops reading after this many pages so a story that loops fails clearly instead of timing out
  const maxPages = 100;

  //clicks through the story and returns every page it showed,
  //stops when it reaches a page that can't be clicked past (a choice or the end)
  async function readUntilStopped() {
    const pages: string[] = [];
    let page = compiled.querySelector<HTMLButtonElement>('button.reader-page');
    while (page) {
      if (pages.length >= maxPages) {
        throw new Error(
          `still reading after ${maxPages} pages, the story may be looping. last pages: ${pages.slice(-3).join(' | ')}`,
        );
      }
      pages.push(pageText());
      page.click();
      await fixture.whenStable();
      page = compiled.querySelector<HTMLButtonElement>('button.reader-page');
    }
    return pages;
  }

  //clicks the option with exactly this text (without its number)
  async function choose(optionText: string) {
    const buttons = Array.from(compiled.querySelectorAll<HTMLButtonElement>('.choice-option'));
    const option = buttons.find(
      (button) => clean(button.textContent).replace(/^\d+\.\s*/, '') === optionText,
    );
    if (!option) {
      throw new Error(`no option "${optionText}", the options are: ${options().join(', ')}`);
    }
    option.click();
    await fixture.whenStable();
  }

  //answers the reader's chapter request with the script turned into JSON
  async function load(script: string, chapterTitle: string, info: StoryInfo) {
    http.expectOne('/api/v1/story/story-1/chapter').flush({
      success: true,
      message: 'ok',
      data: [chapterSummary(chapterTitle, info)],
    });
    //lets the reader send its second request. not whenStable, that waits for the open request and never finishes
    await new Promise((resolve) => setTimeout(resolve));
    http
      .expectOne('/api/v1/story/story-1/chapter/chapter-1')
      .flush(chapterResponse(script, chapterTitle, info));
    await fixture.whenStable();
  }

  //reads up to each choice and picks the given options in order,
  //then returns the pages shown after the last pick
  async function playPath(choices: string[]) {
    for (const choice of choices) {
      await readUntilStopped();
      await choose(choice);
    }
    return readUntilStopped();
  }

  // ---------- Full walkthroughs: every page up to and including each choice ----------

  it('plays simple story through both choices to an ending', async () => {
    await load(simpleStory, 'Chapter 1: The Presentation', simpleStoryInfo);

    expect(await readUntilStopped()).toEqual([
      'Chapter 1: The Presentation',
      'Team Beluga arrives at the classroom on time for their meeting with Lauren.',
      'Arthur: Good morning Lauren, welcome to Interactive fiction!',
      'Paul: We worked very hard on this, Adejare and I got zero sleep!',
      'Adejare looks at you with sleepless eyes.',
      'Krupal: Wake up dude..',
    ]);

    //the choice page repeats the line before it above the options
    expect(pageText()).toBe('Krupal: Wake up dude..');
    expect(options()).toEqual([
      '1. Ignore the group',
      '2. Say goodmorning',
      '3. Immediately give the group an A',
    ]);
    await choose('Say goodmorning');

    expect(await readUntilStopped()).toEqual([
      'Lara: Thank goodness this isn’t a carpooling app am I right?',
      'Carsten: We literally had that same idea Lara… We aren’t any better.',
    ]);

    expect(pageText()).toBe('Carsten: We literally had that same idea Lara… We aren’t any better.');
    expect(options()).toEqual(['1. Give team Beluga an F', '2. Give team Beluga an A']);
    await choose('Give team Beluga an F');

    expect(await readUntilStopped()).toEqual([
      'Lara: Hey! You can’t do that! I have to fight you now.',
      'You get into a physical altercation with Lara..',
      'You win without a scratch.',
    ]);
    expect(pageText()).toBe('The End.');
  });

  it('plays tresspassing through the conversation and a choice to an ending', async () => {
    await load(tresspassing, 'Chapter 1: Tresspassing', tresspassingInfo);

    expect(await readUntilStopped()).toEqual([
      'Chapter 1: Tresspassing',
      'Grandpa: You got written permission to fish here?',
      'Fisherman: Huh?',
      'Grandpa: Written permission from Trey Taylor.',
      'Fisherman: Trey Taylor?',
      'Grandpa: Crew Tractor.',
      'Fisherman: Oh, Crew Tractor.',
      'Grandpa: He, who, uh, who told you you could fish here?',
      'Fisherman: Man, I thought it was state property.',
      'Grandpa: State?',
      'Fisherman: Yeah.',
      'Grandpa: This?',
      'Fisherman: Yeah.',
      "Grandpa: State? Hit the road, dude. This ain't no state property. This is priiiivvaate prooopeeerrtyyy.",
    ]);

    expect(pageText()).toBe(
      "Grandpa: State? Hit the road, dude. This ain't no state property. This is priiiivvaate prooopeeerrtyyy.",
    );
    expect(options()).toEqual(['1. Accept it', '2. Ask to finish your last cast']);
    await choose('Ask to finish your last cast');

    expect(await readUntilStopped()).toEqual([
      'Fisherman: Can I at least finish this last cast?',
      'Grandpa: One cast.',
      'You cast and haul a giant catfish onto the grass.',
      "Grandpa: Well I'll be. Come back Saturday, and bring two rods.",
    ]);
    expect(pageText()).toBe('The End.');
  });

  // ---------- Every other path: the options the walkthroughs don't pick ----------
  // each row: the options picked in order, then the pages shown after the last pick before "The End."

  it.each<[string[], string[]]>([
    [
      ['Ignore the group'],
      ['The group looks worried that you are unresponsive and calls medical.'],
    ],
    //"The correct option" only matches "# the correct option" because flags ignore case
    [
      ['Immediately give the group an A'],
      ['Everyone celebrates.', 'Colin wakes up. It was all a dream'],
    ],
    //a second choice that jumps to the same line as the one above
    [
      ['Say goodmorning', 'Give team Beluga an A'],
      ['Everyone celebrates.', 'Colin wakes up. It was all a dream'],
    ],
  ])('simple story: picking %j reaches the right ending', async (choices, pages) => {
    await load(simpleStory, 'Chapter 1: The Presentation', simpleStoryInfo);

    expect(await playPath(choices)).toEqual(pages);
    expect(pageText()).toBe('The End.');
  });

  it.each<[string[], string[]]>([[['Accept it'], ['Fisherman: Oh, okay.']]])(
    'tresspassing: picking %j reaches the right ending',
    async (choices, pages) => {
      await load(tresspassing, 'Chapter 1: Tresspassing', tresspassingInfo);

      expect(await playPath(choices)).toEqual(pages);
      expect(pageText()).toBe('The End.');
    },
  );
});
