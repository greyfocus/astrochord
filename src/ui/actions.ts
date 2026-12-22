import type { Chord, ChordRef } from '$core/harmony';
import type { Preset } from '$core/presets';
import type { ChordKind, PitchClass, ScaleName } from '$core/theory';
import type { Bpm, Meter } from '$core/time';
import type { VoicedNote } from '$core/voicing';
import type { ArpPartSettings, ChordPartSettings } from '$state/parts';
import { followMeter, followMove, followRemoval } from '$state/progression';

import type { Conductor } from './conductor.svelte.js';
import type { Reveal } from './reveal.svelte.js';
import type { Studio } from './studio.svelte.js';

/** What the page's controls do: change the studio, then tell the player. */
export class Actions {
  constructor(
    private readonly studio: Studio,
    private readonly conductor: Conductor,
    private readonly reveal: Reveal,
  ) {}

  /** The player hears about a change only when it changed the saved state. */
  private whenChanged(changed: boolean, notify: () => void): void {
    if (changed) notify();
  }

  changeTonic = (tonic: PitchClass): void => {
    this.whenChanged(this.studio.setTonic(tonic), () => {
      this.conductor.arrangementChanged();
    });
  };

  changeScale = (scale: ScaleName): void => {
    this.whenChanged(this.studio.setScale(scale), () => {
      this.conductor.arrangementChanged();
    });
  };

  changeMeter = (meter: Meter): void => {
    const before = this.studio.settings.meter;

    this.whenChanged(this.studio.setMeter(meter), () => {
      this.conductor.arrangementChanged(followMeter(before, meter));
    });
  };

  changeTempo = (tempo: Bpm): void => {
    this.whenChanged(this.studio.setTempo(tempo), () => {
      this.conductor.tempoChanged();
    });
  };

  tap = (chord: Chord): void => {
    this.conductor.tap(chord);
  };

  toggle = (): void => {
    this.conductor.toggle();
  };

  clear = (): void => {
    this.whenChanged(this.studio.clear(), () => {
      this.conductor.arrangementChanged();
    });
  };

  remove = (index: number): void => {
    this.whenChanged(this.studio.remove(index), () => {
      this.conductor.arrangementChanged(followRemoval(index, this.studio.settings.meter));
    });
  };

  move = (from: number, to: number): void => {
    this.whenChanged(this.studio.move(from, to), () => {
      this.conductor.arrangementChanged(followMove(from, to, this.studio.settings.meter));
    });
  };

  changeChordPart = (change: Partial<ChordPartSettings>): void => {
    this.whenChanged(this.studio.setChordPart(change), () => {
      this.conductor.partsChanged();
    });
  };

  changeArp = (change: Partial<ArpPartSettings>): void => {
    this.whenChanged(this.studio.setArp(change), () => {
      this.conductor.partsChanged();
    });
  };

  select = (index: number | null): void => {
    this.studio.select(index);
  };

  /** Closes what is open; closing the chord card also leaves no chord selected. */
  closeDetail = (): void => {
    if (this.reveal.detail?.kind === 'chord') this.studio.select(null);

    this.reveal.close();
  };

  changeKind = (kind: ChordKind): void => {
    this.studio.setChordKind(kind);
  };

  /** Adds a suggestion after the explored chord and plays it. */
  insert = (ref: ChordRef): void => {
    this.conductor.insert(ref);
  };

  /** Plays the explored chord, then `to`; returns the two voicings it plays. */
  hearPair = (to: Chord): readonly (readonly VoicedNote[])[] => this.conductor.hearPair(to);

  loadPreset = (preset: Preset): void => {
    this.whenChanged(this.studio.loadPreset(preset), () => {
      this.conductor.arrangementChanged();
    });
  };

  rollProgression = (): void => {
    this.whenChanged(this.studio.rollProgression(), () => {
      this.conductor.arrangementChanged();
    });
  };

  rollChordPart = (): void => {
    this.whenChanged(this.studio.rollChordPart(), () => {
      this.conductor.partsChanged();
    });
  };

  rollArpSeed = (): void => {
    this.whenChanged(this.studio.rollArpSeed(), () => {
      this.conductor.partsChanged();
    });
  };

  undo = (): void => {
    this.whenChanged(this.studio.undo(), () => {
      this.conductor.arrangementChanged();
    });
  };
}
