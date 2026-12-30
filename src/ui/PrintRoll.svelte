<!-- One part's roll on one line, drawn in points across A4's width inside margins of 10mm. -->
<script lang="ts">
  import type { Part } from '$core/arrangement';
  import type { PrintNote, PrintPart, PrintRoll } from '$core/print';
  import { displayName, midi } from '$core/theory';
  import type { Midi } from '$core/theory';
  import { comparePlaces } from '$core/time';
  import type { StepCount } from '$core/time';

  import { isBlackKey } from './keys.js';
  import { partName, rollName } from './print-copy.js';

  interface Props {
    roll: PrintRoll;
    /** What the part's rolls share on every line. */
    shared: PrintPart;
    /** The first line's length, which every line is drawn against. */
    width: StepCount;
    /** The bars on the line, from 0. */
    bars: readonly number[];
    /** Each bar's number and chord. */
    titles: readonly string[];
    /** What stands beside the part's name; empty for none. */
    detail: string;
    /** The line's notes in words, for who cannot see the drawing. */
    texts: readonly string[];
  }

  const { roll, shared, width, bars, titles, detail, texts }: Props = $props();

  const PAGE_WIDTH = 538;
  const KEYS_WIDTH = 31;
  /** Above the rows, for the part's label and the bars' titles. */
  const HEAD_HEIGHT = 24;
  const ROW_HEIGHT = 8;
  const LABEL_BASELINE = 8;
  const TITLE_BASELINE = 20;
  /** The room between a text and the line beside it. */
  const TEXT_GAP = 2;
  const LEAST_NOTE = 0.75;
  /** How far a note stays from its row's edges. */
  const NOTE_INSET = 0.75;
  /**
   * Kept free at the right. The last bar line is centred on the line's end, and Chromium lays a
   * printed page out some 1.5 points wider than it is and cuts what runs over.
   */
  const RIGHT_ROOM = 3;
  const ROW_LINE_WIDTH = 0.25;
  /** How deep the paper bites into the end of a note that goes on over a line's end. */
  const NOTCH_DEPTH = 2;
  /** A notch takes one of this many parts of a piece at most: a short one with two is seen. */
  const NOTCH_PARTS = 3;
  /** The paper left before a note that another of its pitch runs into, so that both are seen. */
  const BREAK_WIDTH = 0.75;

  const part: Part = $derived(roll.part);
  const name = $derived(rollName(part, bars));
  const pitches = $derived(
    Array.from({ length: shared.rows.high - shared.rows.low + 1 }, (_, i) =>
      midi(shared.rows.high - i),
    ),
  );
  const height = $derived(HEAD_HEIGHT + pitches.length * ROW_HEIGHT);
  const perStep = $derived((PAGE_WIDTH - KEYS_WIDTH - RIGHT_ROOM) / width);
  const starts = $derived(roll.grid.filter(({ line }) => line === 'bar'));
  /** Where the line's last bar ends. */
  const end = $derived(KEYS_WIDTH + (roll.grid.at(-1)?.at ?? 0) * perStep);

  const xOf = (at: number) => KEYS_WIDTH + at * perStep;
  const widthOf = ({ from, to }: PrintNote) => Math.max(LEAST_NOTE, (to - from) * perStep);
  const topOf = (pitch: Midi) => HEAD_HEIGHT + (shared.rows.high - pitch) * ROW_HEIGHT;

  /**
   * The notches of a note's cut ends: paper in a V from the edge, so that the end looks torn off
   * and not like the end or the start of a note.
   */
  function notchesOf(note: PrintNote) {
    const left = xOf(note.from);
    const right = left + widthOf(note);
    const top = topOf(note.pitch) + NOTE_INSET;
    const depth = Math.min(NOTCH_DEPTH, widthOf(note) / NOTCH_PARTS);

    const bottom = top + ROW_HEIGHT - 2 * NOTE_INSET;

    const from = (end: string, edge: number, tip: number) => {
      const corners = [
        [edge, top],
        [tip, (top + bottom) / 2],
        [edge, bottom],
      ];

      return { end, points: corners.join(' ') };
    };

    return [
      ...(note.cutStart ? [from('start', left, left + depth)] : []),
      ...(note.cutEnd ? [from('end', right, right - depth)] : []),
    ];
  }

  /** Whether another note of the pitch is still sounding, or only just ended, where this starts. */
  const runInto = (note: PrintNote) =>
    roll.notes.some(
      (other) =>
        other.pitch === note.pitch &&
        comparePlaces(other.from, note.from) < 0 &&
        comparePlaces(other.to, note.from) >= 0,
    );
