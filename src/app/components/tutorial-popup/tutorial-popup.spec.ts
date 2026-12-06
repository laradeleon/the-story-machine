import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TutorialPopup } from './tutorial-popup';

describe('TutorialPopup', () => {
  let component: TutorialPopup;
  let fixture: ComponentFixture<TutorialPopup>;

  const realShowModal = HTMLDialogElement.prototype.showModal;
  const realClose = HTMLDialogElement.prototype.close;

  beforeEach(async () => {
    HTMLDialogElement.prototype.showModal = vi.fn();
    HTMLDialogElement.prototype.close = vi.fn();

    await TestBed.configureTestingModule({
      imports: [TutorialPopup],
    }).compileComponents();

    fixture = TestBed.createComponent(TutorialPopup);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => {
    HTMLDialogElement.prototype.showModal = realShowModal;
    HTMLDialogElement.prototype.close = realClose;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initial values', () => {
    it('should initialize tutorial properties correctly', () => {
      expect(component.tutorialText).toEqual([]);
      expect(component.tutorialImage).toEqual([]);
      expect(component.imageIndex).toBe(0);
      expect(component.maxIndex).toBe(0);
      expect(component.currentTopic).toBe('');
    });
  });

  describe('changeTutorial()', () => {
    it('should load Metadata tutorial', () => {
      component.changeTutorial('Metadata');

      expect(component.tutorialText).toEqual([
        'Open the metadata popup, allowing you to input your story title, genres, and description!',
      ]);
      expect(component.tutorialImage).toEqual(['/images/metadata-popup.png']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load Characters tutorial', () => {
      component.changeTutorial('Characters');

      // each picture has its own description
      expect(component.tutorialText).toHaveLength(component.tutorialImage.length);
      expect(new Set(component.tutorialText).size).toBe(component.tutorialText.length);
      expect(component.tutorialImage).toEqual([
        '/images/characters-popup.png',
        '/images/characters-add.png',
        '/images/characters-details.png',
        '/images/characters-emotion.png',
      ]);
      expect(component.maxIndex).toBe(3);
    });

    it('should load Enter & Exit tutorial', () => {
      component.changeTutorial('Enter & Exit');

      // verify that description is diff for each picture
      expect(component.tutorialText).toHaveLength(component.tutorialImage.length);
      expect(new Set(component.tutorialText).size).toBe(component.tutorialText.length);
      expect(component.tutorialImage).toEqual([
        '/images/enter-exit-script.png',
        '/images/enter-exit-talking.jpg',
        '/images/enter-exit-gone.jpg',
      ]);
      expect(component.maxIndex).toBe(component.tutorialImage.length - 1);
    });

    it('should load Backgrounds tutorial', () => {
      component.changeTutorial('Backgrounds');

      // one text per picture each saying something different
      expect(component.tutorialText).toHaveLength(component.tutorialImage.length);
      expect(new Set(component.tutorialText).size).toBe(component.tutorialText.length);
      expect(component.tutorialImage).toEqual([
        '/images/backgrounds-popup.jpg',
        '/images/backgrounds-script.png',
        '/images/backgrounds-reader.jpg',
      ]);
      expect(component.maxIndex).toBe(component.tutorialImage.length - 1);
    });

    it('should load Choice tutorial', () => {
      component.changeTutorial('Choice');

      expect(component.tutorialText).toHaveLength(component.tutorialImage.length);
      expect(new Set(component.tutorialText).size).toBe(component.tutorialText.length);
      expect(component.tutorialImage).toEqual([
        '/images/choice-script.png',
        '/images/choice-reader.png',
      ]);
      expect(component.maxIndex).toBe(1);
    });

    it('should load Flag tutorial', () => {
      component.changeTutorial('Flag');

      expect(component.tutorialText).toEqual([
        'Places a # [Flag] token on your currently selected line!',
      ]);
      expect(component.tutorialImage).toEqual(['/images/goto-script.png']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load Goto tutorial', () => {
      component.changeTutorial('Goto');

      expect(component.tutorialText).toEqual([
        'Places a -> [GoTo] token on your currently selected line!',
      ]);
      expect(component.tutorialImage).toEqual(['/images/goto-script.png']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load End tutorial', () => {
      component.changeTutorial('End');

      expect(component.tutorialText).toEqual([
        'Places an END token on your currently selected line!',
      ]);
      expect(component.tutorialImage).toEqual(['/images/end-script.png']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load Preview tutorial', () => {
      component.changeTutorial('Preview');

      expect(component.tutorialText).toEqual([
        'Opens your story with the Reader to see how it would look published!',
      ]);
      expect(component.tutorialImage).toEqual(['']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load Publish tutorial', () => {
      component.changeTutorial('Publish');

      expect(component.tutorialText).toEqual(['Publishes your story for the whole site to read!']);
      expect(component.tutorialImage).toEqual(['']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load Save Draft tutorial', () => {
      component.changeTutorial('Save Draft');

      expect(component.tutorialText).toEqual([
        'Saves a private draft of your story to work on later!',
      ]);
      expect(component.tutorialImage).toEqual(['']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load default tutorial for an unknown value', () => {
      component.changeTutorial('Unknown');

      expect(component.tutorialText).toEqual(['something went wrong']);
      expect(component.tutorialImage).toEqual(['']);
      expect(component.maxIndex).toBe(0);
    });

    it('should reset imageIndex when changing tutorials', () => {
      component.imageIndex = 2;

      component.changeTutorial('Characters');

      expect(component.imageIndex).toBe(0);
    });

    it('should update maxIndex when switching between tutorials', () => {
      component.changeTutorial('Characters');
      expect(component.maxIndex).toBe(3);

      component.changeTutorial('Choice');
      expect(component.maxIndex).toBe(1);

      component.changeTutorial('Metadata');
      expect(component.maxIndex).toBe(0);
    });
  });

  describe('changeIndex()', () => {
    it('should increment imageIndex when direction is +', () => {
      component.imageIndex = 0;
      component.maxIndex = 2;

      component.changeIndex('+');

      expect(component.imageIndex).toBe(1);
    });

    it('should decrement imageIndex when direction is -', () => {
      component.imageIndex = 2;
      component.maxIndex = 2;

      component.changeIndex('-');

      expect(component.imageIndex).toBe(1);
    });

    it('should allow incrementing multiple times', () => {
      component.imageIndex = 0;
      component.maxIndex = 3;

      component.changeIndex('+');
      component.changeIndex('+');
      component.changeIndex('+');

      expect(component.imageIndex).toBe(3);
    });

    it('should not allow decrementing below zero', () => {
      component.imageIndex = 0;

      component.changeIndex('-');

      expect(component.imageIndex).toBe(0);
    });
  });

  describe('on the page', () => {
    // clicks the button with this text
    async function clickButton(label: string) {
      const buttons: HTMLButtonElement[] = [...fixture.nativeElement.querySelectorAll('button')];
      buttons.find((button) => button.textContent.trim() === label)!.click();
      await fixture.whenStable();
    }

    function shownText(): string {
      return fixture.nativeElement.querySelector('.tutorial-content p').textContent.trim();
    }

    it('shows Tutorial as the title', () => {
      expect(fixture.nativeElement.querySelector('h2').textContent.trim()).toBe('Tutorial');
    });

    it('fills in only the button for the topic being shown', async () => {
      // the text of every tutorial section button
      const selected = () =>
        [...fixture.nativeElement.querySelectorAll('.selected-topic')].map((button: Element) =>
          button.textContent?.trim(),
        );
      expect(selected()).toEqual([]);

      await clickButton('Choice');
      expect(selected()).toEqual(['Choice']);

      // picking another topic moves the highlight over to it
      await clickButton('Flag');
      expect(selected()).toEqual(['Flag']);

      // the & in this one's name still matches its button
      await clickButton('Enter & Exit');
      expect(selected()).toEqual(['Enter & Exit']);
    });

    it('links to the example story in a new tab', () => {
      const link = fixture.nativeElement.querySelector('.example-note a');
      expect(link.textContent.trim()).toBe('Read the example story');
      expect(link.getAttribute('target')).toBe('_blank');
    });

    function arrows(): NodeListOf<HTMLButtonElement> {
      return fixture.nativeElement.querySelectorAll('.footer-buttons button');
    }

    function counter(): string | undefined {
      return fixture.nativeElement.querySelector('.image-counter')?.textContent.trim();
    }

    it('hides the arrows and counter when there is only one picture', async () => {
      await clickButton('Metadata');

      expect(arrows()).toHaveLength(0);
      expect(counter()).toBeUndefined();
    });

    it('shows the arrows and which picture you are on when there are more', async () => {
      const bothArrows = 2;

      await clickButton('Backgrounds');
      expect(arrows()).toHaveLength(bothArrows);
      expect(counter()).toBe('1 / 3');

      await clickButton('->');
      expect(counter()).toBe('2 / 3');
    });

    it('closes the popup with the x in the corner', async () => {
      await clickButton('x');

      expect(HTMLDialogElement.prototype.close).toHaveBeenCalled();
    });

    it('shows the text that goes with the picture being shown', async () => {
      const firstPicture = 0;
      const secondPicture = 1;

      await clickButton('Characters');
      expect(shownText()).toBe(component.tutorialText[firstPicture]);

      await clickButton('->');
      expect(shownText()).toBe(component.tutorialText[secondPicture]);
    });
  });
});
