// the rules for characters and their emotions, with no Angular so they can be tested on their own
import { CharacterRequest, CharacterResponse, EmotionResponse } from '../../models/api';
import { AssetRef } from '../../models/asset';
import { Character, Emotion } from '../../models/story';
import { defaultPlacement, Placement } from './placement';

export function newId(): string {
  return crypto.randomUUID();
}

export function nameKey(name: string): string {
  return name.trim().toLowerCase();
}

// the nameKeys that appear more than once
export function duplicatedKeys(names: string[]): Set<string> {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const name of names) {
    const key = nameKey(name);
    if (seen.has(key)) {
      duplicates.add(key);
    }
    seen.add(key);
  }
  return duplicates;
}

// the first free name, e.g. "Character 2" when "Character 1" and "Character 3" exist
export function nextName(prefix: string, existing: string[]): string {
  const taken = new Set(existing.map(nameKey));
  let number = 1;
  while (taken.has(nameKey(`${prefix} ${number}`))) {
    number++;
  }
  return `${prefix} ${number}`;
}

// an emotion's portrait_x, portrait_y and zoom as the image editor's placement
export function placementOf(emotion?: Emotion): Placement {
  if (!emotion) {
    return { ...defaultPlacement };
  }
  return { x: emotion.portrait_x, y: emotion.portrait_y, zoom: emotion.zoom };
}

export function placementFields(placement: Placement) {
  return { portrait_x: placement.x, portrait_y: placement.y, zoom: placement.zoom };
}

// a new character called "Character 1", "Character 2", ...
export function newCharacter(characters: Character[]): Character {
  return {
    id: newId(),
    name: nextName(
      'Character',
      characters.map((c) => c.name),
    ),
    description: '',
    emotions: [],
  };
}

// a new emotion called "Emotion 1", "Emotion 2", ... with no picture
export function newEmotion(emotions: Emotion[]): Emotion {
  return {
    id: newId(),
    emotion: nextName(
      'Emotion',
      emotions.map((e) => e.emotion),
    ),
    image: null,
    ...placementFields(defaultPlacement),
  };
}

// ---- changes: each gives back a new list so signals notice, an unknown id changes nothing

export function updateCharacter(
  characters: Character[],
  id: string,
  change: (character: Character) => Character,
): Character[] {
  return characters.map((c) => (c.id === id ? change(c) : c));
}

// changes one emotion of one character
export function updateEmotion(
  characters: Character[],
  characterId: string,
  emotionId: string,
  change: (emotion: Emotion) => Emotion,
): Character[] {
  return updateCharacter(characters, characterId, (character) => ({
    ...character,
    emotions: character.emotions.map((e) => (e.id === emotionId ? change(e) : e)),
  }));
}

export function removeCharacter(characters: Character[], id: string): Character[] {
  return characters.filter((c) => c.id !== id);
}

// takes an emotion out of a character
export function removeEmotion(
  characters: Character[],
  characterId: string,
  emotionId: string,
): Character[] {
  return updateCharacter(characters, characterId, (character) => ({
    ...character,
    emotions: character.emotions.filter((e) => e.id !== emotionId),
  }));
}

// gives the picture its Azure url wherever it's used
export function setImageUrl(characters: Character[], assetId: string, url: string): Character[] {
  return characters.map((character) => ({
    ...character,
    emotions: character.emotions.map((e) =>
      e.image?.asset_id === assetId ? { ...e, image: { asset_id: assetId, url } } : e,
    ),
  }));
}

// ---- reading the list

export function findEmotion(
  characters: Character[],
  characterId: string,
  emotionId: string,
): Emotion | null {
  const character = characters.find((c) => c.id === characterId);
  return character?.emotions.find((e) => e.id === emotionId) ?? null;
}

// every picture the characters use
export function imagesOf(characters: Character[]): AssetRef[] {
  return characters.flatMap((character) =>
    character.emotions.flatMap((emotion) => (emotion.image ? [emotion.image] : [])),
  );
}

