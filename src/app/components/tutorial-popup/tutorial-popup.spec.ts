import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TutorialPopup } from './tutorial-popup';

describe('TutorialPopup', () => {
  let component: TutorialPopup;
  let fixture: ComponentFixture<TutorialPopup>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TutorialPopup],
    }).compileComponents();

    fixture = TestBed.createComponent(TutorialPopup);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initial values', () => {
    it('should initialize tutorial properties correctly', () => {
      expect(component.tutorialText).toBe('');
      expect(component.tutorialImage).toEqual([]);
      expect(component.imageIndex).toBe(0);
      expect(component.maxIndex).toBe(0);
    });
  });

  describe('changeTutorial()', () => {
    it('should load Metadata tutorial', () => {
      component.changeTutorial('Metadata');

      expect(component.tutorialText).toBe(
        'Open the metadata popup, allowing you to input your story title, genres, and description!',
      );
      expect(component.tutorialImage).toEqual(['/images/metadata.png']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load Characters tutorial', () => {
      component.changeTutorial('Characters');

      expect(component.tutorialText).toBe(
        'Open the characters popup, allowing you create new characters and their info such as their name, description, and their emotions!',
      );
      expect(component.tutorialImage).toEqual([
        '/images/character.png',
        '/images/Character2.png',
        '/images/Character3.png',
        '/images/Character4.png',
      ]);
      expect(component.maxIndex).toBe(3);
    });

    it('should load Choice tutorial', () => {
      component.changeTutorial('Choice');

      expect(component.tutorialText).toBe(
        'Places 1 to 4 Choice tokens on your currently selected line!',
      );
      expect(component.tutorialImage).toEqual([
        '/images/choicetext.png',
        '/images/choiceimage.png',
      ]);
      expect(component.maxIndex).toBe(1);
    });

    it('should load Flag tutorial', () => {
      component.changeTutorial('Flag');

      expect(component.tutorialText).toBe(
        'Places a # [Flag] token on your currently selected line!',
      );
      expect(component.tutorialImage).toEqual(['/images/gototext.png']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load Goto tutorial', () => {
      component.changeTutorial('Goto');

      expect(component.tutorialText).toBe(
        'Places a -> [GoTo] token on your currently selected line!',
      );
      expect(component.tutorialImage).toEqual(['/images/gototext.png']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load End tutorial', () => {
      component.changeTutorial('End');

      expect(component.tutorialText).toBe('Places an END token on your currently selected line!');
      expect(component.tutorialImage).toEqual(['/images/END.png']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load AST tutorial', () => {
      component.changeTutorial('AST');

      expect(component.tutorialText).toBe('AST');
      expect(component.tutorialImage).toEqual(['']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load Preview tutorial', () => {
      component.changeTutorial('Preview');

      expect(component.tutorialText).toBe(
        'Opens your story with the Reader to see how it would look published!',
      );
      expect(component.tutorialImage).toEqual(['']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load Publish tutorial', () => {
      component.changeTutorial('Publish');

      expect(component.tutorialText).toBe('Publishes your story for the whole site to read!');
      expect(component.tutorialImage).toEqual(['']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load Save Draft tutorial', () => {
      component.changeTutorial('Save Draft');

      expect(component.tutorialText).toBe('Saves a private draft of your story to work on later!');
      expect(component.tutorialImage).toEqual(['']);
      expect(component.maxIndex).toBe(0);
    });

    it('should load default tutorial for an unknown value', () => {
      component.changeTutorial('Unknown');

      expect(component.tutorialText).toBe('something went wrong');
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
});
