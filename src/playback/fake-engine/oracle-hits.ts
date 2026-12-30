/**
 * Which hits of the drums sound while loops are swapped and the tempo changes. A hit is struck by
 * the loop in effect where it starts, at the tempo there, and no edit or later tempo touches it
 * (ADR 0038): only a release does, when the drums are switched off or a new loop takes over.
 */
import type { NoteEvent, Sequence } from '$core/arrangement';
import { DRUM_KEYS } from '$core/drums';

import { HIT_RINGS_SECONDS } from './fake-engine';
import type { TempoMap } from './tempo-map';

/** Within a nanosecond. */
const SAME_TIME = 1e-9;

/** From one edit to the next: the loop, and where the timeline's steps fall in it. */
export interface HitSpan {
  readonly from: number;
  readonly loop: Sequence;
  readonly offset: number;
}

/**
 * What rang at `at` ends there, and no hit from then to `until` is struck: the tail of a loop
 * whose drums were switched off while the next one waited.
 */
export interface Release {
  readonly at: number;
  readonly until: number;
}

export interface Hit {
  readonly pitch: number;
  readonly start: number;
  readonly end: number;
}

/** The hits a span strikes in the pass of its loop that starts at the absolute step `pass`. */
function hitsIn(span: HitSpan, pass: number, tempos: TempoMap): readonly Hit[] {
  const hit = (e: NoteEvent): Hit => {
    const at = pass + e.start;
    const start = tempos.timeOf(at);
    const rings = e.pitch === DRUM_KEYS.open ? e.length * tempos.lengthAt(at) : HIT_RINGS_SECONDS;

    return { pitch: e.pitch, start, end: start + rings };
  };

  return span.loop.events.filter((e) => e.part === 'drums').map(hit);
}

/** A span's hits that start in it, which lasts from its edit to `until`. */
function struckBy(span: HitSpan, until: number, tempos: TempoMap): readonly Hit[] {
  const { from, loop, offset } = span;
  const passOf = (time: number) =>
    Math.floor((Math.max(0, tempos.stepsAt(time)) + offset) / loop.length);
  const first = passOf(from);

  return Array.from({ length: Math.max(0, passOf(until) - first + 1) }, (_, i) => first + i)
    .flatMap((pass) => hitsIn(span, pass * loop.length - offset, tempos))
    .filter((h) => h.start > from - SAME_TIME && h.start < until - SAME_TIME);
}

/** A hit as the releases leave it: null when it is never struck. */
function released(hit: Hit, releases: readonly Release[]): Hit | null {
  if (releases.some((r) => hit.start > r.at - SAME_TIME && hit.start < r.until - SAME_TIME))
    return null;

  const ends = releases.filter((r) => hit.start < r.at - SAME_TIME).map((r) => r.at);

  return { ...hit, end: Math.min(hit.end, ...ends) };
}

/** Every hit struck before `horizon`, as long as it rings. */
export function hitsUntil(
  {
    spans,
    releases,
  }: { readonly spans: readonly HitSpan[]; readonly releases: readonly Release[] },
  horizon: number,
  tempos: TempoMap,
): readonly Hit[] {
  return spans
    .flatMap((span, i) => struckBy(span, spans[i + 1]?.from ?? horizon, tempos))
    .flatMap((hit) => released(hit, releases) ?? []);
}
