import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Component, resource, signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { ReadingProgressService } from '../../services/stories/reading-progress.service';
import { Reader } from './reader';
import { StoryService } from '../../services/stories/story.service';
import { PreviewService } from '../../services/writer/preview.service';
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

    // theres no chapter loaded so the user shouldnt be able to progress in the story
    it('should ignore space while the chapter is loading', async () => {
      await createReader(() => new Promise(() => undefined));
      fixture.detectChanges();
      const event = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
      document.dispatchEvent(event);
      fixture.detectChanges();

      expect(compiled.textContent).toContain('Loading in chapter');
      expect(event.defaultPrevented).toBe(false);
    });

    it('should show an error message if the chapter fails to load', async () => {
      await createReader(() => Promise.reject(new Error('could not load')));
      await fixture.whenStable();
      expect(compiled.textContent).toContain('Sorry, this chapter could not be retrieved.');
    });

    // broken chapters should give users a way out
    it('should link back to the stories from the error page', async () => {
      await createReader(() => Promise.reject(new Error('could not load')));
      await fixture.whenStable();
      const backLink = compiled.querySelector('a.primary-button');
      expect(backLink?.textContent).toContain('Back to stories');
      expect(backLink?.getAttribute('href')).toBe('/');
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

  // on a choice page, the line JUST BEFORE the choice is shown again above the options so they can get context
  // when that line is prose, it should show without a name and in the square prose box
  it('should show a prose line before a choice without a speaker name', async () => {
    await createReader(async () => ({
      title: 'Prose then choice',
      lines: [
        { line_id: 0, prose: { text: { words: ['Two', 'doors.'] }, text_color: null } },
        { line_id: 1, choice: [{ goto_line: 2, option_body: 'Go left', condition: null }] },
        { line_id: 2, end: true },
      ],
    }));
    await fixture.whenStable();
    await clickPage(); // line 0
    await clickPage(); // the choice on line 1

    const prompt = compiled.querySelector('.dialogue-box');
    expect(prompt?.textContent).toContain('Two doors.');
    expect(prompt?.classList.contains('prose-box')).toBe(true);
    expect(compiled.querySelector('.speaker-name')).toBeNull();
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

// in a two chapter story, the first chapter should end with a next chapter button
const firstChapter: Chapter = {
  title: 'Chapter 1: The Door',
  lines: [
    { line_id: 0, prose: { text: { words: ['First', 'chapter.'] }, text_color: null } },
    { line_id: 1, end: true },
  ],
  hasNextChapter: true,
};
const secondChapter: Chapter = {
  title: 'Chapter 2: The Lion',
  lines: [
    { line_id: 0, prose: { text: { words: ['Second', 'chapter.'] }, text_color: null } },
    { line_id: 1, end: true },
  ],
  hasNextChapter: false,
};
const FIRST_CHAPTER_INDEX = 0;
const SECOND_CHAPTER_INDEX = 1;

describe('Reader chapters', () => {
  let harness: RouterTestingHarness;
  let progress: ReadingProgressService;

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'read/:storyId', component: Reader },
          { path: '', component: StoryListStandIn },
        ]),
        // fake story service that gives back whichever chapter the reader asks for
        // and the same not found error when there's no chapter there
        {
          provide: StoryService,
          useValue: {
            getChapter: (storyId: () => string, chapterIndex: () => number) =>
              resource({
                params: () => chapterIndex(),
                loader: async ({ params }) => {
                  const chapter = [firstChapter, secondChapter][params];
                  if (!chapter) {
                    throw new ChapterNotFoundError(storyId(), params);
                  }
                  return chapter;
                },
              }),
          },
        },
      ],
    });
    progress = TestBed.inject(ReadingProgressService);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => localStorage.clear());

  async function openStory() {
    await harness.navigateByUrl('/read/s1', Reader);
    await harness.fixture.whenStable();
  }

  function page() {
    return harness.routeNativeElement as HTMLElement;
  }

  async function clickPage() {
    (page().querySelector('button.reader-page') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
  }

  async function clickNextChapter() {
    const buttons = Array.from(page().querySelectorAll('button'));
    (buttons.find((b) => b.textContent?.includes('Next Chapter')) as HTMLButtonElement).click();
    await harness.fixture.whenStable();
  }

  // reads chapter 1 to its end page
  async function finishFirstChapter() {
    await clickPage(); // line 0
    await clickPage(); // line 1 is the end
  }

  it("should open the next chapter's title page when next chapter is clicked", async () => {
    await openStory();
    await finishFirstChapter();
    await clickNextChapter();

    expect(page().querySelector('.chapter-title')?.textContent).toContain('Chapter 2: The Lion');
    await clickPage();
    expect(page().querySelector('.dialogue-box')?.textContent).toContain('Second chapter.');
  });

  // only the last chapter's end is the end of the story
  it('should keep their place at the end of a chapter that has another one after it', async () => {
    await openStory();
    await finishFirstChapter();
    // toMatchObject, since who's on screen is saved too
    expect(progress.get('s1')).toMatchObject({ chapterIndex: FIRST_CHAPTER_INDEX, lineId: 1 });
  });

  // the second chapter's title page is a an actual place they should be able to come back to, unlike the first one's
  it('should save their place on the next chapter and open there next time', async () => {
    await openStory();
    await finishFirstChapter();
    await clickNextChapter();
    expect(progress.get('s1')).toMatchObject({
      chapterIndex: SECOND_CHAPTER_INDEX,
      lineId: null,
    });

    await harness.navigateByUrl('/');
    await openStory();
    expect(page().querySelector('.chapter-title')?.textContent).toContain('Chapter 2: The Lion');
  });

  it('should forget their place after finishing the last chapter', async () => {
    progress.save('s1', { chapterIndex: SECOND_CHAPTER_INDEX, lineId: 0 });
    await openStory();
    await clickPage(); // line 1 is the end of the last chapter

    expect(page().textContent).toContain('The End.');
    expect(progress.get('s1')).toBeNull();
  });

  // if author deletes a chapter someone's progress was saved on
  it('should start from the first chapter if the saved chapter no longer exists', async () => {
    const deletedChapterIndex = 5;
    progress.save('s1', { chapterIndex: deletedChapterIndex, lineId: 2 });
    await openStory();
    await harness.fixture.whenStable(); // the missing chapter fails then the first chapter loads

    expect(page().querySelector('.chapter-title')?.textContent).toContain('Chapter 1: The Door');
    expect(page().textContent).not.toContain("doesn't have any chapters");
  });
});

