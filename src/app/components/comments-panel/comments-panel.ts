import { formatDate } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { CommentPage } from '../../../models/comment';
import { AuthService } from '../../services/account/auth.service';
import { apiReason } from '../../services/shared/api-errors';
import {
  CommentService,
  FIRST_PAGE,
  MAX_COMMENT_LENGTH,
} from '../../services/stories/comment.service';
import { SignInPopup } from '../sign-in-popup/sign-in-popup';

export const MS_PER_MINUTE = 60 * 1000;
export const MINUTES_PER_HOUR = 60;
export const HOURS_PER_DAY = 24;

// how comments that are a day older or more show when they were posted
// like Dec 3, 2026, 3:00 PM
const POSTED_DATE_FORMAT = 'MMM d, y, h:mm a';
const POSTED_DATE_LOCALE = 'en-US';

// when a comment was posted
// show minutes for the first hour, hours for the first day, then the date and time
export function postedTime(createdAt: string): string {
  const minutesAgo = Math.floor((Date.now() - Date.parse(createdAt)) / MS_PER_MINUTE);
  const hoursAgo = Math.floor(minutesAgo / MINUTES_PER_HOUR);

  let label: string;
  if (minutesAgo < 1) {
    label = 'just now'; // "0 min ago" is weird
  } else if (minutesAgo < MINUTES_PER_HOUR) {
    label = `${minutesAgo} min ago`;
  } else if (hoursAgo < HOURS_PER_DAY) {
    label = `${hoursAgo}h ago`;
  } else {
    label = formatDate(createdAt, POSTED_DATE_FORMAT, POSTED_DATE_LOCALE);
  }
  return label;
}

// a story's comments section
// has a box to write in and shows on the right of the story's popup
@Component({
  imports: [SignInPopup],
  selector: 'app-comments-panel',
  styleUrl: './comments-panel.css',
  templateUrl: './comments-panel.html',
})
export class CommentsPanel {
  storyId = input.required<string>();

  private commentService = inject(CommentService);
  protected isSignedIn = inject(AuthService).isSignedIn; // guests can read comments but not post
  protected showSignIn = signal(false);

  protected readonly maxLength = MAX_COMMENT_LENGTH;
  protected readonly postedTime = postedTime;

  protected readonly firstPage = FIRST_PAGE;
  protected page = signal(FIRST_PAGE);
  private postedCount = signal(0); // goes up after each post
  // whenever this is incremented, it reloads the comments again so the newly posted one shows

  protected comments = resource({
    params: () => ({ storyId: this.storyId(), page: this.page(), posted: this.postedCount() }),
    loader: ({ params }) => this.commentService.getComments(params.storyId, params.page),
  });

  // the comments on screen
  // keeps the old page up while the next one loads so the panel doesn't flicker
  protected shown = linkedSignal<CommentPage | null, CommentPage | null>({
    source: () => {
      let loaded: CommentPage | null = null;
      if (this.comments.hasValue()) {
        loaded = this.comments.value();
      }
      return loaded;
    },
    computation: (loaded, previous) => loaded ?? previous?.value ?? null,
  });

  protected text = signal(''); // whats typed in the box
  protected posting = signal(false); // while the comment is on its way to our backend
  protected postError = signal<string | null>(null); // why the last comment didn't post

  protected canPost = computed(() => this.text().trim() !== '' && !this.posting());

  protected async post() {
    // the button is disabled for these anyway, this is in case the form gets sent some other way
    if (this.canPost()) {
      this.posting.set(true);
      this.postError.set(null);
      try {
        await this.commentService.postComment(this.storyId(), this.text().trim());
        this.text.set('');
        // newest comments come first so go back to the first page to show it
        this.page.set(FIRST_PAGE);
        this.postedCount.update((count) => count + 1);
      } catch (error) {
        this.postError.set(`Your comment couldn't be posted. ${apiReason(error)}`);
      } finally {
        this.posting.set(false);
      }
    }
  }
}
