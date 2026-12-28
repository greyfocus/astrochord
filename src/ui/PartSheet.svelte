<!--
  A part's sheet: the row of parts, to switch without closing, then what every part has (its
  switch, purpose, level, sound and shape), its own settings and, on compact screens, its notes.
-->
<script lang="ts">
  import { PARTS } from '$core/arrangement';
  import type { Part } from '$core/arrangement';
  import { barNotes, strumPaces } from '$core/readout';
  import { canStrum } from '$core/rhythm';
  import type { Level, Shape, SoundId, SoundInfo } from '$core/sound';

  import type { Actions } from './actions.js';
  import ArpPartBody from './ArpPartBody.svelte';
  import BassPartBody from './BassPartBody.svelte';
  import ChordsPartBody from './ChordsPartBody.svelte';
  import type { Conductor } from './conductor.svelte.js';
  import LevelSlider from './LevelSlider.svelte';
  import MoreRow from './MoreRow.svelte';
  import NoteList from './NoteList.svelte';
  import { partCells } from './part-cells.js';
  import { PART_PURPOSES, PARTS_LABEL, partRowLabel } from './part-copy.js';
  import type { Reveal } from './reveal.svelte.js';
  import { shownBar } from './shown-bar.js';
  import type { SoundChooser } from './sound-chooser.svelte.js';
  import ShapeField from './ShapeField.svelte';
  import SoundPicker from './SoundPicker.svelte';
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
    chooser: SoundChooser;
    reveal: Reveal;
    wide: boolean;
    onpart: (part: Part) => void;
  }

  const { part, studio, conductor, actions, chooser, reveal, wide, onpart }: Props = $props();

  const meter = $derived(studio.settings.meter);
  const cells = $derived(partCells(part, studio.parts.arp, meter));
  const notice = $derived(studio.soundNoticeOf[part]);
  const on = $derived(studio.partsOn[part]);
  const sound = $derived(studio.soundOf[part]);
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

  function isLoaded(id: SoundId): boolean {
    return studio.sounds.some((each) => each.id === id && chooser.isLoaded(each));
  }
</script>

{#snippet steps()}
  {#if sounds}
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
    />
    {#if strumLines !== null}
      <StepLines lines={strumLines} {bar} />
    {/if}
    {#if ringingLines !== null}
      <StepLines lines={ringingLines} {bar} />
    {/if}
  {/if}
{/snippet}

<div class="sheet-body">
  <div class="parts" role="group" aria-label={PARTS_LABEL}>
    {#each PARTS as each (each)}
      <button
        type="button"
        class="choice"
        aria-pressed={each === part}
        onclick={() => {
          onpart(each);
        }}
      >
        {partRowLabel(each, studio.partsOn[each])}
      </button>
    {/each}
  </div>
  <Switch
    label={PART_CAPTIONS[part]}
    {on}
    ontoggle={() => {
      actions.togglePart(part);
    }}
  />
  <p class="hint">{PART_PURPOSES[part]}</p>
  <!-- Outside what the switch disables: a part can be prepared before it is heard. -->
  <LevelSlider
    level={studio.parts.levels[part]}
    onchange={(level: Level) => {
      actions.changeLevel(part, level);
    }}
  />
  {#if notice !== null}
    <p class="hint">{notice}</p>
  {/if}
  <!--
    Outside what the switch disables: a sound that is downloading must stay cancellable. Built anew
    for each part: its open list, what it has announced and a slider being dragged belong to that part.
  -->
  {#key part}
    <SoundPicker
      {sound}
      sounds={studio.sounds}
      load={chooser.loads[part]}
      {isLoaded}
      onchoose={(chosen: SoundInfo) => {
        chooser.choose(part, chosen);
      }}
      oncancel={() => {
        chooser.cancel(part);
      }}
      onretry={() => {
        chooser.retry(part);
      }}
    />
    <ShapeField
      shape={studio.parts.shapes[part]}
      own={sound.envelope}
      onchange={(shape: Shape) => {
        actions.changeShape(part, shape);
      }}
    />
  {/key}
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
    {:else}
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
    {/if}
  </fieldset>
  {#if !wide && sounds}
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
  .sheet-body {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    min-width: 0;
  }

  .parts {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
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
