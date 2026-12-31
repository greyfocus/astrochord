<!--
  Which notes a part plays: its switch and purpose, its own settings, its steps and, on compact
  screens, its notes to copy.
-->
<script lang="ts">
  import { isPitched } from '$core/arrangement';
  import type { Part } from '$core/arrangement';
  import { barNotes, strumPaces } from '$core/readout';
  import { canStrum } from '$core/rhythm';

  import type { Actions } from './actions.js';
  import ArpPartBody from './ArpPartBody.svelte';
  import BassPartBody from './BassPartBody.svelte';
  import ChordsPartBody from './ChordsPartBody.svelte';
  import type { Conductor } from './conductor.svelte.js';
  import DrumGrid from './DrumGrid.svelte';
  import DrumPartBody from './DrumPartBody.svelte';
  import MoreRow from './MoreRow.svelte';
  import NoteList from './NoteList.svelte';
  import { partCells } from './part-cells.js';
  import { PART_PURPOSES } from './part-copy.js';
  import type { Reveal } from './reveal.svelte.js';
  import { shownBar } from './shown-bar.js';
  import StepGrid from './StepGrid.svelte';
  import StepLines from './StepLines.svelte';
  import Switch from './Switch.svelte';
  import type { Studio } from './studio.svelte.js';
  import {
    NOTES_TITLE,
    PART_CAPTIONS,
    ringingLine,
    stepsHint,
    STEPS_TITLE,
    strumLine,
  } from './views-copy.js';

  interface Props {
    part: Part;
    studio: Studio;
    conductor: Conductor;
    actions: Actions;
    reveal: Reveal;
    wide: boolean;
  }

  const { part, studio, conductor, actions, reveal, wide }: Props = $props();

  const meter = $derived(studio.settings.meter);
  const cells = $derived(partCells(part, studio.parts, meter));
  const on = $derived(studio.partsOn[part]);
  /** Whether there is anything of this part to show as notes. */
  const sounds = $derived(studio.chords.length > 0 && on);
  const bar = $derived(shownBar(conductor.currentBar, studio.selected, reveal.keptBar));
  const chordsPart = $derived(studio.parts.chords);
  /** The strum's line of each bar, for the gaps the squares are too coarse to show. */
  const strumLines = $derived(
    part === 'chords' && chordsPart.strum !== 'off' && canStrum(chordsPart.pattern)
      ? studio.chords.map((_, index) => strumLine(strumPaces(studio.sequence, index, meter)))
      : null,
  );
  /** The ringing notes' line of each bar, where the rhythm has notes the squares leave out. */
  const ringingLines = $derived(
    part === 'chords' && chordsPart.pattern === 'tied'
      ? barNotes(studio.sequence, part, meter).map(ringingLine)
      : null,
  );
  let notesOpen = $state(false);
</script>

{#snippet steps()}
  {#if sounds && !isPitched(part)}
    <h3>{STEPS_TITLE}</h3>
    <DrumGrid
      sequence={studio.sequence}
      {meter}
      {cells}
      position={conductor.position}
      swing={studio.settings.swing}
    />
  {:else if sounds && isPitched(part)}
    <h3>{STEPS_TITLE}</h3>
    <p class="hint">{stepsHint(cells, meter)}</p>
    <StepGrid
      sequence={studio.sequence}
      chords={studio.chords}
      {part}
      {bar}
      {meter}
      {cells}
      position={conductor.position}
      swing={studio.settings.swing}
    />
    {#if strumLines !== null}
      <StepLines lines={strumLines} {bar} />
    {/if}
    {#if ringingLines !== null}
      <StepLines lines={ringingLines} {bar} />
    {/if}
  {/if}
{/snippet}

<div class="part-notes">
  <Switch
    label={PART_CAPTIONS[part]}
    {on}
    ontoggle={() => {
      actions.togglePart(part);
    }}
  />
  <p class="hint">{PART_PURPOSES[part]}</p>
  <fieldset disabled={!on}>
    {#if part === 'chords'}
      <ChordsPartBody
        settings={studio.parts.chords}
        onchange={actions.changeChordPart}
        onroll={actions.rollChordPart}
        {steps}
        oninvent={actions.inventChords}
        moreOpen={reveal.moreOpen.chords}
        onmore={() => {
          reveal.moreOpen.chords = !reveal.moreOpen.chords;
        }}
      />
    {:else if part === 'arp'}
      <ArpPartBody
        settings={studio.parts.arp}
        {meter}
        onchange={actions.changeArp}
        onroll={actions.rollArpSeed}
        {steps}
        moreOpen={reveal.moreOpen.arp}
        onmore={() => {
          reveal.moreOpen.arp = !reveal.moreOpen.arp;
        }}
      />
    {:else if part === 'bass'}
      <BassPartBody
        settings={studio.parts.bass}
        onchange={actions.changeBass}
        onroll={actions.rollBass}
        {steps}
        moreOpen={reveal.moreOpen.bass}
        onmore={() => {
          reveal.moreOpen.bass = !reveal.moreOpen.bass;
        }}
      />
    {:else}
      <DrumPartBody
        settings={studio.parts.drums}
        {meter}
        onchange={actions.changeDrums}
        onroll={actions.rollBeat}
        oninvent={actions.inventBeat}
        {steps}
        moreOpen={reveal.moreOpen.drums}
        onmore={() => {
          reveal.moreOpen.drums = !reveal.moreOpen.drums;
        }}
      />
    {/if}
  </fieldset>
  {#if !wide && sounds && isPitched(part)}
    <MoreRow
      label={NOTES_TITLE}
      open={notesOpen}
      ontoggle={() => {
        notesOpen = !notesOpen;
      }}
    >
      <NoteList
        sequence={studio.sequence}
        chords={studio.chords}
        {meter}
        current={conductor.currentBar}
        {part}
        walking={studio.parts.bass.pattern === 'walking'}
        titled={false}
      />
    </MoreRow>
  {/if}
</div>

<style>
  .part-notes {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    min-width: 0;
  }

  fieldset {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }

  fieldset:disabled {
    opacity: var(--disabled-opacity);
  }

  h3 {
    margin: var(--space-s) 0 0;
    font-size: var(--body-text);
  }
</style>
