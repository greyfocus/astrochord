import type { NoteEvent, Part, PositionMap, Sequence } from '$core/arrangement';
import type { Level, Shape } from '$core/sound';
import { position, seconds, secondsPerStep, step } from '$core/time';
import type { Bpm, Position, Seconds, Step } from '$core/time';

import { HELD_CHANNELS, RINGING_CHANNELS } from './channels';
import type { Clock, SoundEngine, SoundNote, Ticker } from './engine';
import { stepNotes, toNote } from './handover';
import { LevelChanges, type Mix } from './levels';
import { changedUnder, playheadAt } from './playhead';
import { carryOn, handRest, joinBar } from './rejoin';
import { runFrom, tailFrom } from './run';
import type { Run } from './run';
import {
  cancelPoint,
  firstStepAtOrAfter,
  groupByStep,
  positionAt,
  rebaseTimeline,
  retime,
  stepAt,
  stepTime,
} from './schedule';
import type { Timeline } from './schedule';
import { NATURAL_SHAPES, envelopeFor, shapeOf } from './shapes';
import type { Shapes } from './shapes';

export type PlayOutcome = 'started' | 'empty' | 'not-loaded';

/** How far ahead of the clock notes are handed to the engine (ADR 0022). */
export const LOOKAHEAD = seconds(0.1);

/** From the tap to the first note. */
export const START_DELAY = seconds(0.05);

export const TICK_INTERVAL_MS = 25;

/** Loops a sequence through a sound engine, a little ahead of the clock. */
export class Player {
  private readonly engine: SoundEngine;
  private readonly clock: Clock;
  private readonly ticker: Ticker;
  private run: Run | null = null;
  private shapes = NATURAL_SHAPES;
  private readonly levels: LevelChanges;

  constructor(setup: { engine: SoundEngine; clock: Clock; ticker: Ticker }) {
    this.engine = setup.engine;
    this.clock = setup.clock;
    this.ticker = setup.ticker;
    this.levels = new LevelChanges(setup.engine);
  }

  /**
   * Loops `sequence` from its first step. Playing already, it starts over. A
   * sequence of no bars is `'empty'`; one with bars and no notes (every part
   * off) plays on in silence.
   */
  play(sequence: Sequence, tempo: Bpm): PlayOutcome {
    const refused = this.refusal(sequence);

    if (refused !== null) return refused;

    if (this.run !== null) this.stop();

    this.run = this.runFrom(sequence, this.timelineFromNow(tempo), {
      tail: [],
      takesOverAt: null,
    });
    this.ticker.start(() => {
      this.schedule();
    });
    this.schedule();

    return 'started';
  }

  /**
   * Swaps the loop without moving the beat. A sequence of no bars stops.
   *
   * `follow` maps the playhead's position in the old loop to its position
   * in the new one, so a bar that moved keeps playing. Without it, or when it
   * returns null, the playhead keeps its position in the loop, counted in
   * steps from the loop's start, taken modulo the new length (position 38 of
   * three bars, with the first removed, becomes 6, in the first bar of the
   * two left). Either way the step under the playhead keeps its time.
   * Each part is compared on its own, at the exact position, by its notes
   * that have begun: one whose notes under the playhead sound different, or
   * end elsewhere, is released and its new notes join at the next step, while
   * the other parts ring on (ADR 0024, 0027). The notes still to come in this
   * step are handed over at once (ADR 0028). After a long gap between ticks,
   * what a late tick would hand over comes first. A preview still sounding is
   * released.
   *
   * A hit of the drums that has begun rings on, whatever the new loop holds (ADR 0038). `off`
   * names the parts just switched off, whose ringing notes are silenced too.
   */
  setSequence(sequence: Sequence, follow?: PositionMap, off: ReadonlySet<Part> = new Set()): void {
    const run = this.run;

    if (run === null) return;

    if (this.refusal(sequence) !== null) {
      this.stop();

      return;
    }

    const now = this.clock.now();
    const cancel = cancelPoint(now);

    this.catchUp(run, now);

    const loops = { before: run.sequence, after: sequence };
    const head = playheadAt(run.timeline, now, loops, follow);
    const changed = changedUnder(run.timeline, now, head, loops);
    const retimed = run.rejoinAt !== null && cancel <= run.rejoinAt;

    this.cancelAndSilence(run, now, off);
    this.engine.releaseAll(now, 'preview');

    if (head !== null) {
      const next = firstStepAtOrAfter(run.timeline, now);
      const renumbered = step(head.to + next - head.absolute);

      run.timeline = rebaseTimeline(run.timeline, next, renumbered);
    }

    run.sequence = sequence;
    run.byStep = groupByStep(sequence);
    run.nextStep = firstStepAtOrAfter(run.timeline, now);
    carryOn(this.engine, run, { changed, now, retimed });
    this.schedule();
  }

