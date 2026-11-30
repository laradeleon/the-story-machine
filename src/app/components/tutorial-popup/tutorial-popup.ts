import { Component, output, viewChild } from '@angular/core';
import { ModalDialog } from '../../directives/modal-dialog';

@Component({
  imports: [ModalDialog],
  selector: 'app-tutorial-popup',
  styleUrl: './tutorial-popup.css',
  templateUrl: './tutorial-popup.html',
})
export class TutorialPopup {
  closed = output<void>(); // tells the writer the popup was closed (saved, cancelled or esc)

  private modal = viewChild.required(ModalDialog); // the popup, opened by the appModal directive

  tutorialText = ''; //the text of the tutorial
  tutorialImage = ''; //the image for the tutorial, if there is one

  //a long switch statement for each tutorial button
  changeTutorial(text: string) {
    switch (text) {
      case 'Metadata':
        // Load Metadata tutorial
        this.tutorialText =
          'Open the metadata popup, allowing you to input your story title, genres, and description!';
        this.tutorialImage = '';
        break;

      case 'Characters':
        // Load Characters tutorial
        this.tutorialText =
          'Open the characters popup, allowing you create new characters and their info!';
        this.tutorialImage = '/images/character.png';
        break;

      case 'Choice':
        // Load Choice tutorial
        this.tutorialText = 'Places 1 to 4 Choice tokens on your currently selected line!';
        this.tutorialImage = '';
        break;

      case 'Flag':
        // Load Flag tutorial
        this.tutorialText = 'Places a Flag token on your currently selected line!';
        this.tutorialImage = '';
        break;

      case 'Goto':
        // Load Goto tutorial
        this.tutorialText = 'Places a GoTo token on your currently selected line!';
        this.tutorialImage = '';
        break;

      case 'End':
        // Load End tutorial
        this.tutorialText = 'Places an END token on your currently selected line!';
        this.tutorialImage = '';
        break;

      case 'AST':
        // Load AST tutorial
        this.tutorialText = text;
        this.tutorialImage = '';
        break;

      case 'Preview':
        // Load Preview tutorial
        this.tutorialText = 'Opens your story with the Reader to see how it would look published!';
        this.tutorialImage = '';
        break;

      case 'Publish':
        // Load Publish tutorial
        this.tutorialText = 'Publishes your story for the whole site to read!';
        this.tutorialImage = '';
        break;

      case 'Save Draft':
        // Load Save Draft tutorial
        this.tutorialText = 'Saves a private draft of your story to work on later!';
        this.tutorialImage = '';
        break;

      default:
        this.tutorialText = 'something went wrong';
        this.tutorialImage = '';
        break;
    }
  }
}
