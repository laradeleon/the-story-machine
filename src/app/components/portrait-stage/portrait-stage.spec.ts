import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Character } from '../../../models/story';
import { PortraitManager } from '../../services/portrait-manager.service';
import { PortraitStage } from './portrait-stage';

// a character whose only emotion is "calm", with a picture unless url is null
function character(name: string, url: string | null): Character {
  return {
    id: name,
    name,
    description: '',
    emotions: [
      {
        id: `${name}-calm`,
        emotion: 'calm',
        image_url: url,
        portrait_x: 0,
        portrait_y: 0,
        zoom: 100,
      },
    ],
  };
}

describe('PortraitStage', () => {
  let fixture: ComponentFixture<PortraitStage>;
  let manager: PortraitManager;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PortraitStage],
      providers: [PortraitManager],
    }).compileComponents();
    manager = TestBed.inject(PortraitManager);
    fixture = TestBed.createComponent(PortraitStage);
    fixture.componentRef.setInput('characters', [
      character('Dave', 'https://example.com/dave.webp'),
      character('Cindy', 'https://example.com/cindy.webp'),
      character('Sam', null),
    ]);
  });

  function portraits() {
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('img.portrait'));
  }

  it('shows nothing when nobody is on screen', async () => {
    await fixture.whenStable();
    expect(portraits()).toEqual([]);
  });

  it('draws each character on screen in their slot', async () => {
    manager.add('Dave');
    manager.add('Cindy');
    await fixture.whenStable();

    const [dave, cindy] = portraits() as HTMLImageElement[];
    expect(dave.getAttribute('src')).toBe('https://example.com/dave.webp');
    expect(dave.alt).toBe('Dave');
    expect(dave.parentElement!.style.left).toBe('25%');
    expect(cindy.parentElement!.style.left).toBe('75%');
  });

  it('places each picture with its emotion zoom and offset', async () => {
    fixture.componentRef.setInput('characters', [
      {
        ...character('Dave', 'https://example.com/dave.webp'),
        emotions: [
          {
            id: 'Dave-calm',
            emotion: 'calm',
            image_url: 'https://example.com/dave.webp',
            portrait_x: 10,
            portrait_y: -5,
            zoom: 150,
          },
        ],
      },
    ]);
    manager.add('Dave');
    await fixture.whenStable();

    const [dave] = portraits() as HTMLImageElement[];
    expect(dave.style.left).toBe('calc(60%)');
    expect(dave.style.top).toBe('calc(45%)');
    expect(dave.style.transform).toContain('scale(1.5)');
  });

  it('greys out everyone but the speaker', async () => {
    manager.add('Dave');
    manager.speak('Cindy');
    await fixture.whenStable();

    const [dave, cindy] = portraits();
    expect(dave.classList).toContain('greyed');
    expect(cindy.classList).not.toContain('greyed');
  });

  it('skips a character without a picture', async () => {
    manager.add('Dave');
    manager.add('Sam');
    await fixture.whenStable();
    expect(portraits().map((img) => img.getAttribute('alt'))).toEqual(['Dave']);
  });
});
