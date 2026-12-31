/**
 * What must sound of each part while loops are swapped and the tempo changes, worked out apart
 * from the player: it knows the loops, the tempo changes and when a part is silent after an edit
 * that changed it (ADR 0024, 0028), and what a loop with swing leaves sounding up to the next
 * eighth or over it (ADR 0039). The drums are apart: their hits ring out (`oracle-hits`).
 */
import { PARTS } from '$core/arrangement';
import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import { NO_SWING } from '$core/swing';
import type { Swing } from '$core/swing';
import { step } from '$core/time';
import type { Bpm } from '$core/time';
import type { Change } from '$playback/player';

import { hitsUntil } from './oracle-hits';
import type { Hit, Release } from './oracle-hits';
import { HeldNotes, SAME_PLACE, SAME_TIME, keptMute, passStart } from './oracle-epochs';
import type { Epoch, Mute, Placed, Sounding } from './oracle-epochs';
import { carriedOver, likeEnds } from './oracle-swing';
import { TempoMap } from './tempo-map';

/** How far past a time asked for the hits are worked out, in seconds, to serve the next ones. */
const HITS_AHEAD = 10;

/** Enough to tell two ends apart, coarse enough that rounding errors print alike. */
const DECIMALS = 4;

type Edit = Omit<Partial<Change>, 'follow'> & Pick<Change, 'follow'>;

/** Steps in an eighth note. */
const EIGHTH = 2;

const HELD_PARTS = PARTS.filter((part) => part !== 'drums');

/** The notes of a part by sound, pitch, loudness and how much of each is left. */
const left = (events: readonly NoteEvent[], at: number) =>
  events
    .map((e) =>
      [e.sound, e.pitch, e.velocity, (e.start + e.length - at).toFixed(DECIMALS)].join(':'),
    )
    .sort()
    .join();

export class Oracle {
  private readonly tempos = new TempoMap();
  private readonly held = new HeldNotes(this.tempos);
  private readonly epochs: Epoch[];
  private readonly releases: Release[] = [];
  /** The hits as last worked out, up to a time; null after a change. */
  private hits: { readonly horizon: number; readonly struck: readonly Hit[] } | null = null;

  /** Where the last change of tempo takes hold. */
  private retimedAt = -1;

  constructor(loop: Sequence, swing: Swing = NO_SWING) {
    this.epochs = [
      { from: 0, loop, swing, offset: 0, mutes: new Map(), carried: [], released: null },
    ];
  }

  timeOf(steps: number): number {
    return this.tempos.timeOf(steps);
  }

  stepAtOrAfter(time: number): number {
    return this.tempos.stepAtOrAfter(time);
  }

  /** The start of the next note of the loop after `time`, for edits that land on one. */
  noteAfter(time: number): number {
    const { loop, offset } = this.epochAt(time);
    const at = this.tempos.stepsAt(time) + offset;
    const loopStart = Math.floor(at / loop.length) * loop.length;
    const starts = loop.events.flatMap((e) => [loopStart + e.start, loopStart + loop.length]);

    return this.timeOf(Math.min(...starts.filter((s) => s > at + SAME_PLACE)) - offset);
  }

  /** Every note held then ends where the tempo takes hold, and the rest of it joins there. */
  changeTempo(time: number, tempo: number): void {
    const waiting = this.waiting(time);
    const at = this.joinStep(time, waiting ?? this.epochAt(time), waiting !== null);

    this.hits = null;
    this.tempos.change(time, tempo, at);
    this.retimedAt = this.timeOf(at);

    const last = this.epochs.pop();

    if (last === undefined) return;

    const until = this.retimedAt;
    const mutes = [...last.mutes].map(
      ([part, mute]) => [part, { ...mute, until: Math.min(mute.until, until) }] as const,
    );

    this.epochs.push(
      waiting === null
        ? {
            ...last,
            mutes: new Map(mutes),
            carried: last.carried.map((c) => ({ ...c, until: Math.min(c.until, until) })),
          }
        : { ...last, mutes: new Map(), carried: [], released: last.released && new Set(PARTS) },
    );
  }