</script>

<!-- The box scrolls sideways on a narrow screen, so the keyboard must reach it. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="box" role="region" aria-label={name} tabindex="0">
  <svg
    role="img"
    aria-label={name}
    data-part={part}
    viewBox="0 0 {PAGE_WIDTH} {height}"
    style:--ratio={PAGE_WIDTH / height}
  >
    <text class="label" x="0" y={LABEL_BASELINE}>
      <tspan class="part">{partName(part)}</tspan>{detail === '' ? '' : ` · ${detail}`}
    </text>
    {#each starts.slice(0, -1) as start, index (start.at)}
      <text class="title" x={xOf(start.at) + TEXT_GAP} y={TITLE_BASELINE}>{titles[index]}</text>
    {/each}
    {#each pitches as pitch (pitch)}
      {@const top = topOf(pitch)}
      {@const key = shared.names.get(pitch)}
      {#if isBlackKey(pitch)}
        <rect
          class="black"
          data-black={pitch}
          x={KEYS_WIDTH}
          y={top}
          width={end - KEYS_WIDTH}
          height={ROW_HEIGHT}
        />
      {/if}
      {@const under = top + ROW_HEIGHT - ROW_LINE_WIDTH / 2}
      <line class="row" x1={KEYS_WIDTH} x2={end} y1={under} y2={under} />
      {#if key !== undefined}
        <text class="key" x={KEYS_WIDTH - TEXT_GAP} y={top + ROW_HEIGHT / 2}>
          {displayName(key)}
        </text>
      {/if}
    {/each}
    <line class="row" x1={KEYS_WIDTH} x2={end} y1={HEAD_HEIGHT} y2={HEAD_HEIGHT} />
    {#each roll.grid as { at, line } (at)}
      <line data-line={line} x1={xOf(at)} x2={xOf(at)} y1={HEAD_HEIGHT} y2={height} />
    {/each}
    {#each roll.notes as note, index (index)}
      {@const top = topOf(note.pitch) + NOTE_INSET}
      {#if runInto(note)}
        <rect
          class="break"
          x={xOf(note.from) - BREAK_WIDTH}
          y={top}
          width={BREAK_WIDTH}
          height={ROW_HEIGHT - 2 * NOTE_INSET}
        />
      {/if}
      <rect
        class="note"
        data-note
        data-pitch={note.pitch}
        data-from={note.from}
        x={xOf(note.from)}
        y={top}
        width={widthOf(note)}
        height={ROW_HEIGHT - 2 * NOTE_INSET}
      />
      {#each notchesOf(note) as notch (notch.end)}
        <polygon class="break" data-cut={notch.end} points={notch.points} />
      {/each}
    {/each}
  </svg>
</div>
<ul class="visually-hidden">
  {#each texts as text (text)}
    <li>{text}</li>
  {/each}
</ul>

<style>
  .box {
    overflow-x: auto;
    break-inside: avoid;
  }

  svg {
    display: block;
    /* The whole width, or less where it would else be higher than the page: never split. */
    width: min(100%, calc(165mm * var(--ratio)));
    height: auto;
    font-size: 7.5px;
    /* Small text drawn to scale: hinted, its letters stand unevenly. */
    text-rendering: geometricPrecision;
  }

  @media screen {
    svg {
      /* Narrower, the names cannot be read: the box scrolls instead. */
      min-width: 36rem;
    }
  }

  @media print {
    .box {
      overflow: visible;
    }
  }

  text {
    fill: var(--print-text);
  }

  .part,
  .title {
    font-weight: bold;
  }

  .key {
    text-anchor: end;
    dominant-baseline: central;
  }

  .black {
    fill: var(--print-black-row);
  }

  .break {
    fill: var(--print-paper);
  }

  .note {
    fill: var(--print-chords);
  }

  [data-part='arp'] .note {
    fill: var(--print-arp);
  }

  [data-part='bass'] .note {
    fill: var(--print-bass);
  }

  [data-part='drums'] .note {
    fill: var(--print-drums);
  }

  .row {
    stroke: var(--print-step);
    stroke-width: 0.25;
  }

  [data-line='step'] {
    stroke: var(--print-step);
    stroke-width: 0.35;
  }

  [data-line='count'] {
    stroke: var(--print-count);
    stroke-width: 0.5;
  }

  [data-line='half'] {
    stroke: var(--print-count);
    stroke-width: 1;
  }

  [data-line='bar'] {
    stroke: var(--print-bar);
    stroke-width: 1;
  }
</style>
