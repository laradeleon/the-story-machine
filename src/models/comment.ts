// a comment on a story, as the comments panel shows it
export interface StoryComment {
  comment_id: string;
  displayName: string;
  username: string | null; // null if it couldn't be found, then only the display name shows (which backend sends with comment)
  text: string;
  createdAt: string;
}

// one page of a story's comments, newest first
export interface CommentPage {
  comments: StoryComment[];
  total: number; // across every page, not just this one
  totalPages: number;
}
