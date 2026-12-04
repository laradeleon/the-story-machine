import { Component, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { StoryDetails } from '../../../models/story-details';

/**
 * StoryCard
 *
 * One story shown as a book shaped card with its title and author.
 * - used on the landing page and on profile pages
 * - on your own profile it also shows when the story was last edited

 */
@Component({
  imports: [DatePipe],
  selector: 'app-story-card',
  styleUrl: './story-card.css',
  templateUrl: './story-card.html',
})
export class StoryCard {
  story = input.required<StoryDetails>();
  // which chapter the reader is on, only used by the continue reading list
  chapter = input<number | null>(null);
  // whether to show when the story was last edited, only on the author's own profile
  showUpdated = input(false);
}