describe('Reader keyboard', () => {
  let harness: RouterTestingHarness;
  let loadChapter: () => Promise<Chapter>;

  beforeEach(async () => {
    localStorage.clear();
    loadChapter = async () => mockChapter;
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'read/:storyId', component: Reader }]),
        {
          provide: StoryService,
          useValue: { getChapter: () => resource({ loader: () => loadChapter() }) },
        },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => localStorage.clear());

  async function openStory() {
    await harness.navigateByUrl('/read/s1', Reader);
    await harness.fixture.whenStable();
  }

  function page() {
    return harness.routeNativeElement as HTMLElement;
  }

  function shownText() {
    return page().querySelector('.dialogue-box')?.textContent ?? '';
  }

  // presses a key on the page or on a given element
  // gives back the event so we can test whether its default action was stopped
  async function pressKey(
    key: string,
    options: KeyboardEventInit = {},
    target: EventTarget = document,
  ) {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
      ...options,
    });
    target.dispatchEvent(event);
    await harness.fixture.whenStable();
    return event;
  }

  // gets from the title page to the choice on line 2
  async function goToChoice() {
    await pressKey(' '); // line 0
    await pressKey(' '); // line 1
    await pressKey(' '); // the choice on line 2
  }

  it('should go to the next page when space is pressed', async () => {
    await openStory();
    await pressKey(' ');
    expect(shownText()).toContain('The fire burned low.');
  });

  it('should go to the next page when enter is pressed', async () => {
    await openStory();
    await pressKey('Enter'); // line 0
    await pressKey('Enter'); // line 1
    expect(shownText()).toContain('Who is there?');
  });

  // otherwise space would also scroll the page
  it("should stop space from doing the browser's usual thing", async () => {
    await openStory();
    const event = await pressKey(' ');
    expect(event.defaultPrevented).toBe(true);
  });

  // holding the key down repeats it, which would skip through the whole story
  it('should ignore a key that is being held down', async () => {
    await openStory();
    await pressKey(' '); // line 0
    await pressKey(' ', { repeat: true });
    expect(shownText()).toContain('The fire burned low.');
  });

  // space or enter on a focused button presses it so it shouldn't also turn the page
  it('should not turn the page when space is pressed on the exit button', async () => {
    await openStory();
    const exitButton = page().querySelector('.exit-button') as HTMLButtonElement;
    await pressKey(' ', {}, exitButton);
    expect(page().querySelector('.chapter-title')?.textContent).toContain(
      'Chapter 1: The Lion at the Door',
    );
  });

  it('should pick an option with its number on a choice page', async () => {
    await openStory();
    await goToChoice();
    await pressKey('2'); // Hide under the table
    expect(shownText()).toContain('You hide.');
  });

  // the reader has to pick so these can't skip the choice
  it('should not leave a choice page with space, enter or a number with no option', async () => {
    await openStory();
    await goToChoice();
    const optionCount = page().querySelectorAll('.choice-option').length;

    await pressKey(' ');
    await pressKey('Enter');
    await pressKey(String(optionCount + 1));

    expect(page().querySelectorAll('.choice-option').length).toBe(optionCount);
  });

  it('should ignore keys that do nothing in the reader', async () => {
    await openStory();
    await pressKey(' '); // line 0
    await pressKey('a');
    await pressKey('2'); // numbers only mean something on a choice page
    expect(shownText()).toContain('The fire burned low.');
  });

  // there's no story to move through, and pressing keys shouldn't break the error page
  it('should ignore space when the chapter failed to load', async () => {
    loadChapter = () => Promise.reject(new Error('could not load'));
    await openStory();
    const event = await pressKey(' ');

    expect(page().textContent).toContain('Sorry, this chapter could not be retrieved.');
    expect(event.defaultPrevented).toBe(false);
  });
});

