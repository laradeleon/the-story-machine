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

  tutorialText: string[] = []; //the text for each image so that tutorialText[i] goes with tutorialImage[i]
  tutorialImage: string[] = []; //the image for the tutorial, if there is one
  imageIndex = 0; //the index of the current shown image
  maxIndex = 0; //the number of images in the tutorial page -1
  currentTopic = ''; //the topic being shown, so its button can be highlighted

  //a long switch statement for each tutorial button
  changeTutorial(text: string) {
    this.imageIndex = 0;
    this.currentTopic = text;
    switch (text) {
      case 'Metadata':
        // Load Metadata tutorial
        this.tutorialText = [
          'Open the metadata popup, allowing you to input your story title, genres, and description!',
        ];
        this.tutorialImage = ['/images/metadata-popup.png'];
        break;

      case 'Characters':
        // Load Characters tutorial
        this.tutorialText = [
          "Opens the characters popup. Everyone who speaks in your story needs to be added here, or Preview and Publish will say they aren't a character.",
          'Press Add character to make a new one. Their name, description and emotions are saved with your story.',
          'Pick a character on the left to change their name and description. The name has to match how they speak in your script, like Arthur: "Hello!"',
          'Press Add emotion to give a character an emotion. Name it, drop in a jpg or png (or press Upload), then use Zoom and Offset to fit the picture in the frame.',
        ];
        this.tutorialImage = [
          '/images/characters-popup.png',
          '/images/characters-add.png',
          '/images/characters-details.png',
          '/images/characters-emotion.png',
        ];
        break;

      case 'Enter & Exit':
        // load Enter & Exit tutorial
        this.tutorialText = [
          'Press Enter or Exit at the top to add a line like (enter Blue) or (exit Blue) where your cursor is. Enter brings that character on screen and Exit takes them off. The name has to match one of your characters, and they need a picture in Characters to show up.',
          "Everyone on screen stands side by side, in the order they came on. Whoever is talking stays bright and everyone else goes grey, so readers can tell who's speaking. A character who talks without an enter line comes on by themselves.",
          'After (exit Blue), only Red is left on screen. Up to 3 characters fit at once. If a 4th comes on, the one who has been on screen the longest is taken off to make room.',
        ];
        this.tutorialImage = [
          '/images/enter-exit-script.png',
          '/images/enter-exit-talking.jpg',
          '/images/enter-exit-gone.jpg',
        ];
        break;

      case 'Backgrounds':
        // load backgrounds tutorial
        this.tutorialText = [
          'Press Backgrounds at the top to open the backgrounds popup. Press Add background, give it a short name like Castle, then drop in a picture (or press Upload). Use the Zoom and Offset to move the picture around until it fits.',
          'To show a background in your story, write background: and then its name on its own line. Every line after it shows on top of that picture, until another background line swaps it.',
          'Press Preview to see it. The picture fills the whole screen behind the text, just like how your readers will see it.',
        ];
        this.tutorialImage = [
          '/images/backgrounds-popup.jpg',
          '/images/backgrounds-script.png',
          '/images/backgrounds-reader.jpg',
        ];
        break;

      case 'Choice':
        // Load Choice tutorial
        this.tutorialText = [
          'Press a number next to Choice to add that many options where your cursor is. Each option is the text the reader sees, then -> and the flag it jumps to.',
          'This is how the reader sees it. The line above the choice is shown as the question, and each option is a button they can click or pick with its number key.',
        ];
        this.tutorialImage = ['/images/choice-script.png', '/images/choice-reader.png'];
        break;

      case 'Flag':
        // Load Flag tutorial
        this.tutorialText = ['Places a # [Flag] token on your currently selected line!'];
        this.tutorialImage = ['/images/goto-script.png'];
        break;

      case 'Goto':
        // Load Goto tutorial
        this.tutorialText = ['Places a -> [GoTo] token on your currently selected line!'];
        this.tutorialImage = ['/images/goto-script.png'];
        break;

      case 'End':
        // Load End tutorial
        this.tutorialText = ['Places an END token on your currently selected line!'];
        this.tutorialImage = ['/images/end-script.png'];
        break;

      case 'Preview':
        // Load Preview tutorial
        this.tutorialText = [
          'Opens your story with the Reader to see how it would look published!',
        ];
        this.tutorialImage = [''];
        break;

      case 'Publish':
        // Load Publish tutorial
        this.tutorialText = ['Publishes your story for the whole site to read!'];
        this.tutorialImage = [''];
        break;

      case 'Save Draft':
        // Load Save Draft tutorial
        this.tutorialText = ['Saves a private draft of your story to work on later!'];
        this.tutorialImage = [''];
        break;

      default:
        this.tutorialText = ['something went wrong'];
        this.tutorialImage = [''];
        break;
    }
    this.maxIndex = this.tutorialImage.length - 1;
  }

  //Changes the index of the tutorial image, withthin the bounds of 0 <= imageIndex <= maxIndex
  changeIndex(direction: '+' | '-') {
    switch (direction) {
      case '+':
        if (this.imageIndex < this.maxIndex) {
          this.imageIndex++;
        }
        break;
      case '-':
        if (this.imageIndex > 0) {
          this.imageIndex--;
        }
        break;
      default:
        break;
    }
  }
}