  /**
   * From the next step on, `loop` sounds from its step 0 at `tempo`; until then the loop before
   * it does.
   */
  replace(time: number, loop: Sequence, tempo: Bpm, swing: Swing = NO_SWING): void {
    const next = this.stepAtOrAfter(time);

    if (this.waiting(time) !== null) this.epochs.pop();

    this.hits = null;
    this.tempos.change(time, tempo, next);
    this.retimedAt = -1;

    const from = this.timeOf(next);

    // Hits dropped up to where a loop that waited would have started are the new loop's to strike.
    this.releases.splice(
      0,
      Infinity,
      ...this.releases.map((each) => ({ ...each, until: Math.min(each.until, from) })),
      { at: from, until: from },
    );
    this.epochs.push({
      from,
      loop,
      swing,
      offset: -next,
      mutes: new Map(),
      carried: [],
      released: null,
    });
  }

  /**
   * While a loop waits to start, an edit changes that one. `off` names the parts switched off;
   * without a `swing` the loop keeps its own.
   */
  edit(time: number, loop: Sequence, { follow, off, swing: given }: Edit = {}): void {
    const waiting = this.waiting(time);
    const old = waiting ?? this.epochAt(time);
    const swing = given ?? old.swing;

    this.switchOff(time, off);

    if (waiting?.released === null) {
      this.epochs.splice(-1, 1, { ...waiting, loop, swing });

      return;
    }

    const absolute = Math.floor(this.tempos.stepsAt(time) + SAME_PLACE);
    const from = (absolute + old.offset) % old.loop.length;
    const to = (follow?.(step(from)) ?? from) % loop.length;
    const next = { loop, swing, offset: to - absolute };

    if (waiting !== null || swing !== old.swing) this.epochs.push(this.swungFrom(time, next));
    else this.epochs.push(this.editedFrom(time, old, next));
  }

  /** The loop from an edit on that leaves the swing as it is. */
  private editedFrom(time: number, old: Epoch, next: Placed & Pick<Epoch, 'swing'>): Epoch {
    const steps = this.tempos.stepsAt(time);
    const until = this.timeOf(this.joinStep(time, old, false));
    const places = { was: steps + old.offset, is: steps + next.offset };
    const mutes = new Map(old.mutes);
    const carried: Sounding[] = [];

    for (const part of HELD_PARTS) {
      const was = this.held.begun(old, part, time);
      const is = this.held.begun(next, part, time);
      const mute = mutes.get(part);

      if (left(was, places.was % old.loop.length) !== left(is, places.is % next.loop.length)) {
        const sounding = next.swing === NO_SWING ? [] : this.held.at(time, part, old);

        mutes.set(part, { before: time, until, rings: new Set() });
        carried.push(
          ...sounding
            .filter((note) => note.start < time - SAME_TIME)
            .map((note) => ({ ...note, until: Math.min(note.until, until) })),
        );

        continue;
      }

      carried.push(...old.carried.filter((note) => note.part === part));

      if (mute === undefined || was.length === 0) continue;

      const pass = passStart(old, steps + SAME_PLACE);
      const kept = keptMute(mute, time, was, (e) => this.held.hushes(mute, pass, e));

      if (kept === null) mutes.delete(part);
      else mutes.set(part, kept);
    }

    return {
      ...next,
      from: time,
      mutes,
      carried: carried.map((note) => this.held.cutShort(note, next, { time, to: until })),
      released: null,
    };
  }

