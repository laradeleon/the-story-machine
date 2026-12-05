import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, resource } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ReadingProgressService } from '../../services/stories/reading-progress.service';
import { Reader } from './reader';
import { StoryService } from '../../services/stories/story.service';
import { Chapter } from '../../../models/chapter';
import { ChapterNotFoundError } from '../../../models/errors';

// fake chapter used by most of the tests
// line 2 is a choice: "Open the door" goes to line 3, "Hide under the table" goes to line 6
// line 4 is a goto that skips line 5 and goes to line 8
const mockChapter: Chapter = {
  title: 'Chapter 1: The Lion at the Door',
  lines: [
    { line_id: 0, prose: { text: { words: ['The', 'fire', 'burned', 'low.'] }, text_color: null } },
    {
      line_id: 1,
      dialogue: {
        name: 'Dave',
        portrait: 'default',
        text: { words: ['Who', 'is', 'there?'] },
        text_color: null,
      },
    },
    {
      line_id: 2,
      choice: [
        { goto_line: 3, option_body: 'Open the door', condition: null },
        { goto_line: 6, option_body: 'Hide under the table', condition: null },
      ],
    },
    { line_id: 3, prose: { text: { words: ['A', 'lion', 'walks', 'in.'] }, text_color: null } },
    { line_id: 4, goto_line: 8 },
    { line_id: 5, prose: { text: { words: ['Skipped', 'line.'] }, text_color: null } },
    { line_id: 6, prose: { text: { words: ['You', 'hide.'] }, text_color: null } },
    { line_id: 7, end: true },
    {
      line_id: 8,
      dialogue: {
        name: 'Lion',
        portrait: 'default',
        text: { words: ['Hello.'] },
        text_color: null,
      },
    },
    { line_id: 9, end: true },
  ],
};

