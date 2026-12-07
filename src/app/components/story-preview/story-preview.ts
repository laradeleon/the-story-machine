import { Component, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { StoryDetails } from '../../../models/story-details';
import { DatePipe } from '@angular/common';

import { Router, RouterLink } from '@angular/router';
import { ReadingProgressService } from '../../services/stories/reading-progress.service';
import { AuthService } from '../../services/account/auth.service';
import { StoryService } from '../../services/stories/story.service';
import { apiReason } from '../../services/shared/api-errors';
import { WriterStateService } from '../../services/writer/writer-state.service';
import { CommentsPanel } from '../comments-panel/comments-panel';
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog';
import { ModalDialog } from '../../directives/modal-dialog';

@Component({
  imports: [DatePipe, RouterLink, CommentsPanel, ConfirmDialog, ModalDialog],
  selector: 'app-story-preview',
  styleUrl: './story-preview.css',
  templateUrl: './story-preview.html',
})
export class StoryPreview {
  story = input.required<StoryDetails>(); // passed in by landing page
  closed = output<void>(); // tells landing page it was closed
  deleted = output<void>(); // tells the page to reload its stories after the author deletes this one
  unpublished = output<void>(); // tells the page to reload its stories after the author unpublishes this one

  private modal = viewChild.required(ModalDialog); // the popup

  private progress = inject(ReadingProgressService);
  private router = inject(Router);
  private auth = inject(AuthService);
  private stories = inject(StoryService);
  private writer = inject(WriterStateService);

  // true if this reader started the story before and hasnt finished it
  protected hasProgress = computed(() => this.progress.get(this.story().story_id) !== null);

  // true when the signed in user wrote this story, so they get edit and delete
  protected isAuthor = computed(
    () => this.auth.isSignedIn() && this.auth.currentUser()._id === this.story().author_id,
  );

  // drafts are only shown on the author's own profile, and can't be read until they're published
  protected isDraft = computed(() => this.story().status === 'draft');

  protected commentsOpen = signal(false); // closed at first so the comments don't distract from the story

  protected deleting = signal(false); // while the delete is on its way to the backend
  protected deleteError = signal<string | null>(null); // why the last delete didn't work
  protected opening = signal(false); // while the story is being fetched for the writer page
  protected editError = signal<string | null>(null); // why the last edit didn't open
  protected confirmDeleteOpen = signal(false); // whether the "are you sure?" popup is open
  // names the story so the author can see it's the right one
  protected deleteMessage = computed(
    () => `${this.story().title} will be deleted. This can't be undone.`,
  );

  protected unpublishing = signal(false); // while the unpublish is on its way to the backend
  protected unpublishError = signal<string | null>(null); // why the last unpublish didn't work
  protected confirmUnpublishOpen = signal(false); // whether the "are you sure?" popup is open
  protected unpublishMessage = computed(
    () =>
      `${this.story().title} will be hidden from readers and moved to your drafts. You can publish it again from the writer.`,
  );

  // gets the saved story from the backend, puts it in the writer and opens the writer page
  protected async editStory() {
    this.opening.set(true);
    this.editError.set(null);
    try {
      const storyId = this.story().story_id;
      const saved = await this.stories.getSavedStory(storyId);
      await this.writer.openSavedStory(storyId, saved);
      await this.router.navigate(['/write', storyId]);
    } catch (error) {
      this.editError.set(`This story couldn't be opened. ${apiReason(error)}`);
    } finally {
      this.opening.set(false);
    }
  }

  // runs once the author confirms in the popup, deletes the story and closes the preview
  protected async deleteStory() {
    this.deleting.set(true);
    this.deleteError.set(null);
    try {
      await this.stories.deleteStory(this.story().story_id);
      this.progress.clear(this.story().story_id); // nothing left to continue reading
      this.deleted.emit();
      this.modal().close();
    } catch (error) {
      this.deleteError.set(`This story couldn't be deleted. ${apiReason(error)}`);
    } finally {
      this.deleting.set(false);
    }
  }

  // runs once the author confirms in the popup, turns the story back into a draft and closes the preview.
  // the backend hides drafts from everyone but the author, so it leaves the home page too
  protected async unpublishStory() {
    this.unpublishing.set(true);
    this.unpublishError.set(null);
    try {
      await this.stories.updateStory(this.story().story_id, { status: 'draft' });
      this.unpublished.emit();
      this.modal().close();
    } catch (error) {
      this.unpublishError.set(`This story couldn't be unpublished. ${apiReason(error)}`);
    } finally {
      this.unpublishing.set(false);
    }
  }

  // forgets where they were in the story (including the choices they made) and opens it from the first page
  protected startOver() {
    this.progress.clear(this.story().story_id);
    this.router.navigate(['/read', this.story().story_id]);
  }
}
