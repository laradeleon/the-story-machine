import { Component, computed, input } from '@angular/core';
import { Emotion } from '../../../models/story';
import { placementOf } from '../../rules/characters-rules';
import { placementStyle } from '../../rules/placement';

// a small square picture, placed the same way as in the image editor
@Component({
  selector: 'app-image-thumbnail',
  styleUrl: './image-thumbnail.css',
  templateUrl: './image-thumbnail.html',
})
export class ImageThumbnail {
  imageUrl = input<string | null>(null);
  emotion = input<Emotion | undefined>(undefined); // undefined is centred at 100%

  protected pictureStyle = computed(() => placementStyle(placementOf(this.emotion())));
}