describe('Reader', () => {
  let component: Reader;
  let fixture: ComponentFixture<Reader>;
  let compiled: HTMLElement;

  // makes the reader with a fake story service so no real http request happens
  // loadChapter is what the fake service does when the reader asks for the chapter
  async function createReader(loadChapter: () => Promise<Chapter>) {
    await TestBed.configureTestingModule({
      imports: [Reader],
      providers: [
        provideRouter([]), // needed for the back to stories link on the end page
        {
          provide: StoryService,
          useValue: { getChapter: () => resource({ loader: loadChapter }) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(Reader);
    component = fixture.componentInstance;
    compiled = fixture.nativeElement as HTMLElement;
  }

  // clicks the page to go to the next line
  async function clickPage() {
    const page = compiled.querySelector('button.reader-page') as HTMLButtonElement;
    page.click();
    await fixture.whenStable();
  }

  // clicks the choice button that has this text on it
  async function pickChoice(optionText: string) {
    const buttons = Array.from(compiled.querySelectorAll('.choice-option'));
    const button = buttons.find((b) => b.textContent?.includes(optionText)) as HTMLButtonElement;
    button.click();
    await fixture.whenStable();
  }

  describe('loading', () => {
    it('should show a loading message while the chapter loads', async () => {
      // this promise never finishes so the chapter stays loading
      await createReader(() => new Promise(() => undefined));
      fixture.detectChanges();
      expect(compiled.textContent).toContain('Loading in chapter');
    });

    it('should show an error message if the chapter fails to load', async () => {
      await createReader(() => Promise.reject(new Error('could not load')));
      await fixture.whenStable();
      expect(compiled.textContent).toContain('Sorry, this chapter could not be retrieved.');
    });

    // testing Chapter error
    it('should say the story has no chapters if the chapter is missing', async () => {
      await createReader(() => Promise.reject(new ChapterNotFoundError('s1', 0)));
      await fixture.whenStable();
      expect(compiled.textContent).toContain("This story doesn't have any chapters yet.");
      expect(compiled.textContent).not.toContain('Sorry, this chapter could not be retrieved.');
    });
  });

  describe('reading the chapter', () => {
    beforeEach(async () => {
      await createReader(async () => mockChapter);
      await fixture.whenStable();
    });

    it('should create', () => {
      expect(component).toBeTruthy();
    });

    it('should start on the chapter title', () => {
      expect(compiled.querySelector('.chapter-title')?.textContent).toContain(
        'Chapter 1: The Lion at the Door',
      );
    });

    it('should show the first line after clicking the title page', async () => {
      await clickPage();
      expect(compiled.querySelector('.dialogue-box')?.textContent).toContain(
        'The fire burned low.',
      );
    });

    it('should not show a speaker name for prose', async () => {
      await clickPage();
      expect(compiled.querySelector('.speaker-name')).toBeNull();
    });

    it('should show the speaker name for dialogue', async () => {
      await clickPage(); // line 0
      await clickPage(); // line 1
      expect(compiled.querySelector('.speaker-name')?.textContent).toContain('Dave');
      expect(compiled.querySelector('.dialogue-box')?.textContent).toContain('Who is there?');
    });
  });

  describe('choices', () => {
    beforeEach(async () => {
      await createReader(async () => mockChapter);
      await fixture.whenStable();
      // go from the title page to the choice on line 2
      await clickPage();
      await clickPage();
      await clickPage();
    });

    it('should show all the options with numbers', () => {
      const options = Array.from(compiled.querySelectorAll('.choice-option')).map((option) =>
        option.textContent?.replace(/\s+/g, ' ').trim(),
      );
      expect(options).toEqual(['1. Open the door', '2. Hide under the table']);
    });

    it('should show the line before the choice above the options', () => {
      expect(compiled.querySelector('.speaker-name')?.textContent).toContain('Dave');
      expect(compiled.querySelector('.dialogue-box')?.textContent).toContain('Who is there?');
    });

    it('should not let the user skip the choice by clicking the page', () => {
      // on the choice page the page itself isnt a button so there's nothing to click
      expect(compiled.querySelector('button.reader-page')).toBeNull();
    });

    it('should go to the line the option points to', async () => {
      await pickChoice('Hide under the table');
      expect(compiled.querySelector('.dialogue-box')?.textContent).toContain('You hide.');
    });

    it('should go down a different path for the other option', async () => {
      await pickChoice('Open the door');
      expect(compiled.querySelector('.dialogue-box')?.textContent).toContain('A lion walks in.');
    });
  });

  describe('goto lines', () => {
    it('should skip over a goto line and show the line it points to', async () => {
      await createReader(async () => mockChapter);
      await fixture.whenStable();
      await clickPage();
      await clickPage();
      await clickPage();
      await pickChoice('Open the door'); // line 3
      await clickPage(); // line 4 is a goto to line 8

      expect(compiled.querySelector('.speaker-name')?.textContent).toContain('Lion');
      expect(compiled.textContent).not.toContain('Skipped line.');
    });

    it('should keep jumping when a goto points to another goto', async () => {
      await createReader(async () => ({
        title: 'Two gotos',
        lines: [
          { line_id: 0, goto_line: 1 },
          { line_id: 1, goto_line: 2 },
          { line_id: 2, prose: { text: { words: ['Made', 'it.'] }, text_color: null } },
        ],
      }));
      await fixture.whenStable();
      await clickPage();
      expect(compiled.querySelector('.dialogue-box')?.textContent).toContain('Made it.');
    });

    it('should not get stuck when two gotos point at each other', async () => {
      await createReader(async () => ({
        title: 'Goto loop',
        lines: [
          { line_id: 0, goto_line: 1 },
          { line_id: 1, goto_line: 0 },
        ],
      }));
      await fixture.whenStable();
      await clickPage(); // this would never finish if the reader got stuck in the loop
      expect(compiled.textContent).toContain('The End.');
    });
  });

  describe('end of the chapter', () => {
    it('should show the end page and a link back to the stories', async () => {
      await createReader(async () => mockChapter);
      await fixture.whenStable();
      await clickPage();
      await clickPage();
      await clickPage();
      await pickChoice('Hide under the table'); // line 6
      await clickPage(); // line 7 is the end

      expect(compiled.textContent).toContain('The End.');
      const backLink = compiled.querySelector('a');
      expect(backLink?.textContent).toContain('Back to stories');
      expect(backLink?.getAttribute('href')).toBe('/');
    });

    it('should show the end page after the last line even without an end line', async () => {
      await createReader(async () => ({
        title: 'No end line',
        lines: [{ line_id: 0, prose: { text: { words: ['Last', 'line.'] }, text_color: null } }],
      }));
      await fixture.whenStable();
      await clickPage(); // line 0
      await clickPage(); // past the last line
      expect(compiled.textContent).toContain('The End.');
    });

    it('should show a next chapter button instead of the end if there is another chapter', async () => {
      await createReader(async () => ({
        title: 'Chapter 1',
        lines: [{ line_id: 0, end: true }],
        hasNextChapter: true,
      }));
      await fixture.whenStable();
      await clickPage(); // line 0 is the end

      expect(compiled.textContent).toContain('End of chapter.');
      expect(compiled.textContent).not.toContain('The End.');
      const nextButton = Array.from(compiled.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Next Chapter'),
      );
      expect(nextButton).toBeTruthy();
    });

    it('should show the end page if the chapter has no lines', async () => {
      await createReader(async () => ({ title: 'Empty chapter', lines: [] }));
      await fixture.whenStable();
      await clickPage();
      expect(compiled.textContent).toContain('The End.');
    });
  });

  describe('portraits', () => {
    // Dave's only picture is "calm", so his "default" lines show it. the Lion has none
    const withPortraits: Chapter = {
      ...mockChapter,
      characters: [
        {
          id: 'dave',
          name: 'Dave',
          description: '',
          emotions: [
            {
              id: 'e1',
              emotion: 'calm',
              image_url: 'https://example.com/calm.webp',
              portrait_x: 0,
              portrait_y: 0,
              zoom: 100,
            },
          ],
        },
        { id: 'lion', name: 'Lion', description: '', emotions: [] },
      ],
    };

    function portrait() {
      return compiled.querySelector<HTMLImageElement>('img.portrait');
    }

    it('should show the speaker portrait with their dialogue', async () => {
      await createReader(async () => withPortraits);
      await fixture.whenStable();
      await clickPage(); // line 0
      await clickPage(); // line 1, Dave
      expect(portrait()?.getAttribute('src')).toBe('https://example.com/calm.webp');
      expect(portrait()?.alt).toBe('Dave');
    });

    it('should not show a portrait for prose', async () => {
      await createReader(async () => withPortraits);
      await fixture.whenStable();
      await clickPage(); // line 0
      expect(portrait()).toBeNull();
    });

    it('should show the portrait of the line before a choice', async () => {
      await createReader(async () => withPortraits);
      await fixture.whenStable();
      await clickPage();
      await clickPage();
      await clickPage(); // the choice on line 2
      expect(portrait()?.getAttribute('src')).toBe('https://example.com/calm.webp');
    });

    it('should keep earlier speakers on screen, greyed out, while someone else talks', async () => {
      await createReader(async () => withPortraits);
      await fixture.whenStable();
      await clickPage();
      await clickPage();
      await clickPage();
      await pickChoice('Open the door'); // line 3
      await clickPage(); // goto to line 8, the Lion, who has no picture
      expect(compiled.querySelector('.speaker-name')?.textContent).toContain('Lion');
      // only Dave has a picture, and he isn't the one talking
      expect(compiled.querySelectorAll('img.portrait').length).toBe(1);
      expect(portrait()?.alt).toBe('Dave');
      expect(portrait()?.classList).toContain('greyed');
    });

    it('should not grey out anyone during prose', async () => {
      await createReader(async () => withPortraits);
      await fixture.whenStable();
      await clickPage();
      await clickPage();
      await clickPage();
      await pickChoice('Open the door'); // line 3 is prose, Dave is still on screen
      expect(portrait()?.alt).toBe('Dave');
      expect(portrait()?.classList).not.toContain('greyed');
    });

    it('should not show a portrait when the chapter has no characters', async () => {
      await createReader(async () => mockChapter);
      await fixture.whenStable();
      await clickPage();
      await clickPage(); // Dave
      expect(portrait()).toBeNull();
    });

    describe('emotions along the path read', () => {
      const calmUrl = 'https://example.com/calm.webp';
      const angryUrl = 'https://example.com/angry.webp';

      // Dave's first picture is "calm", so it's his default
      const moody = {
        id: 'dave',
        name: 'Dave',
        description: '',
        emotions: [
          {
            id: 'e1',
            emotion: 'calm',
            image_url: calmUrl,
            portrait_x: 0,
            portrait_y: 0,
            zoom: 100,
          },
          {
            id: 'e2',
            emotion: 'angry',
            image_url: angryUrl,
            portrait_x: 0,
            portrait_y: 0,
            zoom: 100,
          },
        ],
      };

      function say(
        lineId: number,
        portrait: string | null,
        text: string,
      ): Chapter['lines'][number] {
        return {
          line_id: lineId,
          dialogue: { name: 'Dave', portrait, text: { words: text.split(' ') }, text_color: null },
        };
      }

      const branches: Chapter = {
        title: 'Branches',
        characters: [moody],
        lines: [
          {
            line_id: 0,
            choice: [
              { goto_line: 1, option_body: 'Shout', condition: null },
              { goto_line: 4, option_body: 'Wave', condition: null },
            ],
          },
          say(1, 'angry', 'Go away.'),
          say(2, null, 'I mean it.'),
          { line_id: 3, end: true },
          say(4, null, 'Hi.'),
          { line_id: 5, end: true },
        ],
      };

      it('should keep showing an emotion until a line names a new one', async () => {
        await createReader(async () => branches);
        await fixture.whenStable();
        await clickPage(); // the choice
        await pickChoice('Shout'); // line 1, angry
        expect(portrait()?.getAttribute('src')).toBe(angryUrl);
        await clickPage(); // line 2 names no emotion
        expect(portrait()?.getAttribute('src')).toBe(angryUrl);
      });

      it("should not show an emotion from a branch the reader didn't take", async () => {
        await createReader(async () => branches);
        await fixture.whenStable();
        await clickPage(); // the choice
        await pickChoice('Wave'); // line 4, after the angry branch in the script
        expect(portrait()?.getAttribute('src')).toBe(calmUrl);
      });
    });
  });

  describe('enter, exit and background lines', () => {
    const dave = withPicture('Dave', 'https://example.com/dave.webp');
    const cindy = withPicture('Cindy', 'https://example.com/cindy.webp');

    // a character whose only emotion has a picture
    function withPicture(name: string, url: string) {
      return {
        id: name,
        name,
        description: '',
        emotions: [
          {
            id: `${name}-e`,
            emotion: 'default',
            image_url: url,
            portrait_x: 0,
            portrait_y: 0,
            zoom: 100,
          },
        ],
      };
    }

    function prose(lineId: number, text: string): Chapter['lines'][number] {
      return { line_id: lineId, prose: { text: { words: text.split(' ') }, text_color: null } };
    }

    function portraitNames() {
      return Array.from(compiled.querySelectorAll<HTMLImageElement>('img.portrait')).map(
        (img) => img.alt,
      );
    }

    const scene: Chapter = {
      title: 'Scene',
      characters: [dave, cindy],
      lines: [
        { line_id: 0, background: 'cabin.jpg' },
        { line_id: 1, enter: 'Dave' },
        { line_id: 2, enter: 'Cindy' },
        prose(3, 'They sit down.'),
        { line_id: 4, exit: 'Dave' },
        prose(5, 'Cindy is alone.'),
        { line_id: 6, end: true },
      ],
    };

    it('should step over them to the next line that is shown, not end the story', async () => {
      await createReader(async () => scene);
      await fixture.whenStable();
      await clickPage(); // background, enter, enter, then the prose on line 3
      expect(compiled.querySelector('.dialogue-box')?.textContent).toContain('They sit down.');
    });

    it('should bring characters on with enter and take them off with exit', async () => {
      await createReader(async () => scene);
      await fixture.whenStable();
      await clickPage(); // line 3
      expect(portraitNames()).toEqual(['Dave', 'Cindy']);
      await clickPage(); // Dave exits, line 5
      expect(compiled.querySelector('.dialogue-box')?.textContent).toContain('Cindy is alone.');
      expect(portraitNames()).toEqual(['Cindy']);
    });

    it('should show the line before an enter above a choice', async () => {
      await createReader(async () => ({
        title: 'Choice after enter',
        characters: [dave],
        lines: [
          prose(0, 'Someone knocks.'),
          { line_id: 1, enter: 'Dave' },
          { line_id: 2, choice: [{ goto_line: 3, option_body: 'Let him in', condition: null }] },
          { line_id: 3, end: true },
        ],
      }));
      await fixture.whenStable();
      await clickPage(); // line 0
      await clickPage(); // Dave enters, then the choice
      expect(compiled.querySelector('.dialogue-box')?.textContent).toContain('Someone knocks.');
      expect(portraitNames()).toEqual(['Dave']);
    });

    it('should put back who was on screen when reopening a saved place, not replay the lines', async () => {
      localStorage.clear();
      TestBed.configureTestingModule({
        providers: [
          provideRouter([{ path: 'read/:storyId', component: Reader }]),
          {
            provide: StoryService,
            useValue: { getChapter: () => resource({ loader: async () => scene }) },
          },
        ],
      });
      // the reader left off on line 5 with Dave and Cindy on screen, e.g. a choice jumped past
      // Dave's exit on line 4. replaying the lines would wrongly take him off
      TestBed.inject(ReadingProgressService).save('s1', {
        chapterIndex: 0,
        lineId: 5,
        onScreen: [
          { name: 'Dave', portrait: 'default' },
          { name: 'Cindy', portrait: 'default' },
        ],
        speaker: 'Cindy',
      });
      const harness = await RouterTestingHarness.create('/read/s1');
      await harness.fixture.whenStable();
      compiled = harness.routeNativeElement as HTMLElement;

      expect(compiled.querySelector('.dialogue-box')?.textContent).toContain('Cindy is alone.');
      expect(portraitNames()).toEqual(['Dave', 'Cindy']);
      // Cindy was the one talking, so Dave is greyed out
      const greyed = Array.from(compiled.querySelectorAll('img.portrait.greyed')).map(
        (img) => (img as HTMLImageElement).alt,
      );
      expect(greyed).toEqual(['Dave']);
      localStorage.clear();
    });

    describe('backgrounds', () => {
      const cabinUrl = 'https://example.com/cabin.webp';
      const forestUrl = 'https://example.com/forest.webp';

      // a background named name with a picture at url, moved and zoomed
      function withBackground(name: string, url: string | null) {
        return {
          id: name,
          background: name,
          image_url: url,
          portrait_x: 10,
          portrait_y: -5,
          zoom: 150,
        };
      }

      // the scene above, with the backgrounds its lines can name and a second background line
      const withBackgrounds: Chapter = {
        ...scene,
        backgrounds: [withBackground('cabin.jpg', cabinUrl), withBackground('Forest', forestUrl)],
        lines: [
          ...scene.lines.slice(0, 4),
          { line_id: 4, background: 'forest' },
          ...scene.lines.slice(5),
        ],
      };

      function backgroundPicture() {
        return compiled.querySelector<HTMLImageElement>('.scene-background img');
      }

      it('should show no background on the title page', async () => {
        await createReader(async () => withBackgrounds);
        await fixture.whenStable();
        expect(backgroundPicture()).toBeNull();
      });

      it('should show the picture a background line names, placed like in the editor', async () => {
        await createReader(async () => withBackgrounds);
        await fixture.whenStable();
        await clickPage(); // the background line, then line 3

        const picture = backgroundPicture()!;
        expect(picture.getAttribute('src')).toBe(cabinUrl);
        expect(picture.style.left).toBe('calc(60%)');
        expect(picture.style.top).toBe('calc(45%)');
        expect(picture.style.transform).toContain('scale(1.5)');
      });

      it('should change to the next background line, matching its name ignoring case', async () => {
        await createReader(async () => withBackgrounds);
        await fixture.whenStable();
        await clickPage(); // line 3
        await clickPage(); // the forest line, then line 5

        expect(backgroundPicture()!.getAttribute('src')).toBe(forestUrl);
      });

      it('should show no background for a name the story has no picture for', async () => {
        await createReader(async () => ({
          ...withBackgrounds,
          backgrounds: [withBackground('cabin.jpg', null)],
        }));
        await fixture.whenStable();
        await clickPage();

        expect(backgroundPicture()).toBeNull();
        expect(compiled.querySelector('.dialogue-box')?.textContent).toContain('They sit down.');
      });

      it('should put back the background when reopening a saved place', async () => {
        localStorage.clear();
        TestBed.configureTestingModule({
          providers: [
            provideRouter([{ path: 'read/:storyId', component: Reader }]),
            {
              provide: StoryService,
              useValue: { getChapter: () => resource({ loader: async () => withBackgrounds }) },
            },
          ],
        });
        const progress = TestBed.inject(ReadingProgressService);
        progress.save('s1', { chapterIndex: 0, lineId: 3, background: 'Forest' });
        const harness = await RouterTestingHarness.create('/read/s1');
        await harness.fixture.whenStable();
        compiled = harness.routeNativeElement as HTMLElement;

        expect(backgroundPicture()!.getAttribute('src')).toBe(forestUrl);
        expect(progress.get('s1')?.background).toBe('Forest');
        localStorage.clear();
      });
    });

    it('should move on from a saved place that is now an exit line, not end the story', async () => {
      localStorage.clear();
      TestBed.configureTestingModule({
        providers: [
          provideRouter([{ path: 'read/:storyId', component: Reader }]),
          {
            provide: StoryService,
            useValue: { getChapter: () => resource({ loader: async () => scene }) },
          },
        ],
      });
      // e.g. the reader left on line 4 when it was prose, then the author put "exit Dave" there
      const progress = TestBed.inject(ReadingProgressService);
      progress.save('s1', {
        chapterIndex: 0,
        lineId: 4,
        onScreen: [
          { name: 'Dave', portrait: 'default' },
          { name: 'Cindy', portrait: 'default' },
        ],
        speaker: null,
      });
      const harness = await RouterTestingHarness.create('/read/s1');
      await harness.fixture.whenStable();
      compiled = harness.routeNativeElement as HTMLElement;

      expect(compiled.textContent).not.toContain('The End.');
      expect(compiled.querySelector('.dialogue-box')?.textContent).toContain('Cindy is alone.');
      expect(portraitNames()).toEqual(['Cindy']); // the exit was played
      expect(progress.get('s1')?.lineId).toBe(5); // and the progress kept, not cleared
      localStorage.clear();
    });

    it('should move on from a saved place that is now an enter line, in a save without characters', async () => {
      localStorage.clear();
      TestBed.configureTestingModule({
        providers: [
          provideRouter([{ path: 'read/:storyId', component: Reader }]),
          {
            provide: StoryService,
            useValue: { getChapter: () => resource({ loader: async () => scene }) },
          },
        ],
      });
      // progress saved before portraits has no onScreen
      const progress = TestBed.inject(ReadingProgressService);
      progress.save('s1', { chapterIndex: 0, lineId: 2 });
      const harness = await RouterTestingHarness.create('/read/s1');
      await harness.fixture.whenStable();
      compiled = harness.routeNativeElement as HTMLElement;

      expect(compiled.querySelector('.dialogue-box')?.textContent).toContain('They sit down.');
      expect(portraitNames()).toEqual(['Cindy']);
      expect(progress.get('s1')?.lineId).toBe(3);
      localStorage.clear();
    });

    it('should put back the emotion of a character who comes on again after reopening', async () => {
      localStorage.clear();
      const moodyDave = {
        ...dave,
        emotions: [
          ...dave.emotions,
          {
            id: 'Dave-angry',
            emotion: 'angry',
            image_url: 'https://example.com/dave-angry.webp',
            portrait_x: 0,
            portrait_y: 0,
            zoom: 100,
          },
        ],
      };
      const reenter: Chapter = {
        title: 'Re-enter',
        characters: [moodyDave],
        lines: [
          prose(0, 'Dave is outside.'),
          { line_id: 1, enter: 'Dave' },
          prose(2, 'He is back.'),
        ],
      };
      TestBed.configureTestingModule({
        providers: [
          provideRouter([{ path: 'read/:storyId', component: Reader }]),
          {
            provide: StoryService,
            useValue: { getChapter: () => resource({ loader: async () => reenter }) },
          },
        ],
      });
      // Dave was angry earlier on the reader's path, then went off
      TestBed.inject(ReadingProgressService).save('s1', {
        chapterIndex: 0,
        lineId: 0,
        onScreen: [],
        speaker: null,
        emotions: { dave: 'angry' },
      });
      const harness = await RouterTestingHarness.create('/read/s1');
      await harness.fixture.whenStable();
      compiled = harness.routeNativeElement as HTMLElement;

      compiled.querySelector<HTMLButtonElement>('button.reader-page')?.click();
      await harness.fixture.whenStable(); // Dave enters, line 2
      const img = compiled.querySelector<HTMLImageElement>('img.portrait');
      expect(img?.getAttribute('src')).toBe('https://example.com/dave-angry.webp');
      localStorage.clear();
    });
  });

  it('should not show a prompt if the choice is the first line', async () => {
    await createReader(async () => ({
      title: 'Choice first',
      lines: [
        { line_id: 0, choice: [{ goto_line: 1, option_body: 'Go left', condition: null }] },
        { line_id: 1, end: true },
      ],
    }));
    await fixture.whenStable();
    await clickPage();
    expect(compiled.querySelectorAll('.choice-option').length).toBe(1);
    expect(compiled.querySelector('.dialogue-box')).toBeNull();
  });
});

// stands in for the story list so there's somewhere for the exit button to go
@Component({ template: '' })
class StoryListStandIn {}

describe('Reader progress and exit', () => {
  let harness: RouterTestingHarness;
  let progress: ReadingProgressService;

  //the actual elements to put back after the test
  const realShowModal = HTMLDialogElement.prototype.showModal;
  const realClose = HTMLDialogElement.prototype.close;

  beforeEach(async () => {
    localStorage.clear();
    // fake versions of the popup
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.dispatchEvent(new Event('close'));
    });

    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'read/:storyId', component: Reader },
          { path: '', component: StoryListStandIn },
        ]),
        // fake story service
        {
          provide: StoryService,
          useValue: { getChapter: () => resource({ loader: async () => mockChapter }) },
        },
      ],
    });
    progress = TestBed.inject(ReadingProgressService);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => {
    HTMLDialogElement.prototype.showModal = realShowModal;
    HTMLDialogElement.prototype.close = realClose;
    localStorage.clear();
  });

  // opens story s1
  async function openStory() {
    await harness.navigateByUrl('/read/s1', Reader);
    await harness.fixture.whenStable();
  }

  // leaves the story and opens it again
  async function reopenStory() {
    await harness.navigateByUrl('/');
    await openStory();
  }

  function page() {
    return harness.routeNativeElement as HTMLElement;
  }

  async function clickPage() {
    (page().querySelector('button.reader-page') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
  }

  async function pickChoice(optionText: string) {
    const buttons = Array.from(page().querySelectorAll('.choice-option'));
    (buttons.find((b) => b.textContent?.includes(optionText)) as HTMLButtonElement).click();
    await harness.fixture.whenStable();
  }

  async function pressKey(key: string) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key }));
    await harness.fixture.whenStable();
  }

  // finds a button in the exit popup by its text, using this to find "Keep reading" button
  function popupButton(text: string) {
    return Array.from(page().querySelectorAll('dialog button')).find((b) =>
      b.textContent?.includes(text),
    ) as HTMLButtonElement;
  }

  describe('remembering progress', () => {
    // progress is saved on every page turn, not only when they leave,
    it('saves where the reader is as they read', async () => {
      await openStory();
      await clickPage(); // line 0
      await clickPage(); // line 1

      // also who's on screen and talking: Dave talks on line 1, but this chapter has no
      // pictures, so nobody takes a place on screen
      expect(progress.get('s1')).toEqual({
        chapterIndex: 0,
        lineId: 1,
        onScreen: [],
        speaker: 'Dave',
        emotions: { dave: 'default' },
      });
    });

    // main functionality is to leave partway through, come back, and land on the same page
    it('opens the story where the reader left off', async () => {
      await openStory();
      await clickPage(); // line 0
      await clickPage(); // line 1

      await reopenStory();

      expect(page().querySelector('.dialogue-box')?.textContent).toContain('Who is there?');
    });

    // after a choice the story has branched, so coming back has to keep them on the branch they picked
    // not put them back on the choice or down another path
    it('opens on the same path after a choice', async () => {
      await openStory();
      await clickPage(); // line 0
      await clickPage(); // line 1
      await clickPage(); // the choice on line 2
      await pickChoice('Hide under the table'); // line 6

      await reopenStory();
      expect(page().querySelector('.dialogue-box')?.textContent).toContain('You hide.');
    });

    // opening a story and leaving on its first page isn't really starting it so it shouldn't show up in the continue reading list
    it("doesn't count a story as started until the reader goes past the first page", async () => {
      await openStory();
      expect(progress.get('s1')).toBeNull(); // on chapter 1's title page

      await clickPage(); // line 0
      // line 0 is prose, so nobody is on screen yet
      expect(progress.get('s1')).toEqual({
        chapterIndex: 0,
        lineId: 0,
        onScreen: [],
        speaker: null,
        emotions: {},
      });
    });

    // once they've finished, there's nothing to resume, so opening it again starts from the beginning
    it('opens from the beginning after finishing the story', async () => {
      progress.save('s1', { chapterIndex: 0, lineId: 6 }); // one page before the end
      await openStory();
      await clickPage(); // line 7 is the end

      expect(page().textContent).toContain('The End.');
      expect(progress.get('s1')).toBeNull();
    });

    // the author can edit a story after someone has started it
    // if the line they were on got deleted, the reader should start the chapter again rather than show a broken page
    it('starts the chapter again if the saved line no longer exists', async () => {
      progress.save('s1', { chapterIndex: 0, lineId: 50 }); // mock chapter only has 10 lines
      await openStory();

      // back on the chapter's title page
      expect(page().querySelector('.chapter-title')?.textContent).toContain(
        'Chapter 1: The Lion at the Door',
      );
    });
  });

  describe('exiting', () => {
    it('asks before leaving when the Exit button is clicked', async () => {
      await openStory();
      page().querySelector<HTMLButtonElement>('.exit-button')?.click();
      await harness.fixture.whenStable();

      expect(page().textContent).toContain('Exit this story?');
      expect(page().textContent).toContain('Your progress is saved');
    });

    it('asks before leaving when Esc is pressed', async () => {
      await openStory();
      await pressKey('Escape');

      expect(page().textContent).toContain('Exit this story?');
    });

    it('goes back to the story list after choosing Exit', async () => {
      await openStory();
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
      await pressKey('Escape');
      popupButton('Exit').click();

      expect(navigate).toHaveBeenCalledWith(['/']);
    });

    it('stays on the same page after choosing Keep reading', async () => {
      await openStory();
      await clickPage(); // line 0
      await pressKey('Escape');
      popupButton('Keep reading').click();
      await harness.fixture.whenStable();

      expect(page().textContent).not.toContain('Exit this story?');
      expect(page().querySelector('.dialogue-box')?.textContent).toContain('The fire burned low.');
    });

    it("doesn't move the story on while the popup is open", async () => {
      await openStory();
      await pressKey('Escape');
      await pressKey(' ');

      expect(page().querySelector('.chapter-title')?.textContent).toContain(
        'Chapter 1: The Lion at the Door',
      );
    });
  });
});
