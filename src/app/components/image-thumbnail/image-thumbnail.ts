import { Component, computed, input } from '@angular/core';
import { placementOf, PlacedPicture } from '../../rules/characters-rules';
import { placementStyle } from '../../rules/placement';

// a small square (or 16:9) picture, placed the same way as in the image editor
@Component({
  selector: 'app-image-thumbnail',
  styleUrl: './image-thumbnail.css',
  templateUrl: './image-thumbnail.html',
})
export class ImageThumbnail {
  imageUrl = input<string | null>(null);
  item = input<PlacedPicture | undefined>(undefined); // the emotion or background, undefined is centred at 100%
  widescreen = input(false); // 16:9 like the image editor's widescreen area (backgrounds)

  protected pictureStyle = computed(() => placementStyle(placementOf(this.item())));
}
