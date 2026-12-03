import {
  afterNextRender,
  booleanAttribute,
  Directive,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core';

// shared popup behaviour, put appModal on a <dialog> to:
// - open it as a modal (blurred background, esc to close) as soon as it's on the page
// - get a (closed) event however it's closed (esc, a close button, after saving...)
// - close it from the template with a reference: <dialog appModal #modal="appModal"> ... modal.close()
// - add closeOnBackdrop to also close it when the background around it is clicked
@Directive({
  selector: 'dialog[appModal]',
  exportAs: 'appModal',
  host: {
    '(close)': 'closed.emit()', // the <dialog> element's own close event
    '(mousedown)': 'rememberPressStarted($event)',
    '(click)': 'closeOnBackdropClick($event)',
  },
})
export class ModalDialog {
  // off by default so popups with unsaved changes (like characters) arent lost when we click out
  closeOnBackdrop = input(false, { transform: booleanAttribute });
  closed = output<void>();

  private dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef); // the <dialog> it's on
  private pressStartedOutside = false; // whether the mouse was pressed down outside the popup

  constructor() {
    afterNextRender(() => this.dialog.nativeElement.showModal());
  }

  close() {
    this.dialog.nativeElement.close(); // fires the close event, so (closed) is emitted too
  }

  // returns true if the mouse is outside the popup
  private isOutsidePopup(event: MouseEvent) {
    const popup = this.dialog.nativeElement.getBoundingClientRect();
    return (
      event.clientX < popup.left ||
      event.clientX > popup.right ||
      event.clientY < popup.top ||
      event.clientY > popup.bottom
    );
  }

  // remember where the click started so dragging out of the popup doesnt close it
  protected rememberPressStarted(event: MouseEvent) {
    this.pressStartedOutside = this.isOutsidePopup(event);
  }

  // closes the popup only when the click both started and ended on the background
  protected closeOnBackdropClick(event: MouseEvent) {
    if (!this.closeOnBackdrop()) {
      return;
    }
    const clickedBackdrop = event.target === this.dialog.nativeElement; // not a button or text inside the popup
    if (clickedBackdrop && this.pressStartedOutside && this.isOutsidePopup(event)) {
      this.close();
    }
  }
}
