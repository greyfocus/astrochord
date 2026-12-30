/**
 * What the controls of each part's sound and notes do: change the studio, then tell the player
 * when that changed the saved state.
 */
import type { Part, PitchedPart } from '$core/arrangement';
import type { Level, Shape, SoundId } from '$core/sound';
import type {
  ArpPartSettings,
  BassPartSettings,
  ChordPartSettings,
  DrumPartSettings,
} from '$state/parts';

import type { Conductor } from './conductor.svelte.js';
import type { Studio } from './studio.svelte.js';

interface PartChange {
  readonly on?: boolean;
  readonly sound?: SoundId;
}

export class PartActions {
  constructor(
    protected readonly studio: Studio,
    protected readonly conductor: Conductor,
  ) {}

  /** The player hears about a change only when it changed the saved state. */
  protected whenChanged(changed: boolean, notify: () => void): void {
    if (changed) notify();
  }

  /** A change of a part's notes or sound: the player loads what it needs, then takes it. */
  private rearranged(changed: boolean): void {
    this.whenChanged(changed, () => {
      this.conductor.partsChanged();
    });
  }

  changeChordPart = (change: Partial<ChordPartSettings>): void => {
    this.rearranged(this.studio.setChordPart(change));
  };

  changeArp = (change: Partial<ArpPartSettings>): void => {
    this.rearranged(this.studio.setArp(change));
  };

  changeBass = (change: Partial<BassPartSettings>): void => {
    this.rearranged(this.studio.setBass(change));
  };

  changeDrums = (change: Partial<DrumPartSettings>): void => {
    this.rearranged(this.studio.setDrums(change));
  };

  changeLevel = (part: Part, level: Level): void => {
    this.whenChanged(this.studio.setLevel(part, level), () => {
      this.conductor.levelChanged(part);
    });
  };

  changeShape = (part: PitchedPart, shape: Shape): void => {
    this.whenChanged(this.studio.setShape(part, shape), () => {
      this.conductor.shapesChanged();
    });
  };

  /** A change that any part takes, sent to the settings of `part`. */
  private changePart(part: Part, change: PartChange): void {
    const changers: Readonly<Record<Part, (to: PartChange) => void>> = {
      chords: this.changeChordPart,
      arp: this.changeArp,
      bass: this.changeBass,
      drums: this.changeDrums,
    };

    changers[part](change);
  }

  togglePart = (part: Part): void => {
    this.changePart(part, { on: !this.studio.partsOn[part] });
  };

  /** The sound chooser's choice, once it can play. */
  choosePartSound = (part: Part, sound: SoundId): void => {
    this.changePart(part, { sound });
  };

  rollChordPart = (): void => {
    this.rearranged(this.studio.rollChordPart());
  };

  inventChords = (): void => {
    this.rearranged(this.studio.inventChords());
  };

  rollArpSeed = (): void => {
    this.rearranged(this.studio.rollArpSeed());
  };

  rollBass = (): void => {
    this.rearranged(this.studio.rollBass());
  };

  rollBeat = (): void => {
    this.rearranged(this.studio.rollBeat());
  };

  inventBeat = (): void => {
    this.rearranged(this.studio.inventBeat());
  };
}
