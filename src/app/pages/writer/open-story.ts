import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { WriterStateService } from '../../services/writer/writer-state.service';

// opens the story in the url (/write/:storyId) before the writer page and its editor are made.
// the route always has a storyId, so it's never null
export const openStoryFromUrl: ResolveFn<void> = (route) =>
  inject(WriterStateService).openStory(route.paramMap.get('storyId')!);