// the emotion a dialogue line shows: the one named by portrait, or for "default" the first with a picture
export function portrait_of(
  characters: Character[],
  name: string,
  portrait: string,
): Emotion | null {
  const character = characters.find((c) => name_key(c.name) === name_key(name));
  const with_picture = character?.emotions.filter((e) => e.image) ?? [];
  const named = with_picture.find((e) => name_key(e.emotion) === name_key(portrait));
  if (named) {
    return named;
  }
  return name_key(portrait) === DEFAULT_EMOTION ? (with_picture[0] ?? null) : null;
}

// ---- sending to the backend

// the characters as PATCH /story/:id takes them. names are trimmed because the backend trims
// them too, and the script's dialogue has to match them exactly.
// blank or repeated names get a 400, characterProblems stops the popup closing with those.
// what changes once the backend has emotions:
// - id: stays out, the backend finds characters by name and emotions by their emotion name
// - description: no change, '' is sent as null like the story JSON docs
// - image: becomes the Azure url, waiting for any picture still only stored locally (no url yet)
// - portrait_x, portrait_y, zoom: sent as they are, the backend only allows null for now
// - "default": stays out, the backend adds it to every character itself
export function toCharacterRequests(characters: Character[]): CharacterRequest[] {
  return characters.map((character) => ({
    name: character.name.trim(),
    description: character.description.trim() || null,
    emotions: character.emotions.map((e) => ({ emotion: e.emotion.trim() })),
  }));
}

// ---- getting from the backend

// the emotion the backend adds to every character
export const DEFAULT_EMOTION = 'default';

// the characters from GET /story/:id as the popup holds them, the reverse of toCharacterRequests.
// the backend has no ids or pictures yet, so a character or emotion with the same name in existing
// keeps its id, picture and placement. "default" is left out unless the writer made it themselves
export function fromCharacterResponses(
  responses: CharacterResponse[],
  existing: Character[] = [],
): Character[] {
  return responses.map((response) => {
    const old = existing.find((c) => nameKey(c.name) === nameKey(response.name));
    const oldEmotions = old?.emotions ?? [];
    return {
      id: old?.id ?? newId(),
      name: response.name,
      description: response.description ?? '',
      emotions: response.emotions
        .filter(
          (e) =>
            nameKey(e.emotion) !== DEFAULT_EMOTION ||
            oldEmotions.some((o) => nameKey(o.emotion) === DEFAULT_EMOTION),
        )
        .map((e) => fromEmotionResponse(e, oldEmotions)),
    };
  });
}

// one emotion from the backend, keeping the matching old emotion's id, picture and placement
function fromEmotionResponse(response: EmotionResponse, existing: Emotion[]): Emotion {
  const old = existing.find((e) => nameKey(e.emotion) === nameKey(response.emotion));
  if (old) {
    return { ...old, emotion: response.emotion };
  }
  return {
    id: newId(),
    emotion: response.emotion,
    image: null,
    ...placementFields(defaultPlacement),
    portrait_x: response.portrait_x ?? defaultPlacement.x,
    portrait_y: response.portrait_y ?? defaultPlacement.y,
  };
}

// the problems that stop the popup closing
export function characterProblems(
  characters: Character[],
  duplicateNames: ReadonlySet<string> = duplicatedKeys(characters.map((c) => c.name)),
): string[] {
  const messages: string[] = [];

  if (characters.some((character) => nameKey(character.name) === '')) {
    messages.push('A character has no name.');
  }
  if (duplicateNames.size > 0) {
    messages.push('Two or more characters share a name.');
  }
  if (
    characters.some((character) => {
      const names = character.emotions.map((emotion) => emotion.emotion);
      return names.some((name) => nameKey(name) === '') || duplicatedKeys(names).size > 0;
    })
  ) {
    messages.push('An emotion has no name, or a character has two emotions with the same name.');
  }
  return messages;
}

// TODO: return the characters the lexer won't allow in an emotion name, once that rule is decided
export function unapprovedCharacters(name: string): string[] {
  void name;
  return [];
}
