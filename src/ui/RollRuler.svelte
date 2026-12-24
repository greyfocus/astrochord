<!--
  Above the notes: each bar's number and chord, which stay in view while any of the bar shows,
  and under them the counts, as a DAW numbers them.
-->
<script lang="ts">
  import type { Chord } from '$core/harmony';
  import { countLength, stepsPerBar } from '$core/time';
  import type { Meter } from '$core/time';

  import { barTitle, countLabel } from './roll-copy.js';
  import RollName from './RollName.svelte';

  interface Props {
    bars: number;
    chords: readonly Chord[];
    meter: Meter;
    stepWidth: number;
  }

  const { bars, chords, meter, stepWidth }: Props = $props();

  const size = $derived(stepsPerBar(meter));
  const countSteps = $derived(countLength(meter));
  const counts = $derived(Array.from({ length: size / countSteps }, (_, i) => i + 1));
</script>

<div class="ruler">
  <!-- By index: a bar is its place in the loop. -->
  {#each { length: bars }, bar (bar)}
    <div class="bar" data-bar={bar} style:width="{size * stepWidth}px">
      <div class="title">{barTitle(bar, chords[bar])}</div>
      <div class="counts">
        {#each counts as count (count)}
          <div class="count" data-count={count} style:width="{countSteps * stepWidth}px">
            <RollName text={countLabel(bar + 1, count)} />
          </div>
        {/each}
      </div>
    </div>
  {/each}
</div>

<style>
  .ruler {
    display: flex;
    line-height: var(--name-line);
    white-space: nowrap;
  }

  /* A shadow for the bar's line: a border would take width from its counts. */
  .bar {
    flex: none;
    box-shadow: inset 1px 0 0 var(--muted);
  }

  .title {
    position: sticky;
    left: var(--keys-width);
    width: max-content;
    padding: var(--space-xs) var(--name-inset) 0;
    font-weight: bold;
  }

  .counts {
    display: flex;
    color: var(--muted);
  }

  .count {
    flex: none;
    height: calc(var(--name-line) * 1em);
  }
</style>
