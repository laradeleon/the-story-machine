import { MAX_ON_SCREEN, PortraitManager } from './portrait-manager.service';

describe('PortraitManager', () => {
  let manager: PortraitManager;

  beforeEach(() => {
    manager = new PortraitManager();
  });

  function names() {
    return manager.onScreen().map((entry) => entry.name);
  }

  describe('add', () => {
    it('puts characters on left to right in the order they came on', () => {
      manager.add('Dave');
      manager.add('Cindy');
      expect(names()).toEqual(['Dave', 'Cindy']);
    });

    it('uses the default emotion when none is given', () => {
      manager.add('Dave');
      expect(manager.onScreen()[0].portrait).toBe('default');
    });

    it('changes the emotion of a character already on without moving them', () => {
      manager.add('Dave', 'calm');
      manager.add('Cindy');
      manager.add(' dave ', 'angry');
      expect(manager.onScreen()).toEqual([
        { name: 'Dave', portrait: 'angry' },
        { name: 'Cindy', portrait: 'default' },
      ]);
    });

    it('keeps the emotion when a character already on is added with none', () => {
      manager.add('Dave', 'calm');
      manager.add('Dave');
      expect(manager.onScreen()).toEqual([{ name: 'Dave', portrait: 'calm' }]);
    });

    it('keeps the emotion when a character already on is given null', () => {
      manager.speak('Dave', 'calm');
      manager.speak('Dave', null);
      expect(manager.onScreen()).toEqual([{ name: 'Dave', portrait: 'calm' }]);
    });

    it('brings a character back with the emotion they had when they went off', () => {
      manager.add('Dave', 'angry');
      manager.remove('Dave');
      manager.add('dave');
      expect(manager.onScreen()).toEqual([{ name: 'dave', portrait: 'angry' }]);
      expect(manager.emotions()).toEqual({ dave: 'angry' });
    });

    it('uses emotions put back with rememberEmotions', () => {
      manager.rememberEmotions({ dave: 'happy' });
      manager.add('Dave');
      expect(manager.onScreen()).toEqual([{ name: 'Dave', portrait: 'happy' }]);
    });

    describe('with characters', () => {
      // Dave has pictures for "calm" and "happy", "angry" has none. Ann has no pictures at all
      const picture = 'https://example.com/a.webp';
      const characters = [
        {
          id: 'dave',
          name: 'Dave',
          description: '',
          emotions: [
            {
              id: 'c',
              emotion: 'calm',
              image_url: picture,
              portrait_x: 0,
              portrait_y: 0,
              zoom: 100,
            },
            {
              id: 'h',
              emotion: 'happy',
              image_url: picture,
              portrait_x: 0,
              portrait_y: 0,
              zoom: 100,
            },
            { id: 'a', emotion: 'angry', image_url: null, portrait_x: 0, portrait_y: 0, zoom: 100 },
          ],
        },
        { id: 'ann', name: 'Ann', description: '', emotions: [] },
      ];

      beforeEach(() => manager.useCharacters(() => characters));

      it("doesn't put on a character with no picture for their emotion", () => {
        manager.add('Ann');
        manager.add('Dave', 'angry');
        expect(manager.onScreen()).toEqual([]);
      });

      it('keeps the picture of a character already on when the new emotion has none', () => {
        manager.add('Dave', 'happy');
        manager.add('Dave', 'angry');
        expect(manager.onScreen()).toEqual([{ name: 'Dave', portrait: 'happy' }]);
      });

      it('still makes a character with no picture the one talking', () => {
        manager.add('Dave');
        manager.speak('Ann');
        expect(manager.speaker()).toBe('Ann');
        expect(manager.slots()[0].greyed).toBe(true);
      });
    });

    it('pushes off the character on longest when a 4th comes on', () => {
      for (const name of ['A', 'B', 'C', 'D']) {
        manager.add(name);
      }
      expect(names()).toEqual(['B', 'C', 'D']);
      expect(names().length).toBe(MAX_ON_SCREEN);
    });

    it('stops anyone talking if the speaker is pushed off', () => {
      manager.speak('A');
      for (const name of ['B', 'C', 'D']) {
        manager.add(name);
      }
      expect(manager.speaker()).toBeNull();
    });
  });

  describe('remove and clear', () => {
    it('takes one character off, ignoring case', () => {
      manager.add('Dave');
      manager.add('Cindy');
      manager.remove('DAVE');
      expect(names()).toEqual(['Cindy']);
    });

    it('stops anyone talking if the speaker is taken off', () => {
      manager.speak('Dave');
      manager.remove('Dave');
      expect(manager.speaker()).toBeNull();
    });

    it('keeps the speaker when someone else is taken off', () => {
      manager.speak('Dave');
      manager.add('Cindy');
      manager.remove('Cindy');
      expect(manager.speaker()).toBe('Dave');
    });

    it('does nothing for a character not on screen', () => {
      manager.add('Dave');
      manager.remove('Sam');
      expect(names()).toEqual(['Dave']);
    });

    it('takes everyone off and stops anyone talking', () => {
      manager.speak('Dave');
      manager.add('Cindy');
      manager.clear();
      expect(names()).toEqual([]);
      expect(manager.speaker()).toBeNull();
    });

    it("forgets everyone's emotions", () => {
      manager.add('Dave', 'angry');
      manager.clear();
      manager.add('Dave');
      expect(manager.onScreen()).toEqual([{ name: 'Dave', portrait: 'default' }]);
      expect(manager.emotions()).toEqual({});
    });
  });

  describe('speaking', () => {
    it('brings the speaker on if they are not already', () => {
      manager.speak('Dave', 'happy');
      expect(manager.onScreen()).toEqual([{ name: 'Dave', portrait: 'happy' }]);
      expect(manager.speaker()).toBe('Dave');
    });

    it('greys out everyone but the speaker', () => {
      manager.add('Dave');
      manager.add('Cindy');
      manager.speak('cindy');
      expect(manager.slots().map((slot) => slot.greyed)).toEqual([true, false]);
    });

    it('greys out nobody when nobody is talking', () => {
      manager.speak('Dave');
      manager.add('Cindy');
      manager.stopSpeaking();
      expect(manager.slots().map((slot) => slot.greyed)).toEqual([false, false]);
    });
  });

  describe('slots', () => {
    it('puts one character in the middle', () => {
      manager.add('Dave');
      expect(manager.slots()[0].left).toBe(50);
    });

    it('centres each character in an equal column, moving everyone when one comes on', () => {
      manager.add('A');
      manager.add('B');
      expect(manager.slots().map((slot) => slot.left)).toEqual([25, 75]);
      manager.add('C');
      expect(manager.slots().map((slot) => Math.round(slot.left))).toEqual([17, 50, 83]);
    });

    it('makes portraits narrower the more characters there are', () => {
      manager.add('A');
      expect(manager.slots()[0].width).toBe(40);
      manager.add('B');
      manager.add('C');
      expect(Math.round(manager.slots()[0].width)).toBe(33);
    });

    it('has no slots when nobody is on screen', () => {
      expect(manager.slots()).toEqual([]);
    });
  });
});
