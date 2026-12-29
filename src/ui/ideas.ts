import { newIdea, presetIdea, styleIdea } from '$core/ideas';
import type { Idea, IdeaDice, LastIdea } from '$core/ideas';
import type { Preset, PresetStyle } from '$core/presets';
import type { SoundInfo } from '$core/sound';

import type { SoundChooser } from './sound-chooser.svelte.js';
import type { Studio } from './studio.svelte.js';

/** Draws ideas and gives them to the studio; remembers the last one for the visit. */
export class Ideas {
  private lastIdea: Idea | null = null;

  constructor(
    private readonly studio: Studio,
    private readonly chooser: Pick<SoundChooser, 'isLoaded'>,
  ) {}

  /** The idea last applied. No Undo or edit changes it. */
  get last(): Idea | null {
    return this.lastIdea;
  }

  /** Says whether the saved state changed. */
  roll(): boolean {
    return this.give(newIdea(this.dice()));
  }

  /** As `roll`, within the style. */
  rollStyle(style: PresetStyle): boolean {
    return this.give(styleIdea(style, this.dice()));
  }

  /** As `roll`, for the preset in its style, in the home note chosen. */
  loadPreset(preset: Preset): boolean {
    const idea = presetIdea(preset, this.studio.settings.tonic, this.playable());

    return this.give(idea, preset.name);
  }

  private dice(): IdeaDice {
    return {
      random: this.studio.random,
      last: this.remembered(),
      playable: this.playable(),
    };
  }

  private playable(): readonly SoundInfo[] {
    return this.studio.sounds.filter((sound) => this.chooser.isLoaded(sound));
  }

  private remembered(): LastIdea | null {
    const idea = this.lastIdea;

    return idea === null ? null : { recipe: idea.recipe.id, pattern: idea.chords.pattern };
  }

  private give(idea: Idea, origin?: string): boolean {
    this.lastIdea = idea;

    return this.studio.applyIdea(idea, origin);
  }
}
