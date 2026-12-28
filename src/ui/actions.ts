import { tick } from 'svelte';

import type { Part } from '$core/arrangement';
import type { Chord, ChordRef } from '$core/harmony';
import type { Idea } from '$core/ideas';
import type { Preset, PresetStyle } from '$core/presets';
import type { Level, Shape, SoundId } from '$core/sound';
import type { ChordKind, PitchClass, ScaleName } from '$core/theory';
import type { Bpm, Meter } from '$core/time';
import type { VoicedNote } from '$core/voicing';
import type { ArpPartSettings, BassPartSettings, ChordPartSettings } from '$state/parts';
import { followMeter, followMove, followRemoval, isFull } from '$state/progression';
import { holdsLoop, holdsParts } from '$state/session';

import type { Conductor } from './conductor.svelte.js';
import { ideaLine } from './idea-copy.js';
import { Ideas } from './ideas.js';
import { loadedPreset } from './preset-copy.js';
import { START_IDEA_KEY, keyed, laneKey, tileKey } from './reveal.svelte.js';
import type { Detail, Reveal } from './reveal.svelte.js';
import type { SoundChooser } from './sound-chooser.svelte.js';
import type { Studio } from './studio.svelte.js';

interface PartChange {
  readonly on?: boolean;
  readonly sound?: SoundId;
}

const rolledLine = (idea: Idea): string => ideaLine(idea.recipe.name);

/** What the page's controls do: change the studio, then tell the player. */
export class Actions {
  private readonly ideas: Ideas;

  constructor(
    private readonly studio: Studio,
    private readonly conductor: Conductor,
    private readonly reveal: Reveal,
    private readonly chooser: SoundChooser,
  ) {
    this.ideas = new Ideas(studio, chooser);
  }

  /** The player hears about a change only when it changed the saved state. */
  private whenChanged(changed: boolean, notify: () => void): void {
    if (changed) notify();
  }

