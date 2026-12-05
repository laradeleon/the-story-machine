import { Background } from '../../models/story';
import {
  backgroundOf,
  backgroundProblems,
  backgroundUrlsOf,
  findBackground,
  fromBackgroundResponses,
  fromSavedBackgrounds,
  newBackground,
  removeBackground,
  toBackgroundRequests,
  updateBackground,
} from './backgrounds-rules';

// a background with a picture at url, or none for null
function background(id: string, name: string, url: string | null = null): Background {
  return { id, background: name, image_url: url, portrait_x: 0, portrait_y: 0, zoom: 100 };
}

describe('backgrounds rules', () => {
  it('should name a new background after the first free number, with no picture, centred at 100%', () => {
    const made = newBackground([background('a', 'Background 1'), background('b', 'Background 3')]);

    expect(made).toMatchObject({
      background: 'Background 2',
      image_url: null,
      portrait_x: 0,
      portrait_y: 0,
      zoom: 100,
    });
    expect(made.id).toEqual(expect.any(String));
  });

  it('should fill in a saved background missing its picture or placement', () => {
    const [loaded] = fromSavedBackgrounds([{ id: 'a', background: 'Cabin' }]);

    expect(loaded).toEqual(background('a', 'Cabin'));
  });

  it('should keep a saved background that has everything', () => {
    const saved = { ...background('a', 'Cabin', 'https://x/a.webp'), portrait_x: 20, zoom: 150 };

    expect(fromSavedBackgrounds([saved])).toEqual([saved]);
  });

  it('should change only the background with the id', () => {
    const list = [background('a', 'Cabin'), background('b', 'Forest')];

    const changed = updateBackground(list, 'b', (b) => ({ ...b, background: 'Beach' }));

    expect(changed.map((b) => b.background)).toEqual(['Cabin', 'Beach']);
    expect(changed[0]).toBe(list[0]);
  });

  it('should remove and find backgrounds by id', () => {
    const list = [background('a', 'Cabin'), background('b', 'Forest')];

    expect(removeBackground(list, 'a').map((b) => b.id)).toEqual(['b']);
    expect(findBackground(list, 'b')?.background).toBe('Forest');
    expect(findBackground(list, 'missing')).toBeNull();
  });

  it('should list the url of every background with a picture', () => {
    const list = [background('a', 'Cabin', 'https://x/a.webp'), background('b', 'Forest')];

    expect(backgroundUrlsOf(list)).toEqual(['https://x/a.webp']);
  });

  it('should find the background a line names, ignoring case and spaces', () => {
    const list = [background('a', 'Cabin interior', 'https://x/a.webp')];

    expect(backgroundOf(list, '  cabin INTERIOR ')?.id).toBe('a');
    expect(backgroundOf(list, 'Forest')).toBeNull();
  });

  it('should send backgrounds as PATCH takes them, names trimmed', () => {
    const cabin = { ...background('a', ' Cabin ', 'https://x/a.webp'), portrait_x: 20, zoom: 150 };

    expect(toBackgroundRequests([cabin, background('b', 'Forest')])).toEqual([
      { background: 'Cabin', image: 'https://x/a.webp', portrait_x: 20, portrait_y: 0, zoom: 150 },
      { background: 'Forest', image: null, portrait_x: 0, portrait_y: 0, zoom: 100 },
    ]);
  });

  it('should turn backend backgrounds into backgrounds with ids, filling in what is missing', () => {
    const loaded = fromBackgroundResponses([
      { background: 'Cabin', image: 'https://x/a.webp', portrait_x: 20, portrait_y: 0, zoom: 150 },
      { background: 'Forest', portrait_x: null, portrait_y: null },
    ]);

    expect(loaded).toEqual([
      {
        ...background('', 'Cabin', 'https://x/a.webp'),
        id: expect.any(String),
        portrait_x: 20,
        zoom: 150,
      },
      { ...background('', 'Forest'), id: expect.any(String) },
    ]);
  });

  it('should not find a background that has no picture', () => {
    expect(backgroundOf([background('a', 'Cabin')], 'Cabin')).toBeNull();
  });

  it('should report blank and shared names', () => {
    expect(backgroundProblems([background('a', '  ')])).toEqual(['A background has no name.']);
    expect(backgroundProblems([background('a', 'Cabin'), background('b', 'cabin ')])).toEqual([
      'Two or more backgrounds share a name.',
    ]);
    expect(backgroundProblems([background('a', 'Cabin')])).toEqual([]);
  });
});
