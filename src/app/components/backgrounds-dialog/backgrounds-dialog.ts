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
import { Background } from '../../../models/story';
import { apiReason } from '../../services/shared/api-errors';
import { ImageService } from '../../services/writer/image.service';
import { WriterStateService } from '../../services/writer/writer-state.service';
import { ImageEditor } from '../image-editor/image-editor';
import { Placement } from '../../rules/placement';
import { ImageThumbnail } from '../image-thumbnail/image-thumbnail';
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog';
import {
  duplicatedKeys,
  nameKey,
  placementFields,
  placementOf,
} from '../../rules/characters-rules';
import { backgroundProblems, newBackground, updateBackground } from '../../rules/backgrounds-rules';

// the Backgrounds popup: the background list, and the selected background's name and picture
@Component({
  imports: [ModalDialog, ImageEditor, ImageThumbnail, ConfirmDialog],
  selector: 'app-backgrounds-dialog',
  styleUrls: ['../../styles/columns-dialog.css', './backgrounds-dialog.css'],
  templateUrl: './backgrounds-dialog.html',
})
export class BackgroundsDialog {
  closed = output<void>();

  protected state = inject(WriterStateService);
  private images = inject(ImageService);

  private modal = viewChild.required(ModalDialog);

  protected readonly nameKey = nameKey;

  selectedId = signal<string | null>(null);
  confirmingDelete = signal(false); // whether the "delete this background?" popup is showing

  // cleared whenever the backgrounds or the selection change
  error = linkedSignal({
    source: () => [this.state.backgrounds(), this.selectedId()],
    computation: (): string | null => null,
  });

  selected = computed(
    () => this.state.backgrounds().find((b) => b.id === this.selectedId()) ?? null,
  );
  selectedPlacement = computed(() => placementOf(this.selected() ?? undefined));
  selectedUploading = computed(() => {
    const background = this.selected();
    return !!background && this.state.uploading().has(background.id);
  });

  duplicateNames = computed(() =>
    duplicatedKeys(this.state.backgrounds().map((b) => b.background)),
  );

  problems = computed(() => backgroundProblems(this.state.backgrounds(), this.duplicateNames()));

  hasProblems = computed(() => this.problems().length > 0);

  // adds "Background N" and selects it
  addBackground() {
    const background = newBackground(this.state.backgrounds());
    this.state.backgrounds.update((list) => [...list, background]);
    this.selectedId.set(background.id);
  }

  select(id: string) {
    this.selectedId.set(id);
  }

  rename(name: string) {
    this.updateSelected((b) => ({ ...b, background: name }));
  }

  // removes the selected background and its picture, once confirmed
  removeSelected() {
    const id = this.selectedId();
    if (id) {
      this.state.removeBackground(id);
      this.selectedId.set(null);
    }
  }

  // converts and uploads the file, then puts it on the selected background, giving back false if it can't
  async setImageFromFile(file: File | null): Promise<boolean> {
    const id = this.selectedId();
    if (!this.selected() || !id || !file || this.selectedUploading()) {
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
      return await this.state.setBackgroundImage(storyId, id, picture);
    } catch (err) {
      this.error.set(`Couldn't upload the picture: ${apiReason(err)}`);
      return false;
    }
  }

  // ignored while uploading, the new picture would reset it
  setPlacement(placement: Placement) {
    if (!this.selectedUploading()) {
      this.updateSelected((b) => ({ ...b, ...placementFields(placement) }));
    }
  }

  // removes the selected background's picture, keeping the background. ignored while uploading
  deleteImage() {
    const id = this.selectedId();
    if (id && this.selected() && !this.selectedUploading()) {
      this.state.removeBackgroundImage(id);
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
      this.error.set('Fix the problems above before closing.');
      return true;
    }
    // an upload failing after closing would have nowhere to show its error
    if (this.state.uploading().size > 0) {
      this.error.set('Wait for the picture to finish uploading before closing.');
      return true;
    }
    return false;
  }

  // changes the selected background, if there is one
  private updateSelected(change: (background: Background) => Background) {
    const id = this.selectedId();
    if (id) {
      this.state.backgrounds.update((backgrounds) => updateBackground(backgrounds, id, change));
    }
  }
}
