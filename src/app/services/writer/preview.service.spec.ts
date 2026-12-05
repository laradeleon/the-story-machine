import { TestBed } from '@angular/core/testing';
import Parser from '../../../scripting_language/parser';
import { toJSON } from '../../../scripting_language/to_json';
import { clearAll, load, save } from '../shared/saved-values';
import { PreviewService } from './preview.service';
import { WriterStateService } from './writer-state.service';

// the key PreviewService saves the chapter under (not exported from preview.service.ts, so it's copied here)
const CHAPTER_KEY = 'story-machine:preview-chapter';

// turns a script into the story JSON buildPreview() expects, the same way the writer does
function parse(script: string) {
  // these scripts have no dialogue, so no characters are needed
  return toJSON(new Parser().produceAST(script), { title: '', author: '', story_id: 's1' }, [])
    .story;
}

// IndexedDB saves are async and the effects don't wait for them, so give them a moment to finish
function savesFinished() {
  return new Promise((resolve) => setTimeout(resolve, 10));
}

describe('PreviewService', () => {
  beforeEach(async () => {
    // clear storage so every test starts the same
    await clearAll();
  });

  it('should have no chapter when nothing has been previewed', () => {
    expect(TestBed.inject(PreviewService).chapter()).toBeNull();
  });

  it('should build the chapter from the parsed script', () => {
    const preview = TestBed.inject(PreviewService);

    preview.buildPreview(parse('Hello, world.'));

    const chapter = preview.chapter()!;
    expect(chapter.lines.length).toBeGreaterThan(0);
    expect('prose' in chapter.lines[0]).toBe(true);
  });

  it('should use the title from the metadata popup', () => {
    TestBed.inject(WriterStateService).metadata.set({
      title: 'The Lighthouse',
      genres: [],
      description: '',
    });
    const preview = TestBed.inject(PreviewService);

    preview.buildPreview(parse('Hello, world.'));

    expect(preview.chapter()!.title).toBe('The Lighthouse');
  });

  it('should give the chapter the characters for their portraits', () => {
    const dave = { id: 'd', name: 'Dave', description: '', emotions: [] };
    TestBed.inject(WriterStateService).characters.set([dave]);
    const preview = TestBed.inject(PreviewService);

    preview.buildPreview(parse('Hello, world.'));

    expect(preview.chapter()!.characters).toEqual([dave]);
  });

  // e.g. Save Draft uploads a picture after Preview was pressed, giving it a url
  it('should use the characters as they are now, not as they were when Preview was pressed', () => {
    const state = TestBed.inject(WriterStateService);
    const preview = TestBed.inject(PreviewService);
    preview.buildPreview(parse('Hello, world.'));

    const dave = { id: 'd', name: 'Dave', description: '', emotions: [] };
    state.characters.set([dave]);

    expect(preview.chapter()!.characters).toEqual([dave]);
  });

  it("should not save the characters, as they'd go out of date", async () => {
    TestBed.inject(WriterStateService).characters.set([
      { id: 'd', name: 'Dave', description: '', emotions: [] },
    ]);
    const preview = TestBed.inject(PreviewService);
    await preview.restore();

    preview.buildPreview(parse('Hello, world.'));
    TestBed.tick();
    await savesFinished();

    const saved = await load<Record<string, unknown> | null>(CHAPTER_KEY, null);
    expect(saved).not.toBeNull();
    expect(saved).not.toHaveProperty('characters');
  });

  it('should drop the characters from a preview saved before they came from the writer', async () => {
    await save(CHAPTER_KEY, {
      title: 'Old',
      lines: [],
      characters: [{ id: 'old', name: 'Old', description: '', emotions: [] }],
    });
    const preview = TestBed.inject(PreviewService);
    await preview.restore();

    expect(preview.chapter()).toEqual({ title: 'Old', lines: [], characters: [], backgrounds: [] });
  });

  it('should give the chapter the backgrounds as they are now', () => {
    const state = TestBed.inject(WriterStateService);
    const preview = TestBed.inject(PreviewService);
    preview.buildPreview(parse('Hello, world.'));

    const cabin = {
      id: 'b',
      background: 'Cabin',
      image_url: 'https://example.com/cabin.webp',
      portrait_x: 0,
      portrait_y: 0,
      zoom: 100,
    };
    state.backgrounds.set([cabin]);

    expect(preview.chapter()!.backgrounds).toEqual([cabin]);
  });

  it('should fall back to "Untitled Story" when the title is blank', () => {
    const preview = TestBed.inject(PreviewService);

    preview.buildPreview(parse('Hello, world.'));

    expect(preview.chapter()!.title).toBe('Untitled Story');
  });

  it('should save the chapter once it changes', async () => {
    const preview = TestBed.inject(PreviewService);
    await preview.restore();

    preview.buildPreview(parse('Hello, world.'));
    TestBed.tick(); // the save happens in an effect, so run the effects first
    await savesFinished();

    expect(await load(CHAPTER_KEY, null)).not.toBeNull();
  });

  it('should restore the chapter when the service is created again', async () => {
    const first = TestBed.inject(PreviewService);
    await first.restore();
    first.buildPreview(parse('Hello, world.'));
    TestBed.tick();
    await savesFinished();

    // a new service is only made when the old one is thrown away, so reset TestBed first
    TestBed.resetTestingModule();
    const second = TestBed.inject(PreviewService);
    await second.restore();

    expect(second.chapter()).not.toBeNull();
  });

  it('should keep a chapter built while the saved one was loading', async () => {
    const preview = TestBed.inject(PreviewService);

    const restoring = preview.restore();
    preview.buildPreview(parse('Newer text.'));
    await restoring;

    expect(preview.chapter()!.lines.length).toBeGreaterThan(0);
  });
});
