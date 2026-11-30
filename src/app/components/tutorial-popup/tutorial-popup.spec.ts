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
});
