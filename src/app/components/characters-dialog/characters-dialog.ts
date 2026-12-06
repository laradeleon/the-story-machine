import {
  Component,
  computed,
  inject,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ModalDialog } from '../../directives/modal-dialog';
import { Character, Emotion } from '../../../models/story';
import { apiReason } from '../../services/shared/api-errors';
import { ImageService } from '../../services/writer/image.service';
import { WriterStateService } from '../../services/writer/writer-state.service';
import { ImageEditor } from '../image-editor/image-editor';
import { Placement } from '../../rules/placement';
import { ImageThumbnail } from '../image-thumbnail/image-thumbnail';
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog';
import {
  characterProblems,
  duplicatedKeys,
  nameKey,
  newCharacter,
  newEmotion,
  placementFields,
  placementOf,
  updateCharacter,
  updateEmotion,
} from '../../rules/characters-rules';

// the Characters popup: the character list, the selected character, and the selected emotion's picture
@Component({
  imports: [ModalDialog, ImageEditor, ImageThumbnail, ConfirmDialog],
  selector: 'app-characters-dialog',
  styleUrls: ['../../styles/columns-dialog.css', './characters-dialog.css'],
  templateUrl: './characters-dialog.html',
})
export class CharactersDialog {
  closed = output<void>();

  protected state = inject(WriterStateService);
  private images = inject(ImageService);

  private modal = viewChild.required(ModalDialog);

  protected readonly nameKey = nameKey;

  selectedCharacterId = signal<string | null>(null);
  selectedEmotionId = signal<string | null>(null);
  outlineVisible = signal(true); // the see-through person guide over the picture
  confirming = signal<'character' | 'emotion' | null>(null); // which delete popup is showing

  // cleared whenever the characters or the selection change
  error = linkedSignal({
    source: () => [this.state.characters(), this.selectedCharacterId(), this.selectedEmotionId()],
    computation: (): string | null => null,
  });

  selectedCharacter = computed(
    () => this.state.characters().find((c) => c.id === this.selectedCharacterId()) ?? null,
  );
  selectedEmotion = computed(
    () => this.selectedCharacter()?.emotions.find((e) => e.id === this.selectedEmotionId()) ?? null,
  );
  // null unless both a character and an emotion are selected
  private selectedIds = computed(() => {
    const character = this.selectedCharacter();
    const emotion = this.selectedEmotion();
    return character && emotion ? { characterId: character.id, emotionId: emotion.id } : null;
  });
  selectedPlacement = computed(() => placementOf(this.selectedEmotion() ?? undefined));
  selectedUploading = computed(() => {
    const emotion = this.selectedEmotion();
    return !!emotion && this.state.uploading().has(emotion.id);
  });

  duplicateCharacterNames = computed(() =>
    duplicatedKeys(this.state.characters().map((character) => character.name)),
  );

  // duplicate emotion names in the selected character
  duplicateEmotionKeys = computed(() =>
    duplicatedKeys(this.selectedCharacter()?.emotions.map((e) => e.emotion) ?? []),
  );

  problems = computed(() =>
    characterProblems(this.state.characters(), this.duplicateCharacterNames()),
  );

  hasProblems = computed(() => this.problems().length > 0);

  // adds "Character N" and selects it
  addCharacter() {
    const character = newCharacter(this.state.characters());
    this.state.characters.update((list) => [...list, character]);
    this.selectCharacter(character.id);
  }

  renameCharacter(id: string, name: string) {
    this.changeCharacter(id, (character) => ({ ...character, name }));
  }

  setDescription(id: string, description: string) {
    this.changeCharacter(id, (character) => ({ ...character, description }));
  }

  // removes the selected character and its pictures, once confirmed
  removeSelectedCharacter() {
    const id = this.selectedCharacterId();
    if (id) {
      this.state.removeCharacter(id);
      this.selectCharacter(null);
    }
  }

  // removes the selected emotion and its picture, once confirmed
  removeSelectedEmotion() {
    const ids = this.selectedIds();
    if (ids) {
      this.state.removeEmotion(ids.characterId, ids.emotionId);
      this.selectedEmotionId.set(null);
    }
  }

  // selects a character (null clears the selection) and clears the emotion
  selectCharacter(id: string | null) {
    this.selectedCharacterId.set(id);
    this.selectedEmotionId.set(null);
  }

  // adds "Emotion N" to the selected character and selects it
  addEmotion() {
    const character = this.selectedCharacter();
    if (!character) {
      return;
    }

    const emotion = newEmotion(character.emotions);
    this.changeCharacter(character.id, (c) => ({ ...c, emotions: [...c.emotions, emotion] }));
    this.selectedEmotionId.set(emotion.id);
  }

  renameEmotion(name: string) {
    this.updateSelectedEmotion((e) => ({ ...e, emotion: name }));
  }

  selectEmotion(id: string) {
    this.selectedEmotionId.set(id);
  }

  imageUrlOf(emotion?: Emotion): string | null {
    return emotion?.image_url ?? null;
  }

  // converts and uploads the file, then puts it on the selected emotion, giving back false if it can't
  async setImageFromFile(file: File | null): Promise<boolean> {
    const ids = this.selectedIds();
    if (!ids || !file || this.selectedUploading()) {
      return false;
    }

    // read before converting, the open story may change meanwhile
    const storyId = this.state.storyId();
    let picture: Blob;
    try {
      picture = await this.images.prepareImage(file);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'Could not read the image.');
      return false;
    }
    try {
      return await this.state.setEmotionImage(storyId, ids.characterId, ids.emotionId, picture);
    } catch (err) {
      this.error.set(`Couldn't upload the picture: ${apiReason(err)}`);
      return false;
    }
  }

  // ignored while uploading, the new picture would reset it
  setPlacement(placement: Placement) {
    if (!this.selectedUploading()) {
      this.updateSelectedEmotion((e) => ({ ...e, ...placementFields(placement) }));
    }
  }

  // removes the selected emotion's picture, keeping the emotion. ignored while uploading
  deleteImage() {
    const ids = this.selectedIds();
    if (ids && !this.selectedUploading()) {
      this.state.removeEmotionImage(ids.characterId, ids.emotionId);
    }
  }

  // stops Esc closing the popup while there are problems or a picture is uploading
  onCancel(event: Event) {
    if (this.blockClose()) {
      event.preventDefault();
    }
  }

  // closes the popup unless there are problems or a picture is uploading
  close() {
    if (!this.blockClose()) {
      this.modal().close();
    }
  }

  // shows why the popup can't close yet, giving back true if it can't
  private blockClose(): boolean {
    if (this.hasProblems()) {
      this.showProblem();
      return true;
    }
    // an upload failing after closing would have nowhere to show its error
    if (this.state.uploading().size > 0) {
      this.error.set('Wait for the picture to finish uploading before closing.');
      return true;
    }
    return false;
  }

  // changes the selected emotion, if there is one
  private updateSelectedEmotion(change: (emotion: Emotion) => Emotion) {
    const ids = this.selectedIds();
    if (ids) {
      this.state.characters.update((characters) =>
        updateEmotion(characters, ids.characterId, ids.emotionId, change),
      );
    }
  }

  private changeCharacter(id: string, change: (character: Character) => Character) {
    this.state.characters.update((characters) => updateCharacter(characters, id, change));
  }

  private showProblem() {
    this.error.set('Fix the problems above before closing.');
  }
}
