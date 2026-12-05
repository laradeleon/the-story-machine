import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { APIResponse, CommentResponse, PaginatedAPIResponse } from '../../../models/api';
import { CommentPage, StoryComment } from '../../../models/comment';
import { ProfileService } from '../account/profile.service';

// the backend counts pages from 1
export const FIRST_PAGE = 1;

// how many comments are shown at once
export const COMMENTS_PER_PAGE = 5;

// the longest comment backend takes
export const MAX_COMMENT_LENGTH = 1000;

@Injectable({ providedIn: 'root' })
export class CommentService {
  private http = inject(HttpClient);
  private profiles = inject(ProfileService);

  private commentsURL(storyId: string) {
    return `/api/v1/story/${storyId}/comment`;
  }

  // gets one page of a story's comments, newest first
  async getComments(storyId: string, page: number): Promise<CommentPage> {
    const response = await firstValueFrom(
      this.http.get<PaginatedAPIResponse<CommentResponse>>(this.commentsURL(storyId), {
        params: { page, limit: COMMENTS_PER_PAGE },
      }),
    );
    const usernames = await this.getUsernames(response.data);

    return {
      comments: response.data.map((comment) => ({
        comment_id: comment._id,
        authorId: comment.authorId,
        displayName: comment.author?.displayName ?? 'Unknown user',
        username: usernames.get(comment.authorId) ?? null,
        text: comment.text,
        editedAt: comment.editedAt,
        createdAt: comment.createdAt,
      })),
      total: response.meta.total,
      totalPages: response.meta.totalPages,
    };
  }

  // posts a comment as the signed in user
  async postComment(storyId: string, text: string) {
    await firstValueFrom(this.http.post(this.commentsURL(storyId), { text }));
  }

  // changes the text of one of the signed in user's own comments
  // gives back the saved text and when it was edited, so the panel can show it without loading the page again
  async updateComment(
    storyId: string,
    commentId: string,
    text: string,
  ): Promise<Pick<StoryComment, 'text' | 'editedAt'>> {
    const response = await firstValueFrom(
      this.http.patch<APIResponse<CommentResponse>>(`${this.commentsURL(storyId)}/${commentId}`, {
        text,
      }),
    );
    return { text: response.data.text, editedAt: response.data.editedAt };
  }

  // deletes one of the signed in user's own comments
  async deleteComment(storyId: string, commentId: string) {
    await firstValueFrom(this.http.delete(`${this.commentsURL(storyId)}/${commentId}`));
  }

  // backend only gives display names with comments
  // get usernames from each person's profile
  private async getUsernames(comments: CommentResponse[]) {
    const usernames = new Map<string, string>();
    const authorIds = new Set(comments.map((comment) => comment.authorId)); // a set so users are only looked up once for their username

    await Promise.all(
      Array.from(authorIds, async (authorId) => {
        try {
          const profile = await this.profiles.getPublicProfile(authorId);
          if (profile) {
            usernames.set(authorId, profile.username);
          }
        } catch (error) {
          // a missing username shouldnt stop the comments from showing so just show their display name
          console.error(`Couldn't get the username for user ${authorId}`, error);
        }
      }),
    );
    return usernames;
  }
}
