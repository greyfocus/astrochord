<!--
  What the drums' roll on the page to print has of its own: each drum's name and key at the left,
  the hits at three strengths, told apart without colour, and a sample of each beside the part's
  name.
-->
<svelte:options namespace="svg" />

<script lang="ts">
  import { STRENGTHS, strengthOf } from '$core/drums';
  import type { Strength } from '$core/drums';
  import type { PrintNote } from '$core/print';
  import type { Midi } from '$core/theory';
  import type { Position } from '$core/time';

  import { drumNameLines, drumRowNames } from './drum-copy.js';

  interface Props {
    notes: readonly PrintNote[];
    /** From the top. */
    rows: readonly Midi[];
    rowHeight: number;
    /** What stands beside the part's name, after the samples; empty for nothing. */
    words: string;
    /** Where the names end. */
    namesEnd: number;
    xOf: (at: Position) => number;
    topOf: (pitch: Midi) => number;
  }

  const { notes, rows, rowHeight, words, namesEnd, xOf, topOf }: Props = $props();

  /** From the middle of one of a name's two lines to the middle of the other. */
  const LINE_STEP = 7.5;
  const HIT_HEIGHT = 10;
  /** How far a hit starts into its cell, and how much narrower than it is. */
  const HIT_INSET = 0.5;
  const HIT_GAP = 1.75;
  const LEAST_HIT = 0.75;

  /**
   * Where each strength's sample starts on the part's label line, its word after it: the words differ in length, and the space after each is alike.
   */
  const SAMPLE_STARTS: Readonly<Record<Strength, number>> = { loud: 40, normal: 76, soft: 121 };
  const SAMPLE_WIDTH = 8;
  const SAMPLE_HEIGHT = 6.5;
  const SAMPLE_TOP = 1.75;
  const SAMPLE_GAP = 2;
  const LABEL_BASELINE = 8;
  /** Past the last sample's word. */
  const WORDS_START = 170;

  const names = $derived(drumRowNames(rows));

  const hitWidth = ({ from, to }: PrintNote) => Math.max(LEAST_HIT, xOf(to) - xOf(from) - HIT_GAP);
</script>

{#each STRENGTHS as strength (strength)}
  {@const x = SAMPLE_STARTS[strength]}
  <rect
    class="hit"
    data-sample={strength}
    {x}
    y={SAMPLE_TOP}
    width={SAMPLE_WIDTH}
    height={SAMPLE_HEIGHT}
  />
  <text class="strength" x={x + SAMPLE_WIDTH + SAMPLE_GAP} y={LABEL_BASELINE}>{strength}</text>
{/each}
{#if words !== ''}
  <text class="swing" x={WORDS_START} y={LABEL_BASELINE}>{words}</text>
{/if}
{#each names as row (row.pitch)}
  {@const middle = topOf(row.pitch) + rowHeight / 2}
  {@const lines = drumNameLines(row)}
  <text class="key">
    <tspan x={namesEnd} y={middle - LINE_STEP / 2}>{lines[0]}</tspan>
    <tspan x={namesEnd} y={middle + LINE_STEP / 2}>{lines[1]}</tspan>
  </text>
{/each}
{#each notes as note, index (index)}
  <rect
    class="hit"
    data-note
    data-strength={strengthOf(note.velocity)}
    data-pitch={note.pitch}
    data-from={note.from}
    x={xOf(note.from) + HIT_INSET}
    y={topOf(note.pitch) + (rowHeight - HIT_HEIGHT) / 2}
    width={hitWidth(note)}
    height={HIT_HEIGHT}
  />
{/each}

<style>
  text {
    fill: var(--print-text);
  }

  .key {
    text-anchor: end;
    dominant-baseline: central;
  }

  .hit {
    stroke: var(--print-drums);
    stroke-width: 0.75;
  }

  [data-sample='loud'],
  [data-strength='loud'] {
    fill: var(--print-drums);
  }

  [data-sample='normal'],
  [data-strength='normal'] {
    fill: color-mix(in srgb, var(--print-drums) 45%, var(--print-paper));
  }

  [data-sample='soft'],
  [data-strength='soft'] {
    fill: var(--print-paper);
  }
</style>