// stands in for the writer page so there's somewhere for a preview to go back to
@Component({ template: '' })
class WriterStandIn {}

describe('Reader preview', () => {
  let harness: RouterTestingHarness;
  let progress: ReadingProgressService;
  const previewChapter = signal<Chapter | null>(null); // what the writer's Preview button outputs
  const getChapter = vi.fn();

  const realShowModal = HTMLDialogElement.prototype.showModal;
  const realClose = HTMLDialogElement.prototype.close;

  beforeEach(async () => {
    localStorage.clear();
    previewChapter.set(mockChapter);
    getChapter.mockReset();
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'preview/:storyId', component: Reader, data: { preview: true } },
          { path: 'preview', component: Reader, data: { preview: true } },
          { path: 'write/:storyId', component: WriterStandIn },
          { path: 'write', component: WriterStandIn },
        ]),
        { provide: StoryService, useValue: { getChapter } },
        { provide: PreviewService, useValue: { chapter: previewChapter } },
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

  async function openPreview(url = '/preview/s1') {
    await harness.navigateByUrl(url, Reader);
    await harness.fixture.whenStable();
  }

  function page() {
    return harness.routeNativeElement as HTMLElement;
  }

  async function clickPage() {
    (page().querySelector('button.reader-page') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
  }

  async function pressEscape() {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await harness.fixture.whenStable();
  }

  function popupButton(text: string) {
    return Array.from(page().querySelectorAll('dialog button')).find((b) =>
      b.textContent?.includes(text),
    ) as HTMLButtonElement;
  }

  // the preview should play the script thats in the writer, not the saved story
  it("should play the writer's script without loading the saved story", async () => {
    await openPreview();
    expect(page().querySelector('.chapter-title')?.textContent).toContain(
      'Chapter 1: The Lion at the Door',
    );
    expect(getChapter).not.toHaveBeenCalled();
  });

  // the author previewing their story from the editor shouldnt put that story in their continue reading list
  it('should not save reading progress', async () => {
    await openPreview();
    await clickPage(); // line 0
    await clickPage(); // line 1
    expect(progress.get('s1')).toBeNull();
  });

  // if /preview was opened from a bookmark in their browser without them actually pressing Preview
  it('should show an error when there is nothing to preview', async () => {
    previewChapter.set(null);
    await openPreview();
    expect(page().textContent).toContain('Sorry, this chapter could not be retrieved.');
  });

  it('should link back to the writer from the end page', async () => {
    previewChapter.set({ title: 'Short', lines: [{ line_id: 0, end: true }] });
    await openPreview();
    await clickPage(); // line 0 is the end

    const backLink = Array.from(page().querySelectorAll('a')).find((a) =>
      a.textContent?.includes('Back to writing'),
    );
    expect(backLink?.getAttribute('href')).toBe('/write/s1');
    expect(page().textContent).not.toContain('Back to stories');
  });

  it('should ask about leaving the preview, not the story', async () => {
    await openPreview();
    await pressEscape();
    expect(page().textContent).toContain('Leave the preview?');
    expect(page().textContent).toContain("You'll go back to writing your story.");
    expect(page().textContent).not.toContain('Exit this story?');
  });

  it('should go back to the story in the writer after choosing Exit', async () => {
    await openPreview();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    await pressEscape();
    popupButton('Exit').click();
    expect(navigate).toHaveBeenCalledWith(['/write', 's1']);
  });

  // older preview links have no story id, so it goes back to the writer without one
  it('should go back to the writer from an old preview link with no story', async () => {
    await openPreview('/preview');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');
    await pressEscape();
    popupButton('Exit').click();
    expect(navigate).toHaveBeenCalledWith(['/write']);
  });
});