  /**
   * Starts `sequence` at `tempo` from its first step at the next step of the loop playing now, which
   * keeps its own time, shapes and levels until then and is released there. Stopped, it does nothing;
   * with no bars, or a sound not loaded, it stops.
   */
  replace(sequence: Sequence, tempo: Bpm, mix: Mix): void {
    const run = this.run;

    if (run === null) return;

    if (this.refusal(sequence) !== null) {
      this.stop();

      return;
    }

    const now = this.clock.now();
    const carried = this.cancelAhead(run, now);

    this.engine.releaseAll(now, 'preview');

    const next = firstStepAtOrAfter(run.timeline, now);

    run.nextStep = next;

    const tail = [...carried, ...handRest(this.engine, run, now, next)];
    const timeline = retime(run.timeline, next, secondsPerStep(tempo));

    const at = stepTime(timeline, next);

    this.engine.releaseAll(at);
    this.levels.changeAt(mix.levels, { at, now });
    this.shapes = mix.shapes;
    this.run = this.runFrom(sequence, rebaseTimeline(timeline, next, step(0)), {
      tail,
      takesOverAt: at,
    });
    this.schedule();
  }

  /**
   * Changes the step length. The next step keeps its time and the ones after
   * it follow `tempo`; the notes still to come before it keep theirs. What
   * sounds then ends at the next step, where the rest of its bar joins again
   * with the new length. A hit of the drums that has begun rings on, and one still to come
   * before the next step keeps its time and length. Stopped, it does nothing.
   */
  setTempo(tempo: Bpm): void {
    const run = this.run;

    if (run === null) return;

    const now = this.clock.now();
    const next = firstStepAtOrAfter(run.timeline, now);
    const rejoinAt = stepTime(run.timeline, next);

    this.cancelAhead(run, now);

    for (const channel of HELD_CHANNELS) this.engine.releaseAll(rejoinAt, channel);

    run.timeline = retime(run.timeline, next, secondsPerStep(tempo));
    run.nextStep = next;
    run.rejoinAt = rejoinAt;
    handRest(this.engine, run, now, next);
    joinBar(this.engine, run, { since: step(0), before: rejoinAt, parts: null });
    this.schedule();
  }

  /** Sets how loud a part is, playing or stopped; no note changes. */
  setLevel(part: Part, level: Level): void {
    this.levels.set(part, level);
  }

  /** Sets each part's shape for the notes handed over from now on, playing or stopped. */
  setShapes(shapes: Shapes): void {
    this.shapes = shapes;
  }

  /** A replacement's levels still to come are taken back. */
  stop(): void {
    const now = this.clock.now();

    this.run = null;
    this.ticker.stop();
    this.engine.cancelFrom(now);
    this.engine.releaseAll(now);
    this.levels.takeBack(now);
  }

  /** Hands every event over once in `shape`, without the ticker or the loop. */
  preview(sequence: Sequence, tempo: Bpm, shape: Shape): PlayOutcome {
    const refused = this.refusal(sequence);

    if (refused !== null) return refused;

    const timeline = this.timelineFromNow(tempo);

    for (const event of sequence.events) {
      const span = { from: event.start, to: event.start + event.length };

      const envelope = envelopeFor(this.engine.sounds(), event, shape);

      this.engine.play(toNote({ event, channel: 'preview', envelope }, timeline, span));
    }

    return 'started';
  }

  isPlaying(): boolean {
    return this.run !== null;
  }

