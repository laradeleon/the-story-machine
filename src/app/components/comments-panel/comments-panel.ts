import { formatDate } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { CommentPage, StoryComment } from '../../../models/comment';
import { AuthService } from '../../services/account/auth.service';
import { apiReason } from '../../services/shared/api-errors';
import {
  CommentService,
  FIRST_PAGE,
  MAX_COMMENT_LENGTH,
} from '../../services/stories/comment.service';
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog';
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
  imports: [ConfirmDialog, SignInPopup],
  selector: 'app-comments-panel',
  styleUrl: './comments-panel.css',
  templateUrl: './comments-panel.html',
})
export class CommentsPanel {
  storyId = input.required<string>();

  private commentService = inject(CommentService);
  private auth = inject(AuthService);
  protected isSignedIn = this.auth.isSignedIn; // guests can read comments but not post
  protected showSignIn = signal(false);

  protected readonly maxLength = MAX_COMMENT_LENGTH;
  protected readonly postedTime = postedTime;

  protected readonly firstPage = FIRST_PAGE;
  protected page = signal(FIRST_PAGE);
  private changeCount = signal(0); // goes up after each post or delete
  // whenever this is incremented, it reloads the comments again so the new one shows (or the deleted one is gone)

  protected comments = resource({
    params: () => ({ storyId: this.storyId(), page: this.page(), changes: this.changeCount() }),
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
        this.changeCount.update((count) => count + 1);
      } catch (error) {
        this.postError.set(`Your comment couldn't be posted. ${apiReason(error)}`);
      } finally {
        this.posting.set(false);
      }
    }
  }

  // only the person who posted a comment can edit or delete it
  protected isOwn(comment: StoryComment) {
    return this.isSignedIn() && comment.authorId === this.auth.currentUser()._id;
  }

  protected editing = signal<StoryComment | null>(null); // the comment being edited
  protected editText = signal(''); // whats typed in the edit box
  protected saving = signal(false); // while the edit is on its way to backend
  protected editError = signal<string | null>(null);

  // can't save an empty comment, or one that wasn't changed
  protected canSave = computed(() => {
    const text = this.editText().trim();
    return text !== '' && text !== this.editing()?.text && !this.saving();
  });

  // opens the edit box with what the comment says now
  protected startEdit(comment: StoryComment) {
    this.editing.set(comment);
    this.editText.set(comment.text);
    this.editError.set(null);
  }

  protected cancelEdit() {
    this.editing.set(null);
    this.editError.set(null);
  }

  protected async saveEdit() {
    const comment = this.editing();
    // the button is disabled for these anyway, this is in case the form gets sent some other way
    if (comment && this.canSave()) {
      this.saving.set(true);
      this.editError.set(null);
      try {
        const saved = await this.commentService.updateComment(
          this.storyId(),
          comment.comment_id,
          this.editText().trim(),
        );
        // just swap the edited comment in instead of loading the page again since the comment just stays where it was
        this.replaceComment({ ...comment, ...saved });
        this.editing.set(null);
      } catch (error) {
        this.editError.set(`Your changes couldn't be saved. ${apiReason(error)}`);
      } finally {
        this.saving.set(false);
      }
    }
  }

  // puts the edited comment in place of the old one in the comments on screen
  private replaceComment(updated: StoryComment) {
    this.shown.update((current) => {
      let next = current;
      if (current) {
        next = {
          ...current,
          comments: current.comments.map((comment) => {
            let kept = comment;
            if (comment.comment_id === updated.comment_id) {
              kept = updated;
            }
            return kept;
          }),
        };
      }
      return next;
    });
  }

  protected confirmingDelete = signal<StoryComment | null>(null); // the comment the "are you sure?" popup is for
  protected deleting = signal(false); // while the delete is on its way to backend
  protected deleteError = signal<string | null>(null);

  // runs once user confirms in the popup
  protected async deleteComment(comment: StoryComment) {
    this.deleting.set(true);
    this.deleteError.set(null);
    try {
      await this.commentService.deleteComment(this.storyId(), comment.comment_id);
      if (this.editing()?.comment_id === comment.comment_id) {
        this.editing.set(null); // nothing left to edit
      }
      // special case where the comment we're deleting was the ONLY comment on a later page
      // that page is empty now so go back one
      const onlyCommentOnPage = this.shown()?.comments.length === 1;
      if (onlyCommentOnPage && this.page() > FIRST_PAGE) {
        this.page.update((page) => page - 1);
      }
      this.changeCount.update((count) => count + 1);
    } catch (error) {
      this.deleteError.set(`Your comment couldn't be deleted. ${apiReason(error)}`);
    } finally {
      this.deleting.set(false);
    }
  }
}
