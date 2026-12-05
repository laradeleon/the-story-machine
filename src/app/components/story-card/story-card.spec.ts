import { TestBed } from '@angular/core/testing';
import { StoryCard } from './story-card';

describe('StoryCard', () => {
  // shows a card for a story last edited on nov 18 2026 (midday, so it's the same day in every time zone)
  async function showCard(showUpdated?: boolean) {
    await TestBed.configureTestingModule({ imports: [StoryCard] }).compileComponents();
    const fixture = TestBed.createComponent(StoryCard);
    fixture.componentRef.setInput('story', {
      story_id: 's1',
      title: 'Gerald Has Your Keys',
      author: 'Grader',
      author_id: 'a1',
      description: 'A goose steals your keys.',
      updatedAt: '2026-11-18T12:00:00.000Z',
    });
    if (showUpdated !== undefined) {
      fixture.componentRef.setInput('showUpdated', showUpdated);
    }
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).querySelector('button.story-card');
  }

  // the card shows the title and author and is a button so it can be clicked
  it("shows the story's title and author", async () => {
    const card = await showCard();
    expect(card?.querySelector('.story-title')?.textContent).toContain('Gerald Has Your Keys');
    expect(card?.querySelector('.story-author')?.textContent).toContain('Grader');
  });

  // the landing page and other people's profiles don't need the date
  it('does not show when the story was edited unless asked to', async () => {
    const card = await showCard();
    expect(card?.querySelector('.story-updated')).toBeNull();
  });

  // the author's own profile shows it on every card
  it('shows when the story was last edited when asked to', async () => {
    const card = await showCard(true);
    expect(card?.querySelector('.story-updated')?.textContent?.trim()).toBe('Edited Nov 18, 2026');
  });
});
