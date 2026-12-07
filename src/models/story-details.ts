import { StoryInfo } from './story';

// a draft is only seen by its author, a published story is seen by everyone
export type StoryStatus = 'draft' | 'published';

// information thats shown about a story when you click it on landing page
export interface StoryDetails extends StoryInfo {
  // story_id, title and author from parent
  author_id: string; // author's user id for the link to their profile
  description: string;
  updatedAt: string;
  status?: StoryStatus; // left out counts as published, like every story on the landing page
}
