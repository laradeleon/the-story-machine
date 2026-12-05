import { Component, computed, inject, input } from '@angular/core';
import { Character } from '../../../models/story';
import { portraitOf } from '../../rules/characters-rules';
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

  // every slot with its picture's url, null for a character or emotion without one
  protected pictures = computed(() =>
    this.manager.slots().map((slot) => ({
      ...slot,
      url: portraitOf(this.characters(), slot.name, slot.portrait)?.image_url ?? null,
    })),
  );
}
