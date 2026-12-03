import { Component, computed, inject, input } from '@angular/core';
import { Character } from '../../../models/story';
import { portrait_of } from '../../rules/characters-rules';
import { AssetService } from '../../services/asset.service';
import { PortraitManager } from '../../services/portrait-manager.service';

// draws the PortraitManager's characters in their places. the page using it must provide a PortraitManager
@Component({
  selector: 'app-portrait-stage',
  styleUrl: './portrait-stage.css',
  templateUrl: './portrait-stage.html',
})
export class PortraitStage {
  characters = input<Character[]>([]); // where the pictures are found

  private manager = inject(PortraitManager);
  private assets = inject(AssetService);

  // every slot with its picture's url, null for a character or emotion without one
  protected pictures = computed(() =>
    this.manager.slots().map((slot) => ({
      ...slot,
      url: this.assets.url_of(portrait_of(this.characters(), slot.name, slot.portrait)?.image),
    })),
  );
}
