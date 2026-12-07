import { Component, input, output, signal } from '@angular/core';
import { allowedTypeNames, allowedTypes } from '../../services/writer/image.service';
import { ConfirmDialog } from '../confirm-dialog/confirm-dialog';
import {
  clampOffset,
  clampZoom,
  maxZoom,
  minZoom,
  numberFromBox,
  Placement,
  placementStyle,
} from '../../rules/placement';

// a picture area to drop, upload, move and zoom an image. keeps no data, the parent stores it
@Component({
  imports: [ConfirmDialog],
  selector: 'app-image-editor',
  styleUrl: './image-editor.css',
  templateUrl: './image-editor.html',
})
export class ImageEditor {
  imageUrl = input<string | null>(null); // the picture to show, null when there isn't one yet
  placement = input.required<Placement>(); // where the picture sits and how big it is
  altText = input<string>(''); // a description of the picture, for screen readers
  guide = input(false); // whether the see-through person guide can be shown (portraits only)
  guideVisible = input(true); // whether the guide is drawn now, held by the parent
  widescreen = input(false); // whether the area is the reader screen's 16:9 shape (backgrounds)
  busy = input(false); // true while the parent is uploading a picture, so nothing can be changed

  imageChosen = output<File>(); // a file was dropped or picked, the parent checks and reads it
  placementChanged = output<Placement>(); // the picture was moved, zoomed or typed in
  imageDeleted = output<void>(); // the delete was confirmed, the parent removes the picture

  // for the template, so the slider, file picker and hint match the rules they come from
  protected readonly minZoom = minZoom;
  protected readonly maxZoom = maxZoom;
  protected readonly acceptedTypes = allowedTypes.join(',');
  protected readonly acceptedTypeNames = allowedTypeNames;

  dragging = signal(false); // true while a file is dragged over the area
  confirmDeleteOpen = signal(false); // whether the "delete this image?" popup is showing

  // where a drag of the picture started: the pointer, the box size and the placement at that moment
  private panStart: {
    pointerX: number;
    pointerY: number;
    width: number;
    height: number;
    placement: Placement;
  } | null = null;

  pictureStyle(): string {
    return placementStyle(this.placement());
  }

  onDragOver(event: DragEvent) {
    event.preventDefault(); // lets the browser accept the drop
    this.dragging.set(true);
  }

  // clears the highlight, unless the pointer only moved onto a child of the area
  onDragLeave(event: DragEvent, area: HTMLElement) {
    const target = event.relatedTarget as Node | null;
    if (target && area.contains(target)) {
      return;
    }
    this.dragging.set(false);
  }

  // a file dropped on the area is passed up to the parent
  onDrop(event: DragEvent) {
    event.preventDefault();
    this.dragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file && !this.busy()) {
      this.imageChosen.emit(file);
    }
  }

  // passes the picked file up, clearing the input so the same file can be picked again
  onUpload(picker: HTMLInputElement) {
    const file = picker.files?.[0];
    picker.value = '';
    if (file) {
      this.imageChosen.emit(file);
    }
  }

  // remembers where a drag of the picture started
  onPointerDown(event: PointerEvent, area: HTMLElement) {
    if (!this.imageUrl() || this.busy()) {
      return;
    }
    this.panStart = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      width: area.clientWidth,
      height: area.clientHeight,
      placement: this.placement(),
    };
    area.setPointerCapture(event.pointerId); // keeps tracking the pointer even if it leaves the area
  }

  // moves the held picture by the distance the pointer moved
  onPointerMove(event: PointerEvent) {
    const start = this.panStart;
    if (!start) {
      return;
    }
    const x = ((event.clientX - start.pointerX) / start.width) * 100;
    const y = ((event.clientY - start.pointerY) / start.height) * 100;
    this.placementChanged.emit({
      ...start.placement,
      x: clampOffset(start.placement.x + x),
      y: clampOffset(start.placement.y + y),
    });
  }

  onPointerUp() {
    this.panStart = null;
  }

  // sets the zoom from the slider or box, ignoring non-numbers
  setZoom(value: string) {
    const zoom = numberFromBox(value);
    if (zoom === null) {
      return;
    }
    this.placementChanged.emit({ ...this.placement(), zoom: clampZoom(zoom) });
  }

  // sets Offset X or Y from its box, ignoring non-numbers
  setOffset(axis: 'x' | 'y', value: string) {
    const offset = numberFromBox(value);
    if (offset !== null) {
      this.placementChanged.emit({ ...this.placement(), [axis]: clampOffset(offset) });
    }
  }

  confirmDelete() {
    this.imageDeleted.emit();
  }
}
