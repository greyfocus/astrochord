/** The parts' gains, and the change a replacement has set for the step where its loop starts. */
import { PARTS } from '$core/arrangement';
import type { Part } from '$core/arrangement';
import type { Level } from '$core/sound';
import type { Seconds } from '$core/time';

import { levelGain } from './channels';
import type { SoundEngine } from './engine';
import type { Shapes } from './shapes';

/** How loud each part of a loop is, and how its notes start and fade. */
export interface Mix {
  readonly levels: Readonly<Record<Part, Level>>;
  readonly shapes: Shapes;
}

interface Change {
  readonly at: Seconds;
  readonly gains: Map<Part, number>;
}

export class LevelChanges {
  /** What each part has until the change to come; a channel starts at 1. */
  private readonly held = new Map<Part, number>();
  private coming: Change | null = null;

  constructor(private readonly engine: SoundEngine) {}

  /** Sets a part's level at once; it takes the place of a change still to come. */
  set(part: Part, level: Level): void {
    const gain = levelGain(level);

    this.engine.setGain(part, gain);
    this.held.set(part, gain);
    this.coming?.gains.set(part, gain);
  }

  changeAt(levels: Mix['levels'], { at, now }: { at: Seconds; now: Seconds }): void {
    this.settle(now);

    const gains = new Map(PARTS.map((part) => [part, levelGain(levels[part])]));

    gains.forEach((gain, part) => {
      this.engine.setGain(part, gain, at);
    });
    this.coming = { at, gains };
  }

  /** Takes back a change still to come, so that it does not raise what still rings. */
  takeBack(now: Seconds): void {
    this.settle(now);

    if (this.coming === null) return;

    this.coming = null;
    PARTS.forEach((part) => {
      this.engine.setGain(part, this.held.get(part) ?? 1);
    });
  }

  /** Once its time has passed, a change is what the parts have. */
  private settle(now: Seconds): void {
    if (this.coming === null || now <= this.coming.at) return;

    this.coming.gains.forEach((gain, part) => this.held.set(part, gain));
    this.coming = null;
  }
}
