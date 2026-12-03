import { MAX_ON_SCREEN, PortraitManager } from './portrait-manager.service';

describe('PortraitManager', () => {
  let manager: PortraitManager;

  beforeEach(() => {
    manager = new PortraitManager();
  });

  function names() {
    return manager.on_screen().map((entry) => entry.name);
  }

  describe('add', () => {
    it('puts characters on left to right in the order they came on', () => {
      manager.add('Dave');
      manager.add('Cindy');
      expect(names()).toEqual(['Dave', 'Cindy']);
    });

    it('uses the default emotion when none is given', () => {
      manager.add('Dave');
      expect(manager.on_screen()[0].portrait).toBe('default');
    });

    it('changes the emotion of a character already on without moving them', () => {
      manager.add('Dave', 'calm');
      manager.add('Cindy');
      manager.add(' dave ', 'angry');
      expect(manager.on_screen()).toEqual([
        { name: 'Dave', portrait: 'angry' },
        { name: 'Cindy', portrait: 'default' },
      ]);
    });

    it('keeps the emotion when a character already on is added with none', () => {
      manager.add('Dave', 'calm');
      manager.add('Dave');
      expect(manager.on_screen()).toEqual([{ name: 'Dave', portrait: 'calm' }]);
    });

    it('pushes off the character on longest when a 6th comes on', () => {
      for (const name of ['A', 'B', 'C', 'D', 'E', 'F']) {
        manager.add(name);
      }
      expect(names()).toEqual(['B', 'C', 'D', 'E', 'F']);
      expect(names().length).toBe(MAX_ON_SCREEN);
    });

    it('stops anyone talking if the speaker is pushed off', () => {
      manager.speak('A');
      for (const name of ['B', 'C', 'D', 'E', 'F']) {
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
  });

  describe('speaking', () => {
    it('brings the speaker on if they are not already', () => {
      manager.speak('Dave', 'happy');
      expect(manager.on_screen()).toEqual([{ name: 'Dave', portrait: 'happy' }]);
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
      manager.stop_speaking();
      expect(manager.slots().map((slot) => slot.greyed)).toEqual([false, false]);
    });
  });

  describe('slots', () => {
    it('puts one character in the middle', () => {
      manager.add('Dave');
      expect(manager.slots()[0].left).toBe(50);
    });

    it('spreads characters evenly, moving everyone when one comes on', () => {
      manager.add('A');
      manager.add('B');
      manager.add('C');
      expect(manager.slots().map((slot) => slot.left)).toEqual([25, 50, 75]);
    });

    it('makes portraits narrower the more characters there are', () => {
      manager.add('A');
      expect(manager.slots()[0].width).toBe(40);
      for (const name of ['B', 'C', 'D', 'E']) {
        manager.add(name);
      }
      expect(manager.slots()[0].width).toBe(18);
    });

    it('has no slots when nobody is on screen', () => {
      expect(manager.slots()).toEqual([]);
    });
  });
});
