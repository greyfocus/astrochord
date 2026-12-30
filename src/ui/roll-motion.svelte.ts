/**
 * How the large roll moves: where it opens, which notes it brings into view, the pages it turns
 * with the loop, and which of its edges have notes beyond them.
 */
import type { NoteEvent, Sequence } from '$core/arrangement';
import { barsOf, notesInBar } from '$core/readout';
import type { Midi } from '$core/theory';
import type { StepCount } from '$core/time';

import { barView, beyond, firstBarOf, scrollFor, shownBarOf } from './roll-place.js';
import type { Stretch } from './roll-place.js';
import { RowFollow } from './row-follow.js';

/** The roll as laid out, in pixels. */
export interface RollLayout {
  readonly scroller: HTMLElement;
  readonly sequence: Sequence;
  /** From the top. */
  readonly rows: readonly Midi[];
  readonly barSteps: StepCount;
  /** The scroller's sizes as last measured. */
  readonly viewWidth: number;
  readonly viewHeight: number;
  readonly keysWidth: number;
  readonly rulerHeight: number;
  readonly stepWidth: number;
  readonly rowHeight: number;
}

const barWidth = (roll: RollLayout): number => roll.barSteps * roll.stepWidth;

/** Whether any bar the note is named in is in view, wholly or in part. */
function inBarsInView(roll: RollLayout, view: Stretch, note: NoteEvent): boolean {
  const { first, last } = barsOf(note, roll.barSteps);

  return Array.from({ length: last - first + 1 }, (_, i) => first + i).some(
    (bar) => barView(view, barWidth(roll), bar) !== 'none',
  );
}

/*
 * What shows of the notes, right of the keyboard and under the ruler, by the sizes as last
 * measured: those the place was made for, until the roll is told of new ones.
 */
const across = ({ scroller, viewWidth, keysWidth }: RollLayout): Stretch => ({
  from: scroller.scrollLeft,
  to: scroller.scrollLeft + viewWidth - keysWidth,
});

const down = ({ scroller, viewHeight, rulerHeight }: RollLayout): Stretch => ({
  from: scroller.scrollTop,
  to: scroller.scrollTop + viewHeight - rulerHeight,
});

const rowOf = (roll: RollLayout, note: NoteEvent): Stretch => {
  const from = roll.rows.indexOf(note.pitch) * roll.rowHeight;

  return { from, to: from + roll.rowHeight };
};

/** The height of a fade, which the scroller states as its scroll padding. */
const fadeOf = (scroller: HTMLElement): number =>
  Number.parseFloat(getComputedStyle(scroller).scrollPaddingTop);

/** Where this bar's notes stand, those ringing into it included. */
const notesOf = (roll: RollLayout, bar: number): Stretch[] =>
  notesInBar(roll.sequence.events, bar, roll.barSteps).map(({ event }) => rowOf(roll, event));

/** Scrolls up or down, by the shortest move, to the notes of this bar. At once, never smoothly. */
function showNotes(roll: RollLayout, bar: number): void {
  const notes = notesOf(roll, bar);

  if (notes.length === 0) return;

  const span = {
    from: Math.min(...notes.map(({ from }) => from)),
    to: Math.max(...notes.map(({ to }) => to)),
  };
  const content = roll.rows.length * roll.rowHeight;

  roll.scroller.scrollTo({ top: scrollFor(down(roll), span, content, fadeOf(roll.scroller)) });
}

/** Whether every note of this bar shows, from top to bottom. */
function notesShown(roll: RollLayout, bar: number): boolean {
  const { above, below } = beyond(down(roll), notesOf(roll, bar));

  return !above && !below;
}

/** The edges with notes of the bars in view, wholly or in part, beyond them. */
function edgesOf(roll: RollLayout) {
  const view = across(roll);
  const notes = roll.sequence.events.filter((note) => inBarsInView(roll, view, note));

  return beyond(
    down(roll),
    notes.map((note) => rowOf(roll, note)),
  );
}

export class RollMotion {
  edges = $state.raw({ above: false, below: false });

  /**
   * What showed, sideways, where the roll last stood. The browser lays out a new width, and may
   * move the place, before the roll is told of it; what then turns a page is what showed before.
   */
  private showed: Stretch = { from: 0, to: 0 };
  /** The bar to keep in view through a new size or new notes. */
  private shown: number;
  /** Whether its notes all showed, where the roll last stood. */
  private inView = false;
  /** The layout last moved for. */
  private seen: RollLayout | null = null;
  private held = false;
  /** New notes came while the roll was held: they are brought into view when it is let go. */
  private due = false;

  private readonly follow = new RowFollow({
    view: (bar) => {
      const roll = this.layout();

      return roll ? barView(this.showed, barWidth(roll), bar) : 'none';
    },
    turnTo: (bar) => {
      this.goTo(bar);
    },
    bars: () => {
      const roll = this.layout();

      return roll ? roll.sequence.length / roll.barSteps : 0;
    },
    cardOpen: () => false,
  });

  /** `layout` gives null until the roll is measured and placed. */
  constructor(
    private readonly layout: () => RollLayout | null,
    private readonly playing: () => number | null,
    opensAt: number,
  ) {
    this.shown = opensAt;
  }

  /** The first bar in view, whole or in part, where the roll last stood. */
  get first(): number {
    const roll = this.layout();

    return roll ? firstBarOf(this.showed, barWidth(roll)) : 0;
  }

  /**
   * What a new layout moves. A new width, as the first one is, puts the shown bar to the front.
   * New notes bring its notes into view. Anything else, a new height, keeps them in view only if
   * they were, and never moves under a finger.
   */
  changed(): void {
    const before = this.seen;
    const roll = this.layout();

    this.seen = roll;

    if (!roll) return;

    if (before?.viewWidth !== roll.viewWidth || before.stepWidth !== roll.stepWidth) {
      this.goTo(this.shown);
    } else if (before.sequence !== roll.sequence) this.reveal();
    else if (this.inView && !this.held) this.reveal();
    else this.read();
  }

  barChanged(bar: number | null): void {
    this.follow.barChanged(bar);
    // A new bar may be the shown one without turning the page.
    this.read();
  }

  hold(): void {
    this.held = true;
    this.follow.hold();
  }

  release(): void {
    this.held = false;

    if (this.due) this.reveal();

    this.due = false;
    this.follow.release();
  }

  /** The shown bar's notes into view, or, while the roll is held, when it is let go. */
  private reveal(): void {
    const roll = this.layout();

    if (this.held) this.due = true;
    else if (roll) showNotes(roll, this.shown);

    this.read();
  }

  /**
   * Where the roll now stands is where it is to stay. Not while a new width is yet to be told of:
   * then the browser, laying the roll out, may have moved the place.
   */
  read(): void {
    const roll = this.layout();

    if (roll && roll.scroller.clientWidth === roll.viewWidth) this.record(roll);
  }

  private record(roll: RollLayout): void {
    this.showed = across(roll);
    this.edges = edgesOf(roll);
    this.shown = shownBarOf(this.showed, barWidth(roll), this.playing());
    this.inView = notesShown(roll, this.shown);
  }

  private goTo(bar: number): void {
    const roll = this.layout();

    if (!roll) return;

    // Past the roll's end the scroller stops by itself.
    roll.scroller.scrollTo({ left: bar * barWidth(roll) });
    showNotes(roll, bar);
    // The roll's own place, to be kept even before a new width is told of.
    this.record(roll);
  }
}
