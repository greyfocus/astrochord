import type { NoteEvent, Part, PositionMap, Sequence } from '$core/arrangement';
import type { Level } from '$core/sound';
import { comparePlaces, duration, position, seconds, secondsPerStep, step } from '$core/time';
import type { Bpm, Position, Seconds, Step } from '$core/time';

import { levelGain } from './channels';
import type { Channel } from './channels';
import type { Clock, SoundEngine, SoundNote, Ticker } from './engine';
import {
  changedParts,
  coveringAt,
  firstStepAtOrAfter,
  groupByStep,
  positionAt,
  rebaseTimeline,
  retime,
  stepAt,
  stepTime,
  toNote,
} from './schedule';
import type { Timeline } from './schedule';

export type PlayOutcome = 'started' | 'empty' | 'not-loaded';

/** How far ahead of the clock notes are handed to the engine (ADR 0022). */
export const LOOKAHEAD = seconds(0.1);

/** From the tap to the first note. */
export const START_DELAY = seconds(0.05);

export const TICK_INTERVAL_MS = 25;

interface Run {
  /** Re-anchored when the sequence or the tempo changes. */
  timeline: Timeline;
  sequence: Sequence;
  byStep: ReadonlyMap<Step, readonly NoteEvent[]>;
  /** The next step of the timeline to hand over; it never wraps. */
  nextStep: Step;
  /**
   * Each channel's rest of the bar as last joined at a step boundary, so that
   * a cancel before that step can hand it over again.
   */
  joined: readonly SoundNote[];
}

/** Loops a sequence through a sound engine, a little ahead of the clock. */
export class Player {
  private readonly engine: SoundEngine;
  private readonly clock: Clock;
  private readonly ticker: Ticker;
  private run: Run | null = null;

