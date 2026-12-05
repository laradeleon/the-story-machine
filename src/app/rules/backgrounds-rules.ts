// the rules for backgrounds, with no Angular so they can be tested on their own
import { BackgroundRequest, BackgroundResponse } from '../../models/api';
import { Background } from '../../models/story';
import {
  duplicatedKeys,
  fromPictureResponse,
  nameKey,
  newId,
  nextName,
  placementFields,
} from './characters-rules';
import { defaultPlacement } from './placement';

// a new background called "Background 1", "Background 2", ... with no picture
export function newBackground(backgrounds: Background[]): Background {
  return {
    id: newId(),
    background: nextName(
      'Background',
      backgrounds.map((b) => b.background),
    ),
    image_url: null,
    ...placementFields(defaultPlacement),
  };
}

// backgrounds from a saved draft, with any missing picture or placement filled in, so a draft
// from an older build can't give placementStyle undefined
export function fromSavedBackgrounds(backgrounds: Partial<Background>[]): Background[] {
  return backgrounds.map((saved) => ({
    id: saved.id ?? newId(),
    background: saved.background ?? '',
    image_url: saved.image_url ?? null,
    portrait_x: saved.portrait_x ?? defaultPlacement.x,
    portrait_y: saved.portrait_y ?? defaultPlacement.y,
    zoom: saved.zoom ?? defaultPlacement.zoom,
  }));
}

// ---- changes: each gives back a new list so signals notice, an unknown id changes nothing

export function updateBackground(
  backgrounds: Background[],
  id: string,
  change: (background: Background) => Background,
): Background[] {
  return backgrounds.map((b) => (b.id === id ? change(b) : b));
}

export function removeBackground(backgrounds: Background[], id: string): Background[] {
  return backgrounds.filter((b) => b.id !== id);
}

// ---- reading the list

export function findBackground(backgrounds: Background[], id: string): Background | null {
  return backgrounds.find((b) => b.id === id) ?? null;
}

// the url of every picture the backgrounds use
export function backgroundUrlsOf(backgrounds: Background[]): string[] {
  return backgrounds.flatMap((b) => (b.image_url ? [b.image_url] : []));
}

// the background a "background:" line shows, matched by name ignoring case and spaces. null if
// there's no background by that name or it has no picture
export function backgroundOf(backgrounds: Background[], name: string): Background | null {
  return backgrounds.find((b) => b.image_url && nameKey(b.background) === nameKey(name)) ?? null;
}

// ---- sending to the backend

// the backgrounds as PATCH /story/:id takes them. names are trimmed like the backend does, since
// it checks background lines against them exactly
export function toBackgroundRequests(backgrounds: Background[]): BackgroundRequest[] {
  return backgrounds.map((b) => ({
    background: b.background.trim(),
    image: b.image_url,
    portrait_x: b.portrait_x,
    portrait_y: b.portrait_y,
    zoom: b.zoom,
  }));
}

// ---- getting from the backend

// the backgrounds from the backend as the reader holds them, the reverse of toBackgroundRequests
export function fromBackgroundResponses(responses: BackgroundResponse[]): Background[] {
  return responses.map((response) => ({
    id: newId(),
    background: response.background,
    ...fromPictureResponse(response),
  }));
}

// the problems that stop the popup closing
export function backgroundProblems(
  backgrounds: Background[],
  duplicateNames: ReadonlySet<string> = duplicatedKeys(backgrounds.map((b) => b.background)),
): string[] {
  const messages: string[] = [];
  if (backgrounds.some((b) => nameKey(b.background) === '')) {
    messages.push('A background has no name.');
  }
  if (duplicateNames.size > 0) {
    messages.push('Two or more backgrounds share a name.');
  }
  return messages;
}