  /** A loop with a new swing, from the next eighth on; it takes the place of one that waits. */
  private swungFrom(time: number, next: Placed & Pick<Epoch, 'swing'>): Epoch {
    const waited = this.waiting(time) === null ? undefined : this.epochs.pop();
    const old = this.epochAt(time);
    const at = this.joinStep(time, old, true);
    const from = this.timeOf(at);
    const passes = {
      before: { loop: old.loop, start: passStart(old, at) },
      after: { loop: next.loop, start: passStart(next, at) },
    };
    const released = new Set(waited?.released);
    const mutes = new Map<Part, Mute>();
    const carried: Sounding[] = [];

    for (const part of HELD_PARTS) {
      const ends = released.has(part) ? null : likeEnds(part, at, passes);

      if (ends === null) {
        released.add(part);

        continue;
      }

      const times = new Map([...ends].map(([pitch, end]) => [pitch, this.timeOf(end)]));
      // After an earlier change that waited, each has the end that one gave it.
      const sounding =
        waited?.carried.filter((note) => note.part === part) ??
        this.soundingOver(from, part, old, time);
      const onwards = carriedOver(sounding, times, time);
      const joined = [...times.keys()].filter((pitch) => !onwards.some((c) => c.pitch === pitch));

      carried.push(...onwards);
      mutes.set(part, { before: from, until: Infinity, rings: new Set(joined) });
    }

    return { ...next, from, mutes, carried, released };
  }

  /** Silences what rings of the drums when `off` names them; an edit changes the hits to come. */
  private switchOff(time: number, off?: ReadonlySet<Part>): void {
    this.hits = null;

    if (off?.has('drums') !== true) return;

    this.releases.push({ at: time, until: this.waiting(time)?.from ?? time });
  }

  /**
   * Where the playhead is at `time`, in the loop set last, which may not have started yet; null
   * before the first step.
   */
  positionAt(time: number): number | null {
    const last = this.epochs.at(-1);
    const steps = this.tempos.stepsAt(time);

    if (last === undefined || steps < 0 || steps + last.offset < -SAME_PLACE) return null;

    return (steps + last.offset) % last.loop.length;
  }

  /** The pitches of a part sounding at `time`, lowest first, a pitch twice if two notes have it. */
  pitchesAt(time: number, part: Part): string {
    if (this.tempos.stepsAt(time) < 0) return '';

    if (part === 'drums') {
      return this.ringingAt(time);
    }

    return this.held
      .at(time, part, this.epochAt(time))
      .map((c) => c.pitch)
      .sort((a, b) => a - b)
      .join();
  }

  /**
   * The notes of a part that sound over `at` in the loop before, seen from `time`: none that a
   * new tempo ends there. One that joins in between starts there.
   */
  private soundingOver(at: number, part: Part, old: Epoch, time: number): readonly Sounding[] {
    if (this.retimedAt > at - SAME_TIME) return [];

    const joinedAt = this.retimedAt > time - SAME_TIME ? this.retimedAt : 0;

    return this.held
      .at(at - SAME_PLACE, part, old)
      .filter((c) => c.until > at + SAME_PLACE)
      .map((c) => ({ ...c, start: Math.max(c.start, joinedAt) }));
  }

  /** The next step, or where the loop has swing or waits for a new one, the next eighth. */
  private joinStep(time: number, { swing, offset }: Epoch, waits: boolean): number {
    const next = this.stepAtOrAfter(time);
    const isOdd = Math.abs((next + offset) % EIGHTH) === 1;

    return (waits || swing !== NO_SWING) && isOdd ? next + 1 : next;
  }

  /** The keys of the drums sounding at `time`, a key twice if two hits have it. */
  private ringingAt(time: number): string {
    if (this.hits === null || time >= this.hits.horizon) {
      const horizon = time + HITS_AHEAD;
      const history = { spans: this.epochs, releases: this.releases };

      this.hits = { horizon, struck: hitsUntil(history, horizon, this.tempos) };
    }

    return this.hits.struck
      .filter((h) => h.start <= time && time < h.end)
      .map((h) => h.pitch)
      .sort((a, b) => a - b)
      .join();
  }

  /** The epoch of a loop that has not started at `time`; null when there is none. */
  private waiting(time: number): Epoch | null {
    const last = this.epochs.at(-1);

    if (last === undefined) return null;

    // A new swing can still be changed at the very eighth it starts on, where its notes join.
    const margin = last.released === null ? SAME_TIME : -SAME_TIME;

    return last.from > time + margin ? last : null;
  }

  private epochAt(time: number): Epoch {
    const begun = this.epochs.filter((e) => e.from <= time + SAME_TIME);
    const found = begun.at(-1) ?? this.epochs[0];

    if (found === undefined) throw new Error('No epoch');

    return found;
  }
}
