import { StoryJSON } from './story';
import { StoryStatus } from './story-details';

// structure of responses from backend

export interface APIResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

// a list the backend sends one page at a time
export interface PaginatedAPIResponse<T> extends APIResponse<T[]> {
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export interface StoryResponse {
  _id: string;
  authorId: string;
  author: { displayName: string }; // the author's public name
  title: string;
  description: string;
  status: 'draft' | 'published'; // a published story's changes stay unpublished until it's published again
  updatedAt: string;
  status?: StoryStatus; // the backend always sends it, optional so test stories can leave it out
}

// a picture and where it sits, on emotions and backgrounds from the backend. older stories may
// leave out image and zoom
export interface PictureResponse {
  image?: string | null; // one of this story's uploaded images, or null
  portrait_x: number | null;
  portrait_y: number | null;
  zoom?: number | null;
}

// one emotion of a character from GET /story/:id or a chapter
export interface EmotionResponse extends PictureResponse {
  emotion: string;
}

// one background from GET /story/:id or a chapter
export interface BackgroundResponse extends PictureResponse {
  background: string;
}

// one character from GET /story/:id. emotions always includes "default"
export interface CharacterResponse {
  name: string;
  description: string | null;
  emotions: EmotionResponse[];
}

// one story from GET /story/:id, with what the writer page needs to edit it
export interface StoryEditResponse extends StoryResponse {
  characters: CharacterResponse[];
}

// this is for one chapter in the list from GET /story/:storyId/chapter (but no script)
export interface ChapterSummaryResponse {
  title: string; // the STORY title
  author: string;
  story_id: string;
  chapter_id: string;
  chapter_name: string; // CHAPTER title
}

// one chapter from GET /story/:storyId/chapter/:id, which includes its script
export interface ChapterResponse extends ChapterSummaryResponse {
  characters?: Record<string, CharacterResponse>; // keyed by name
  backgrounds?: Record<string, BackgroundResponse>; // keyed by name
  story: StoryJSON['story']; // would have no lines until the author saves a script
}

// from POST /story/:id/asset, where the uploaded picture is. anyone with the url can open it
export interface AssetResponse {
  url: string;
}
// one comment from GET /story/:storyId/comment
export interface CommentResponse {
  _id: string;
  authorId: string;
  author: { displayName: string } | null; // null if their account is gone
  text: string;
  editedAt: string | null;
  createdAt: string;
}

// structure of requests to backend

// one emotion in PATCH /story/:id. image must be a url POST /story/:id/asset gave this story
export interface EmotionRequest {
  emotion: string;
  image: string | null;
  portrait_x: number;
  portrait_y: number;
  zoom: number;
}

// one character in PATCH /story/:id, the backend finds characters by name so there's no id
export interface CharacterRequest {
  name: string;
  description: string | null;
  emotions: EmotionRequest[];
}

// one background in PATCH /story/:id. image must be a url POST /story/:id/asset gave this story
export interface BackgroundRequest {
  background: string;
  image: string | null;
  portrait_x: number;
  portrait_y: number;
  zoom: number;
}
