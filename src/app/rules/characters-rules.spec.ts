import { Character, Emotion } from '../../models/story';
import { defaultPlacement } from './placement';
import {
  characterProblems,
  duplicatedKeys,
  findEmotion,
  fromCharacterResponses,
  fromSavedCharacters,
  imageUrlsOf,
  nameKey,
  newCharacter,
  newEmotion,
  nextName,
  placementFields,
  placementOf,
  portraitOf,
  removeCharacter,
  removeEmotion,
  toCharacterRequests,
  unapprovedCharacters,
  updateCharacter,
  updateEmotion,
} from './characters-rules';

// a character with the given name and emotion names, for building lists to test with
function character(name: string, emotions: string[] = []): Character {
  return {
    id: name,
    name,
    description: '',
    emotions: emotions.map((emotion, i) => ({
      id: `${name}-${i}`,
      emotion,
      image_url: null,
      portrait_x: 0,
      portrait_y: 0,
      zoom: 100,
    })),
  };
}

function emotion(name: string): Emotion {
  return { id: name, emotion: name, image_url: null, portrait_x: 0, portrait_y: 0, zoom: 100 };
}

describe('characters rules', () => {
  describe('toCharacterRequests', () => {
    const centred = { image: null, portrait_x: 0, portrait_y: 0, zoom: 100 };

    it('sends each emotion with its picture and placement, leaving out ids', () => {
      const dave = { ...character('Dave', ['happy']), description: 'A farmer' };
      dave.emotions[0] = {
        ...dave.emotions[0],
        image_url: 'https://example.com/a1.webp',
        zoom: 150,
      };

      expect(toCharacterRequests([dave])).toEqual([
        {
          name: 'Dave',
          description: 'A farmer',
          emotions: [
            { ...centred, emotion: 'happy', image: 'https://example.com/a1.webp', zoom: 150 },
          ],
        },
      ]);
    });

    it('trims names and sends a blank description as null', () => {
      const dave = { ...character(' Dave ', [' angry ']), description: '   ' };

      expect(toCharacterRequests([dave])).toEqual([
        { name: 'Dave', description: null, emotions: [{ ...centred, emotion: 'angry' }] },
      ]);
    });

    it('gives back an empty list when there are no characters', () => {
      expect(toCharacterRequests([])).toEqual([]);
    });
  });

  describe('fromCharacterResponses', () => {
    const response = (name: string, emotions: string[], description: string | null = null) => ({
      name,
      description,
      emotions: emotions.map((e) => ({ emotion: e, portrait_x: null, portrait_y: null })),
    });

    it('turns the backend characters into characters with ids and no pictures', () => {
      const [dave] = fromCharacterResponses([response('Dave', ['default', 'happy'], 'A farmer')]);

      expect(dave.id).toEqual(expect.any(String));
      expect(dave.name).toBe('Dave');
      expect(dave.description).toBe('A farmer');
      expect(dave.emotions).toEqual([
        {
          id: expect.any(String),
          emotion: 'happy',
          image_url: null,
          ...placementFields(defaultPlacement),
        },
      ]);
    });

    it('turns a null description into an empty one', () => {
      expect(fromCharacterResponses([response('Dave', [])])[0].description).toBe('');
    });

    it('keeps the id, picture and placement of characters and emotions with the same names', () => {
      const old = character('Dave', ['happy']);
      old.emotions[0] = { ...old.emotions[0], image_url: 'https://example.com/a1.webp', zoom: 150 };

      const [dave] = fromCharacterResponses([response('dave', ['default', 'Happy'])], [old]);

      expect(dave.id).toBe(old.id);
      expect(dave.name).toBe('dave');
      expect(dave.emotions).toEqual([{ ...old.emotions[0], emotion: 'Happy' }]);
    });

    it('takes a new emotion picture and placement from the backend', () => {
      const [dave] = fromCharacterResponses([
        {
          name: 'Dave',
          description: null,
          emotions: [
            {
              emotion: 'default',
              image: 'https://x/d.webp',
              portrait_x: 5,
              portrait_y: -5,
              zoom: 120,
            },
            { emotion: 'sad', portrait_x: null, portrait_y: null },
          ],
        },
      ]);

      // "default" is kept because it has a picture
      expect(dave.emotions).toEqual([
        {
          id: expect.any(String),
          emotion: 'default',
          image_url: 'https://x/d.webp',
          portrait_x: 5,
          portrait_y: -5,
          zoom: 120,
        },
        {
          id: expect.any(String),
          emotion: 'sad',
          image_url: null,
          ...placementFields(defaultPlacement),
        },
      ]);
    });

    it('keeps "default" when the writer made it themselves', () => {
      const old = character('Dave', ['default']);

      const [dave] = fromCharacterResponses([response('Dave', ['default'])], [old]);

      expect(dave.emotions).toEqual(old.emotions);
    });
  });

  describe('nameKey', () => {
    it('ignores capitals and spaces at the ends', () => {
      expect(nameKey('  Dave Smith ')).toBe('dave smith');
    });
  });

  describe('duplicatedKeys', () => {
    it('finds names used more than once, ignoring capitals and spaces', () => {
      expect([...duplicatedKeys(['Dave', 'dave ', 'Sam'])]).toEqual(['dave']);
    });

    it('is empty when every name is different', () => {
      expect(duplicatedKeys(['Dave', 'Sam']).size).toBe(0);
    });

    it('lists each duplicated name once, however many times it repeats', () => {
      expect(duplicatedKeys(['a', 'A', 'a']).size).toBe(1);
    });
  });

  describe('nextName', () => {
    it('starts at 1 when nothing is taken', () => {
      expect(nextName('Emotion', [])).toBe('Emotion 1');
    });

    it('uses the first free number, not the next after the last', () => {
      expect(nextName('Character', ['Character 1', 'Character 3'])).toBe('Character 2');
    });

    it('ignores capitals when checking what is taken', () => {
      expect(nextName('Emotion', ['EMOTION 1'])).toBe('Emotion 2');
    });
  });

  describe('newCharacter', () => {
    it('is called "Character 1" in an empty list, with no description or emotions', () => {
      const created = newCharacter([]);

      expect(created).toMatchObject({ name: 'Character 1', description: '', emotions: [] });
      expect(created.id).not.toBe('');
    });

    it('takes the first free name after a removal', () => {
      const created = newCharacter([character('Character 2')]);

      expect(created.name).toBe('Character 1');
    });

    it('gives each new character its own id', () => {
      expect(newCharacter([]).id).not.toBe(newCharacter([]).id);
    });
  });

  describe('newEmotion', () => {
    it('is called "Emotion 1" then "Emotion 2", centred at 100% with no picture', () => {
      const first = newEmotion([]);
      const second = newEmotion([first]);

      expect(first).toMatchObject({
        emotion: 'Emotion 1',
        image_url: null,
        portrait_x: 0,
        portrait_y: 0,
        zoom: 100,
      });
      expect(second.emotion).toBe('Emotion 2');
    });
  });

  describe('placement', () => {
    it('reads an emotion as the image editor placement', () => {
      const placed = { ...emotion('happy'), portrait_x: 10, portrait_y: -5, zoom: 150 };

      expect(placementOf(placed)).toEqual({ x: 10, y: -5, zoom: 150 });
    });

    it('gives the default placement when there is no emotion', () => {
      expect(placementOf(undefined)).toEqual(defaultPlacement);
    });

    it('writes a placement back as the emotion fields used in the JSON', () => {
      expect(placementFields({ x: 1, y: 2, zoom: 3 })).toEqual({
        portrait_x: 1,
        portrait_y: 2,
        zoom: 3,
      });
    });
  });

  describe('characterProblems', () => {
    it('has no problems when names are unique and filled in', () => {
      expect(characterProblems([character('Dave', ['happy']), character('Sam', ['sad'])])).toEqual(
        [],
      );
    });

    it('reports a character with no name', () => {
      expect(characterProblems([character('   ')])).toContain('A character has no name.');
    });

    it('reports characters that share a name', () => {
      expect(characterProblems([character('Dave'), character('dave')])).toContain(
        'Two or more characters share a name.',
      );
    });

    it('reports an emotion with no name', () => {
      expect(characterProblems([character('Dave', [' '])])).toContain(
        'An emotion has no name, or a character has two emotions with the same name.',
      );
    });

    it('reports two emotions in one character that share a name', () => {
      expect(characterProblems([character('Dave', ['happy', 'Happy'])])).toContain(
        'An emotion has no name, or a character has two emotions with the same name.',
      );
    });

    it('allows the same emotion name in two different characters', () => {
      expect(
        characterProblems([character('Dave', ['happy']), character('Sam', ['happy'])]),
      ).toEqual([]);
    });

    it('lists every problem, not just the first', () => {
      const problems = characterProblems([character(''), character('Dave'), character('Dave')]);

      expect(problems).toHaveLength(2);
    });
  });

  describe('changing the list', () => {
    // Dave has emotions Dave-0 (happy) and Dave-1 (sad), Sam has Sam-0 (calm)
    const list = () => [character('Dave', ['happy', 'sad']), character('Sam', ['calm'])];

    it('changes only the character with the id', () => {
      const changed = updateCharacter(list(), 'Dave', (c) => ({ ...c, description: 'A sailor' }));

      expect(changed.map((c) => c.description)).toEqual(['A sailor', '']);
    });

    it('changes only the emotion with the ids', () => {
      const changed = updateEmotion(list(), 'Dave', 'Dave-1', (e) => ({ ...e, emotion: 'angry' }));

      expect(changed[0].emotions.map((e) => e.emotion)).toEqual(['happy', 'angry']);
      expect(changed[1].emotions[0].emotion).toBe('calm');
    });

    it('leaves the list it was given alone', () => {
      const original = list();

      updateCharacter(original, 'Dave', (c) => ({ ...c, name: 'Changed' }));

      expect(original[0].name).toBe('Dave');
    });

    it('changes nothing for an id that is not in the list', () => {
      expect(updateCharacter(list(), 'nobody', (c) => ({ ...c, name: 'x' }))).toEqual(list());
    });

    it('removes a character', () => {
      expect(removeCharacter(list(), 'Dave').map((c) => c.name)).toEqual(['Sam']);
    });

    it('removes an emotion from its character only', () => {
      const changed = removeEmotion(list(), 'Dave', 'Dave-0');

      expect(changed[0].emotions.map((e) => e.emotion)).toEqual(['sad']);
      expect(changed[1].emotions).toHaveLength(1);
    });
  });

  describe('fromSavedCharacters', () => {
    it('keeps pictures that are already urls', () => {
      const dave = character('Dave', ['happy']);
      dave.emotions[0].image_url = 'https://example.com/a.webp';

      expect(fromSavedCharacters([dave])).toEqual([dave]);
    });

    it('drops the never uploaded pictures of older drafts', () => {
      const [old] = character('Dave', ['happy']).emotions;
      const oldShape: Partial<Emotion> & { image: unknown } = { ...old, image: { asset_id: 'a' } };
      delete oldShape.image_url;
      const saved = { ...character('Dave'), emotions: [oldShape] };

      const [dave] = fromSavedCharacters([saved as unknown as Character]);

      expect(dave.emotions).toEqual([old]);
    });
  });

  describe('reading the list', () => {
    it('finds an emotion of a character', () => {
      expect(findEmotion([character('Dave', ['happy'])], 'Dave', 'Dave-0')!.emotion).toBe('happy');
    });

    it('gives null when the character or emotion is not there', () => {
      const characters = [character('Dave', ['happy'])];

      expect(findEmotion(characters, 'Sam', 'Dave-0')).toBeNull();
      expect(findEmotion(characters, 'Dave', 'missing')).toBeNull();
    });

    it('lists every picture the characters use, skipping emotions with none', () => {
      const a = 'https://example.com/a.webp';
      const b = 'https://example.com/b.webp';
      let characters = [character('Dave', ['happy', 'sad']), character('Sam', ['calm'])];
      characters = updateEmotion(characters, 'Dave', 'Dave-0', (e) => ({ ...e, image_url: a }));
      characters = updateEmotion(characters, 'Sam', 'Sam-0', (e) => ({ ...e, image_url: b }));

      expect(imageUrlsOf(characters)).toEqual([a, b]);
    });
  });

  describe('portraitOf', () => {
    // Dave is happy (with a picture), sad (no picture) and angry (with a picture)
    function dave(): Character[] {
      let characters = [character('Dave', ['happy', 'sad', 'angry'])];
      for (const id of ['Dave-0', 'Dave-2']) {
        characters = updateEmotion(characters, 'Dave', id, (e) => ({
          ...e,
          image_url: `https://example.com/${id}.webp`,
        }));
      }
      return characters;
    }

    it('gives the emotion the line names, ignoring case and spaces', () => {
      expect(portraitOf(dave(), ' dave ', 'ANGRY')?.id).toBe('Dave-2');
    });

    it('gives the first emotion with a picture for "default"', () => {
      expect(portraitOf(dave(), 'Dave', 'default')?.id).toBe('Dave-0');
    });

    it('prefers an emotion the writer named "default"', () => {
      let characters = [character('Dave', ['happy', 'default'])];
      for (const id of ['Dave-0', 'Dave-1']) {
        characters = updateEmotion(characters, 'Dave', id, (e) => ({
          ...e,
          image_url: `https://example.com/${id}.webp`,
        }));
      }
      expect(portraitOf(characters, 'Dave', 'default')?.id).toBe('Dave-1');
    });

    it('gives null when the emotion has no picture or is not there', () => {
      expect(portraitOf(dave(), 'Dave', 'sad')).toBeNull();
      expect(portraitOf(dave(), 'Dave', 'confused')).toBeNull();
    });

    it('gives null for an unknown speaker or one with no pictures', () => {
      expect(portraitOf(dave(), 'Sam', 'default')).toBeNull();
      expect(portraitOf([character('Sam', ['calm'])], 'Sam', 'default')).toBeNull();
    });
  });

  describe('unapprovedCharacters', () => {
    it('does not check anything yet', () => {
      expect(unapprovedCharacters('very happy!')).toEqual([]);
    });
  });
});