  constructor(setup: { engine: SoundEngine; clock: Clock; ticker: Ticker }) {
    this.engine = setup.engine;
    this.clock = setup.clock;
    this.ticker = setup.ticker;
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

    const timeline = this.timelineFromNow(tempo);

    this.run = { timeline, sequence, byStep: groupByStep(sequence), nextStep: step(0), joined: [] };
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
   * Each part is compared on its own: one whose notes under the playhead
   * sound different, or end at another step, is released and its new notes
   * join at the next step, while the other parts ring on (ADR 0024, 0027).
   * A preview still sounding is released.
   */
  setSequence(sequence: Sequence, follow?: PositionMap): void {
    const run = this.run;

    if (run === null) return;

    if (this.refusal(sequence) !== null) {
      this.stop();

      return;
    }

    const now = this.clock.now();
    const absolute = stepAt(run.timeline, now);
    const position = this.loopPosition(run, absolute);
    const target = position === null ? null : this.newPosition(sequence, position, follow);
    const changed = this.changedParts(run, sequence, position, target);

    this.engine.cancelFrom(now);
    this.engine.releaseAll(now, 'preview');

    if (absolute !== null && target !== null) {
      const next = firstStepAtOrAfter(run.timeline, now);

      run.timeline = rebaseTimeline(run.timeline, next, step(target + next - absolute));
    }

    run.sequence = sequence;
    run.byStep = groupByStep(sequence);
    run.nextStep = firstStepAtOrAfter(run.timeline, now);
    this.carryOn(run, changed, now);
    this.schedule();
  }

  /**
   * Changes the step length. The next step keeps its time and the ones after
   * it follow `tempo`. What sounds now ends at the next step, where the rest
   * of its bar joins again with the new length. Stopped, it does nothing.
   */
  setTempo(tempo: Bpm): void {
    const run = this.run;

    if (run === null) return;

    const now = this.clock.now();
    const next = firstStepAtOrAfter(run.timeline, now);

    this.engine.cancelFrom(now);
    this.engine.releaseAll(stepTime(run.timeline, next));
    run.timeline = retime(run.timeline, next, secondsPerStep(tempo));
    run.nextStep = next;
    this.joinBar(run, step(0), null);
    this.schedule();
  }

  /** Sets how loud a part is, playing or stopped; no note changes. */
  setLevel(part: Part, level: Level): void {
    this.engine.setGain(part, levelGain(level));
  }

  stop(): void {
    const now = this.clock.now();

    this.run = null;
    this.ticker.stop();
    this.engine.cancelFrom(now);
    this.engine.releaseAll(now);
  }

  /** Hands every event over once, without the ticker or the loop. */
  preview(sequence: Sequence, tempo: Bpm): PlayOutcome {
    const refused = this.refusal(sequence);

    if (refused !== null) return refused;

    const timeline = this.timelineFromNow(tempo);

    for (const event of sequence.events) {
      const time = stepTime(timeline, event.start);

      this.engine.play(toNote({ event, channel: 'preview' }, timeline, time, event.length));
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

  private timelineFromNow(tempo: Bpm): Timeline {
    return {
      anchorStep: step(0),
      anchorTime: seconds(this.clock.now() + START_DELAY),
      stepLength: secondsPerStep(tempo),
    };
  }

  /** The step of the loop for an absolute step; null before the first step. */
  private loopPosition(run: Run, absolute: Step | null): Step | null {
    return absolute === null ? null : step(absolute % run.sequence.length);
  }

  /** Where the playhead goes in the new sequence. */
  private newPosition(sequence: Sequence, position: Step, follow?: PositionMap): Step {
    return step((follow?.(position) ?? position) % sequence.length);
  }

  /** The parts whose notes under the playhead differ in the new sequence. */
  private changedParts(
    run: Run,
    sequence: Sequence,
    from: Step | null,
    to: Step | null,
  ): ReadonlySet<Part> {
    if (from === null || to === null) return new Set();

    return changedParts(coveringAt(run.sequence, from), coveringAt(sequence, to), { from, to });
  }

  /**
   * After the cancel at `now`: the changed parts are released and join at
   * the next step; the others get back the rest of the bar joined at a step
   * still ahead, which the cancel dropped.
   */
  private carryOn(run: Run, changed: ReadonlySet<Channel>, now: Seconds): void {
    for (const channel of changed) this.engine.releaseAll(now, channel);

    for (const note of run.joined) {
      if (note.time >= now && !changed.has(note.channel)) this.engine.play(note);
    }

    this.joinBar(run, step(0), changed);
  }

  /**
   * Hands over what covers the next step but began earlier in its bar,
   * limited to what started at or after the step `since`, the earliest
   * absolute start to join, and to the `parts` given (all when null). The
   * other parts keep their notes in `run.joined`.
   */
  private joinBar(run: Run, since: Step, parts: ReadonlySet<Channel> | null): void {
    const loopStep = step(run.nextStep % run.sequence.length);
    const time = stepTime(run.timeline, run.nextStep);
    const joined = coveringAt(run.sequence, loopStep)
      .filter((e) => comparePlaces(e.start, position(loopStep)) < 0)
      .filter(
        (e) => comparePlaces(position(run.nextStep - loopStep + e.start), position(since)) >= 0,
      )
      .filter((e) => parts === null || parts.has(e.part))
      .map((e) => {
        const left = duration(e.start + e.length - loopStep);

        return toNote({ event: e, channel: e.part }, run.timeline, time, left);
      });

    joined.forEach((note) => {
      this.engine.play(note);
    });
    run.joined = [...run.joined.filter((n) => parts !== null && !parts.has(n.channel)), ...joined];
  }

  /**
   * Hands over every step that starts before now plus the lookahead. Steps
   * already past (a long gap between ticks) are skipped, and what still
   * sounds of the bar is joined instead. Stops when a sound is not loaded.
   */
  private schedule(): void {
    const run = this.run;

    if (run === null) return;

    if (this.refusal(run.sequence) !== null) {
      this.stop();

      return;
    }

    const now = this.clock.now();
    const first = firstStepAtOrAfter(run.timeline, now);

    if (run.nextStep < first) {
      const skipped = run.nextStep;

      run.nextStep = first;
      this.joinBar(run, skipped, null);
    }

    const end = firstStepAtOrAfter(run.timeline, seconds(now + LOOKAHEAD));

    while (run.nextStep < end) {
      const time = stepTime(run.timeline, run.nextStep);

      for (const event of run.byStep.get(step(run.nextStep % run.sequence.length)) ?? []) {
        this.engine.play(toNote({ event, channel: event.part }, run.timeline, time, event.length));
      }

      run.nextStep = step(run.nextStep + 1);
    }
  }
}