  /** The selected chord is the open chord card: after a change, neither stays without the other. */
  private followSelection(): void {
    const { keptBar } = this.reveal;

    // A bar that no longer exists is not brought back by chords added later.
    if (keptBar !== null && keptBar >= this.studio.progression.length) this.reveal.keptBar = null;

    if (this.reveal.detail?.kind !== 'chord') this.studio.select(null);
    else if (this.studio.selected === null) this.reveal.detail = null;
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

  /** Adds the tapped chord; a full progression only plays it. */
  tap = (chord: Chord): void => {
    if (isFull(this.studio.progression)) this.conductor.hearChord(chord);
    else this.conductor.tap(chord);
  };

  toggle = (): void => {
    this.conductor.toggle();
  };

  clear = (): void => {
    this.whenChanged(this.studio.clear(), () => {
      this.conductor.arrangementChanged();
    });
    this.followSelection();
  };

  /**
   * Removes a chord; focus moves to the tile that takes its place, else the last, else what the
   * empty row offers first.
   */
  remove = (index: number): void => {
    this.whenChanged(this.studio.remove(index), () => {
      this.conductor.arrangementChanged(followRemoval(index, this.studio.settings.meter));
    });
    this.followSelection();

    const next = Math.min(index, this.studio.progression.length - 1);

    void tick().then(() => {
      this.reveal.focusKey(next < 0 ? START_IDEA_KEY : tileKey(next));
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

  changeBass = (change: Partial<BassPartSettings>): void => {
    this.whenChanged(this.studio.setBass(change), () => {
      this.conductor.partsChanged();
    });
  };

  changeLevel = (part: Part, level: Level): void => {
    this.whenChanged(this.studio.setLevel(part, level), () => {
      this.conductor.levelChanged(part);
    });
  };

  changeShape = (part: Part, shape: Shape): void => {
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

  /** Opens the card of the chord at `index`; its tile again closes it. */
  openChord = (index: number, opener: HTMLElement): void => {
    if (this.reveal.isOpen({ kind: 'chord' }) && this.studio.selected === index) {
      this.closeDetail();

      return;
    }

    this.studio.select(index);
    this.reveal.tileTapped = true;
    this.reveal.open({ kind: 'chord' }, opener);
  };

  /** Opens a detail that is not a chord, or closes it when it is the one open. */
  toggleDetail = (detail: Exclude<Detail, { kind: 'chord' }>, opener: HTMLElement): void => {
    // A part's sheet that takes a chord card's place keeps showing that chord's bar.
    const bar = this.reveal.detail?.kind === 'chord' ? this.studio.selected : null;

    this.reveal.toggle(detail, opener);

    if (detail.kind === 'part' && bar !== null) this.reveal.keptBar = bar;

    this.followSelection();
  };

  /** Opens a part's sheet from its lane, or closes it when it is the one open. */
  openLane = (part: Part, opener: HTMLElement): void => {
    this.reveal.laneTapped = true;
    this.toggleDetail({ kind: 'part', part }, opener);
  };

  /** Moves the open sheet to another part; closing it then returns to that part's lane. */
  switchPart = (part: Part): void => {
    this.reveal.open({ kind: 'part', part }, keyed(laneKey(part)));
  };

  /** Closes what is open; closing the chord card also leaves no chord selected. */
  closeDetail = (): void => {
    const { detail } = this.reveal;
    const { selected } = this.studio;

    if (detail?.kind !== 'chord' || selected === null) {
      this.reveal.close();

      return;
    }

    this.studio.select(null);
    // The chord may have moved since its card opened: focus its own tile.
    this.reveal.close(keyed(tileKey(selected)));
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

  /** Has the stage say this, for as long as what was just applied stays. */
  private announce(text: string): void {
    const { undoPoint: point, settings, parts } = this.studio;

    this.reveal.loaded = point === null ? null : { text, point, settings, parts };
  }

  /** Applies an idea, which replaces the whole loop, and has the stage say `line` of it. */
  private applyIdea(apply: () => boolean, line: (idea: Idea) => string): void {
    // A sound still loading must not replace the idea's.
    this.chooser.forgetAll();
    this.whenChanged(apply(), () => {
      // Applying an idea keeps it.
      this.announce(line(this.ideas.last as Idea));
      this.conductor.loopReplaced();
    });
    this.followSelection();
  }

  newIdea = (): void => {
    this.applyIdea(() => this.ideas.roll(), rolledLine);
  };

  newStyleIdea = (style: PresetStyle): void => {
    this.applyIdea(() => this.ideas.rollStyle(style), rolledLine);
  };

  loadPreset = (preset: Preset): void => {
    const line = loadedPreset(preset.name);

    if (this.reveal.presetStyled) {
      this.applyIdea(
        () => this.ideas.loadPreset(preset),
        () => line,
      );

      return;
    }

    this.whenChanged(this.studio.loadPreset(preset), () => {
      this.announce(line);
      this.conductor.arrangementChanged();
    });
    this.followSelection();
  };

  /** Clears the progression and resets the parts, with their sounds, keeping one Undo. */
  startAgain = (): void => {
    // A sound still loading must not land on a part that was reset.
    this.chooser.forgetAll();
    this.whenChanged(this.studio.startAgain(), () => {
      this.conductor.arrangementChanged();
    });
    this.followSelection();
  };

  rollProgression = (): void => {
    this.whenChanged(this.studio.rollProgression(), () => {
      this.conductor.arrangementChanged();
    });
    this.followSelection();
  };

  rollChordPart = (): void => {
    this.whenChanged(this.studio.rollChordPart(), () => {
      this.conductor.partsChanged();
    });
  };

  inventChords = (): void => {
    this.whenChanged(this.studio.inventChords(), () => {
      this.conductor.partsChanged();
    });
  };

  rollArpSeed = (): void => {
    this.whenChanged(this.studio.rollArpSeed(), () => {
      this.conductor.partsChanged();
    });
  };

  rollBass = (): void => {
    this.whenChanged(this.studio.rollBass(), () => {
      this.conductor.partsChanged();
    });
  };

  undo = (): void => {
    const point = this.studio.undoPoint;

    // An Undo that brings parts back: a sound still loading must not replace theirs.
    if (point !== null && holdsParts(point)) this.chooser.forgetAll();

    const anew = point !== null && holdsLoop(point);

    this.whenChanged(this.studio.undo(), () => {
      if (anew) this.conductor.loopReplaced();
      else this.conductor.arrangementChanged();
    });
    this.followSelection();
  };
}
