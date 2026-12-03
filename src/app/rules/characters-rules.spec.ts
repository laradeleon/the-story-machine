import { Character, Emotion } from '../../models/story';
import { default_placement } from './placement';
import {
  character_problems,
  duplicated_keys,
  find_emotion,
  from_character_responses,
  images_of,
  name_key,
  new_character,
  new_emotion,
  next_name,
  placement_fields,
  placement_of,
  portrait_of,
  remove_character,
  remove_emotion,
  set_image_url,
  to_character_requests,
  unapproved_characters,
  update_character,
  update_emotion,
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
      image: null,
      portrait_x: 0,
      portrait_y: 0,
      zoom: 100,
    })),
  };
}

function emotion(name: string): Emotion {
  return { id: name, emotion: name, image: null, portrait_x: 0, portrait_y: 0, zoom: 100 };
}

describe('characters rules', () => {
  describe('to_character_requests', () => {
    it('keeps only the name, description and emotion names', () => {
      const dave = { ...character('Dave', ['happy']), description: 'A farmer' };
      dave.emotions[0].image = { asset_id: 'a1', url: 'https://example.com/a1.webp' };

      expect(to_character_requests([dave])).toEqual([
        { name: 'Dave', description: 'A farmer', emotions: [{ emotion: 'happy' }] },
      ]);
    });

    it('trims names and sends a blank description as null', () => {
      const dave = { ...character(' Dave ', [' angry ']), description: '   ' };

      expect(to_character_requests([dave])).toEqual([
        { name: 'Dave', description: null, emotions: [{ emotion: 'angry' }] },
      ]);
    });

    it('gives back an empty list when there are no characters', () => {
      expect(to_character_requests([])).toEqual([]);
    });
  });

  describe('from_character_responses', () => {
    const response = (name: string, emotions: string[], description: string | null = null) => ({
      name,
      description,
      emotions: emotions.map((e) => ({ emotion: e, portrait_x: null, portrait_y: null })),
    });

    it('turns the backend characters into characters with ids and no pictures', () => {
      const [dave] = from_character_responses([response('Dave', ['default', 'happy'], 'A farmer')]);

      expect(dave.id).toEqual(expect.any(String));
      expect(dave.name).toBe('Dave');
      expect(dave.description).toBe('A farmer');
      expect(dave.emotions).toEqual([
        {
          id: expect.any(String),
          emotion: 'happy',
          image: null,
          ...placement_fields(default_placement),
        },
      ]);
    });

    it('turns a null description into an empty one', () => {
      expect(from_character_responses([response('Dave', [])])[0].description).toBe('');
    });

    it('keeps the id, picture and placement of characters and emotions with the same names', () => {
      const old = character('Dave', ['happy']);
      old.emotions[0] = { ...old.emotions[0], image: { asset_id: 'a1', url: null }, zoom: 150 };

      const [dave] = from_character_responses([response('dave', ['default', 'Happy'])], [old]);

      expect(dave.id).toBe(old.id);
      expect(dave.name).toBe('dave');
      expect(dave.emotions).toEqual([{ ...old.emotions[0], emotion: 'Happy' }]);
    });

    it('keeps "default" when the writer made it themselves', () => {
      const old = character('Dave', ['default']);

      const [dave] = from_character_responses([response('Dave', ['default'])], [old]);

      expect(dave.emotions).toEqual(old.emotions);
    });
  });

  describe('name_key', () => {
    it('ignores capitals and spaces at the ends', () => {
      expect(name_key('  Dave Smith ')).toBe('dave smith');
    });
  });

  describe('duplicated_keys', () => {
    it('finds names used more than once, ignoring capitals and spaces', () => {
      expect([...duplicated_keys(['Dave', 'dave ', 'Sam'])]).toEqual(['dave']);
    });

    it('is empty when every name is different', () => {
      expect(duplicated_keys(['Dave', 'Sam']).size).toBe(0);
    });

    it('lists each duplicated name once, however many times it repeats', () => {
      expect(duplicated_keys(['a', 'A', 'a']).size).toBe(1);
    });
  });

  describe('next_name', () => {
    it('starts at 1 when nothing is taken', () => {
      expect(next_name('Emotion', [])).toBe('Emotion 1');
    });

    it('uses the first free number, not the next after the last', () => {
      expect(next_name('Character', ['Character 1', 'Character 3'])).toBe('Character 2');
    });

    it('ignores capitals when checking what is taken', () => {
      expect(next_name('Emotion', ['EMOTION 1'])).toBe('Emotion 2');
    });
  });

  describe('new_character', () => {
    it('is called "Character 1" in an empty list, with no description or emotions', () => {
      const created = new_character([]);

      expect(created).toMatchObject({ name: 'Character 1', description: '', emotions: [] });
      expect(created.id).not.toBe('');
    });

    it('takes the first free name after a removal', () => {
      const created = new_character([character('Character 2')]);

      expect(created.name).toBe('Character 1');
    });

    it('gives each new character its own id', () => {
      expect(new_character([]).id).not.toBe(new_character([]).id);
    });
  });

  describe('new_emotion', () => {
    it('is called "Emotion 1" then "Emotion 2", centred at 100% with no picture', () => {
      const first = new_emotion([]);
      const second = new_emotion([first]);

      expect(first).toMatchObject({
        emotion: 'Emotion 1',
        image: null,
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

      expect(placement_of(placed)).toEqual({ x: 10, y: -5, zoom: 150 });
    });

    it('gives the default placement when there is no emotion', () => {
      expect(placement_of(undefined)).toEqual(default_placement);
    });

    it('writes a placement back as the emotion fields used in the JSON', () => {
      expect(placement_fields({ x: 1, y: 2, zoom: 3 })).toEqual({
        portrait_x: 1,
        portrait_y: 2,
        zoom: 3,
      });
    });
  });

  describe('character_problems', () => {
    it('has no problems when names are unique and filled in', () => {
      expect(character_problems([character('Dave', ['happy']), character('Sam', ['sad'])])).toEqual(
        [],
      );
    });

    it('reports a character with no name', () => {
      expect(character_problems([character('   ')])).toContain('A character has no name.');
    });

    it('reports characters that share a name', () => {
      expect(character_problems([character('Dave'), character('dave')])).toContain(
        'Two or more characters share a name.',
      );
    });

    it('reports an emotion with no name', () => {
      expect(character_problems([character('Dave', [' '])])).toContain(
        'An emotion has no name, or a character has two emotions with the same name.',
      );
    });

    it('reports two emotions in one character that share a name', () => {
      expect(character_problems([character('Dave', ['happy', 'Happy'])])).toContain(
        'An emotion has no name, or a character has two emotions with the same name.',
      );
    });

    it('allows the same emotion name in two different characters', () => {
      expect(
        character_problems([character('Dave', ['happy']), character('Sam', ['happy'])]),
      ).toEqual([]);
    });

    it('lists every problem, not just the first', () => {
      const problems = character_problems([character(''), character('Dave'), character('Dave')]);

      expect(problems).toHaveLength(2);
    });
  });

  describe('changing the list', () => {
    // Dave has emotions Dave-0 (happy) and Dave-1 (sad), Sam has Sam-0 (calm)
    const list = () => [character('Dave', ['happy', 'sad']), character('Sam', ['calm'])];

    it('changes only the character with the id', () => {
      const changed = update_character(list(), 'Dave', (c) => ({ ...c, description: 'A sailor' }));

      expect(changed.map((c) => c.description)).toEqual(['A sailor', '']);
    });

    it('changes only the emotion with the ids', () => {
      const changed = update_emotion(list(), 'Dave', 'Dave-1', (e) => ({ ...e, emotion: 'angry' }));

      expect(changed[0].emotions.map((e) => e.emotion)).toEqual(['happy', 'angry']);
      expect(changed[1].emotions[0].emotion).toBe('calm');
    });

    it('leaves the list it was given alone', () => {
      const original = list();

      update_character(original, 'Dave', (c) => ({ ...c, name: 'Changed' }));

      expect(original[0].name).toBe('Dave');
    });

    it('changes nothing for an id that is not in the list', () => {
      expect(update_character(list(), 'nobody', (c) => ({ ...c, name: 'x' }))).toEqual(list());
    });

    it('removes a character', () => {
      expect(remove_character(list(), 'Dave').map((c) => c.name)).toEqual(['Sam']);
    });

    it('removes an emotion from its character only', () => {
      const changed = remove_emotion(list(), 'Dave', 'Dave-0');

      expect(changed[0].emotions.map((e) => e.emotion)).toEqual(['sad']);
      expect(changed[1].emotions).toHaveLength(1);
    });

    it('gives a picture its url wherever it is used', () => {
      const pending = { asset_id: 'a1', url: null };
      const characters = update_emotion(list(), 'Sam', 'Sam-0', (e) => ({ ...e, image: pending }));

      const changed = set_image_url(characters, 'a1', 'https://example.com/a1.webp');

      expect(changed[1].emotions[0].image).toEqual({
        asset_id: 'a1',
        url: 'https://example.com/a1.webp',
      });
      expect(changed[0].emotions[0].image).toBeNull();
    });
  });

  describe('reading the list', () => {
    it('finds an emotion of a character', () => {
      expect(find_emotion([character('Dave', ['happy'])], 'Dave', 'Dave-0')!.emotion).toBe('happy');
    });

    it('gives null when the character or emotion is not there', () => {
      const characters = [character('Dave', ['happy'])];

      expect(find_emotion(characters, 'Sam', 'Dave-0')).toBeNull();
      expect(find_emotion(characters, 'Dave', 'missing')).toBeNull();
    });

    it('lists every picture the characters use, skipping emotions with none', () => {
      const a = { asset_id: 'a', url: null };
      const b = { asset_id: 'b', url: 'https://example.com/b.webp' };
      let characters = [character('Dave', ['happy', 'sad']), character('Sam', ['calm'])];
      characters = update_emotion(characters, 'Dave', 'Dave-0', (e) => ({ ...e, image: a }));
      characters = update_emotion(characters, 'Sam', 'Sam-0', (e) => ({ ...e, image: b }));

      expect(images_of(characters)).toEqual([a, b]);
    });
  });

  describe('portrait_of', () => {
    // Dave is happy (with a picture), sad (no picture) and angry (with a picture)
    function dave(): Character[] {
      let characters = [character('Dave', ['happy', 'sad', 'angry'])];
      for (const id of ['Dave-0', 'Dave-2']) {
        characters = update_emotion(characters, 'Dave', id, (e) => ({
          ...e,
          image: { asset_id: id, url: `https://example.com/${id}.webp` },
        }));
      }
      return characters;
    }

    it('gives the emotion the line names, ignoring case and spaces', () => {
      expect(portrait_of(dave(), ' dave ', 'ANGRY')?.id).toBe('Dave-2');
    });

    it('gives the first emotion with a picture for "default"', () => {
      expect(portrait_of(dave(), 'Dave', 'default')?.id).toBe('Dave-0');
    });

    it('prefers an emotion the writer named "default"', () => {
      let characters = [character('Dave', ['happy', 'default'])];
      for (const id of ['Dave-0', 'Dave-1']) {
        characters = update_emotion(characters, 'Dave', id, (e) => ({
          ...e,
          image: { asset_id: id, url: null },
        }));
      }
      expect(portrait_of(characters, 'Dave', 'default')?.id).toBe('Dave-1');
    });

    it('gives null when the emotion has no picture or is not there', () => {
      expect(portrait_of(dave(), 'Dave', 'sad')).toBeNull();
      expect(portrait_of(dave(), 'Dave', 'confused')).toBeNull();
    });

    it('gives null for an unknown speaker or one with no pictures', () => {
      expect(portrait_of(dave(), 'Sam', 'default')).toBeNull();
      expect(portrait_of([character('Sam', ['calm'])], 'Sam', 'default')).toBeNull();
    });
  });

  describe('unapproved_characters', () => {
    it('does not check anything yet', () => {
      expect(unapproved_characters('very happy!')).toEqual([]);
    });
  });
});
