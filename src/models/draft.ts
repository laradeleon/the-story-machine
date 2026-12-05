import { StoryMetadata } from './story-metadata';
import { Background, Character } from './story';

// the writer's work on one story, saved together in IndexedDB under its story_id
export interface Draft {
  story_id: string; // which story this is. the key the draft is saved under
  script: string | null; // the editor text, null until the writer has typed anything
  metadata: StoryMetadata; // from the metadata popup
  characters: Character[]; // from the characters popup, portraits included
  backgrounds?: Background[]; // from the backgrounds popup, pictures included. missing in older drafts
  // urls of uploaded pictures the story stopped using, deleted from Azure on the next Save Draft or Publish.
  // missing in drafts saved before pictures were uploaded
  removed_urls?: string[];
  updated_at: number; // when it was last saved, in ms since 1970 (from Date.now())
}
