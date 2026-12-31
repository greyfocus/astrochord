import { tick } from 'svelte';

import type { Part } from '$core/arrangement';
import type { Chord, ChordRef } from '$core/harmony';
import type { Idea } from '$core/ideas';
import type { Preset, PresetStyle } from '$core/presets';
import type { Swing } from '$core/swing';
import type { ChordKind, PitchClass, ScaleName } from '$core/theory';
import type { Bpm, Meter } from '$core/time';
import type { VoicedNote } from '$core/voicing';
import { followMeter, followMove, followRemoval, isFull } from '$state/progression';
import { holdsLoop, holdsParts } from '$state/session';

import type { Conductor } from './conductor.svelte.js';
import { ideaLine } from './idea-copy.js';
import { Ideas } from './ideas.js';
import { PartActions } from './part-actions.js';
import { loadedPreset } from './preset-copy.js';
import { START_IDEA_KEY, keyed, tileKey } from './reveal.svelte.js';
import type { Detail, PartSide, Reveal } from './reveal.svelte.js';
import type { SoundChooser } from './sound-chooser.svelte.js';
import type { Studio } from './studio.svelte.js';
import { Takeover } from './takeover.js';

const rolledLine = (idea: Idea): string => ideaLine(idea.recipe.name);

/** What the page's controls do: change the studio, then tell the player. */
export class Actions extends PartActions {
  readonly takeover: Takeover;
  private readonly ideas: Ideas;

  constructor(
    studio: Studio,
    conductor: Conductor,
    private readonly reveal: Reveal,
    private readonly chooser: SoundChooser,
  ) {
    super(studio, conductor);
    this.ideas = new Ideas(studio, chooser);
    this.takeover = new Takeover(studio, conductor, reveal, chooser);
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

  /** The notes move, so the loop is made anew; one still waiting brings its own swing. */
  changeSwing = (swing: Swing): void => {
    this.whenChanged(this.studio.setSwing(swing), () => {
      this.conductor.arrangementChanged();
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
    this.takeover.followSelection();
  };

  /**
   * Removes a chord; focus moves to the tile that takes its place, else the last, else what the
   * empty row offers first.
   */
  remove = (index: number): void => {
    this.whenChanged(this.studio.remove(index), () => {
      this.conductor.arrangementChanged(followRemoval(index, this.studio.settings.meter));
    });
    this.takeover.followSelection();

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
    // A part's detail that takes a chord card's place keeps showing that chord's bar.
    const bar = this.reveal.detail?.kind === 'chord' ? this.studio.selected : null;

    this.reveal.toggle(detail, opener);

    if (detail.kind === 'part' && bar !== null) this.reveal.keptBar = bar;

    this.takeover.followSelection();
  };

  /** Opens a part's sound or notes from its lane, or closes what is open when that is it. */
  openLane = (part: Part, side: PartSide, opener: HTMLElement): void => {
    this.reveal.laneTapped = true;
    this.toggleDetail({ kind: 'part', part, side }, opener);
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

  /** Applies an idea, which replaces the whole loop, and has the stage say `line` of it. */
  private applyIdea(apply: () => boolean, line: (idea: Idea) => string): void {
    // Applying an idea keeps it.
    this.takeover.run(apply, () => line(this.ideas.last as Idea));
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
      this.takeover.announce(line);
      this.conductor.arrangementChanged();
    });
    this.takeover.followSelection();
  };

  /**
   * Leaves the loop of a first visit, keeping one Undo. Its button is then disabled, so focus
   * moves to what the empty row offers first.
   */
  clearAll = (): void => {
    // A sound still loading must not land on a part that was reset.
    this.chooser.forgetAll();
    this.whenChanged(this.studio.clearAll(), () => {
      this.conductor.loopReplaced();
    });
    this.takeover.followSelection();
    void tick().then(() => {
      this.reveal.focusKey(START_IDEA_KEY);
    });
  };

  rollProgression = (): void => {
    this.whenChanged(this.studio.rollProgression(), () => {
      this.conductor.arrangementChanged();
    });
    this.takeover.followSelection();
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
    this.takeover.followSelection();
  };
}