  /** The loop step sounding now; null when stopped or before the first step. */
  currentStep(): Step | null {
    if (this.run === null) return null;

    return this.loopPosition(this.run, stepAt(this.run.timeline, this.clock.now()));
  }

  /** The loop position sounding now, with its fraction; null when stopped or before the first step. */
  currentPosition(): Position | null {
    if (this.run === null) return null;

    const absolute = positionAt(this.run.timeline, this.clock.now());

    return absolute === null ? null : position(absolute % this.run.sequence.length);
  }

  private refusal(sequence: Sequence): PlayOutcome | null {
    if (sequence.length === 0) return 'empty';

    const loaded = sequence.events.every((e) => this.engine.isLoaded(e.sound));

    return loaded ? null : 'not-loaded';
  }

  /** A run whose notes take the shape their part has when they are handed over. */
  private runFrom(
    sequence: Sequence,
    timeline: Timeline,
    before: Pick<Run, 'tail' | 'takesOverAt'>,
  ): Run {
    const envelopeOf = (event: NoteEvent) =>
      envelopeFor(this.engine.sounds(), event, shapeOf(this.shapes, event.part));

    return runFrom(sequence, timeline, { envelopeOf, ...before });
  }

  private timelineFromNow(tempo: Bpm): Timeline {
    return {
      anchorStep: step(0),
      anchorTime: seconds(this.clock.now() + START_DELAY),
      stepLength: secondsPerStep(tempo),
      lead: secondsPerStep(tempo),
    };
  }

  /** The step of the loop for an absolute step; null before the first step. */
  private loopPosition(run: Run, absolute: Step | null): Step | null {
    return absolute === null ? null : step(absolute % run.sequence.length);
  }

  /**
   * `cancelAhead` for a loop swapped with the parts `off` switched off: what rings of them is
   * released, and the tail holds their notes no more.
   */
  private cancelAndSilence(run: Run, now: Seconds, off: ReadonlySet<Part>): void {
    const silenced = RINGING_CHANNELS.filter(
      (channel) => channel !== 'preview' && off.has(channel),
    );

    run.tail = run.tail.filter((note) => !silenced.includes(note.channel));
    this.cancelAhead(run, now);

    for (const channel of silenced) this.engine.releaseAll(now, channel);
  }

  /**
   * Cancels what is still to come at `now`, and hands over again the tail: the notes of the loop
   * before, which no step of this run would give. Returns those. Where this loop has still to
   * take over, what rings out is released there again, the tail just handed over with it.
   */
  private cancelAhead(run: Run, now: Seconds): readonly SoundNote[] {
    this.engine.cancelFrom(cancelPoint(now));

    const tail = tailFrom(run, now);

    for (const note of tail) this.engine.play(note);

    if (run.takesOverAt !== null && now < run.takesOverAt) {
      for (const channel of RINGING_CHANNELS) this.engine.releaseAll(run.takesOverAt, channel);
    }

    return tail;
  }

  /**
   * Skips the steps a long gap between ticks left behind: the notes still to come in the current
   * one are handed over, and what still sounds of the bar is joined. Without a gap, or with a
   * sound not loaded, it does nothing.
   */
  private catchUp(run: Run, now: Seconds): void {
    const first = firstStepAtOrAfter(run.timeline, now);
    const skipped = run.nextStep;

    if (skipped >= first || this.refusal(run.sequence) !== null) return;

    run.nextStep = first;
    handRest(this.engine, run, now, null);
    joinBar(this.engine, run, { since: skipped, before: cancelPoint(now), parts: null });
  }

  /**
   * Hands over every step that starts before now plus the lookahead, after skipping those
   * already past. Stops when a sound is not loaded.
   */
  private schedule(): void {
    const run = this.run;

    if (run === null) return;

    if (this.refusal(run.sequence) !== null) {
      this.stop();

      return;
    }

    const now = this.clock.now();

    this.catchUp(run, now);

    const end = firstStepAtOrAfter(run.timeline, seconds(now + LOOKAHEAD));

    while (run.nextStep < end) {
      for (const note of stepNotes(run, run.timeline, run.nextStep)) this.engine.play(note);

      run.nextStep = step(run.nextStep + 1);
    }
  }
}
