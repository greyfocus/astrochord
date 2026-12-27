import { newIdea } from '$core/ideas';
import type { Idea, IdeaDice, LastIdea } from '$core/ideas';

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

  private dice(): IdeaDice {
    return {
      random: this.studio.random,
      last: this.remembered(),
      playable: this.studio.sounds.filter((sound) => this.chooser.isLoaded(sound)),
    };
  }

  private remembered(): LastIdea | null {
    const idea = this.lastIdea;

    return idea === null ? null : { recipe: idea.recipe.id, pattern: idea.chords.pattern };
  }

  private give(idea: Idea): boolean {
    this.lastIdea = idea;

    return this.studio.applyIdea(idea);
  }
}
