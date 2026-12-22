<!--
  A part's sheet: the row of parts, to switch without closing, then that part's controls and, on
  compact screens, its notes.
-->
<script lang="ts">
  import { PARTS } from '$core/arrangement';
  import type { Part } from '$core/arrangement';
  import type { SoundId, SoundInfo } from '$core/sound';

  import type { Actions } from './actions.js';
  import ArpPartBody from './ArpPartBody.svelte';
  import ChordsPartBody from './ChordsPartBody.svelte';
  import type { Conductor } from './conductor.svelte.js';
  import MoreRow from './MoreRow.svelte';
  import NoteList from './NoteList.svelte';
  import { PARTS_LABEL, partRowLabel } from './part-copy.js';
  import type { Reveal } from './reveal.svelte.js';
  import { shownBar } from './shown-bar.js';
  import type { SoundChooser } from './sound-chooser.svelte.js';
  import SoundPicker from './SoundPicker.svelte';
  import StepGrid from './StepGrid.svelte';
  import type { Studio } from './studio.svelte.js';
  import { NOTES_TITLE, STEPS_HINT, STEPS_TITLE } from './views-copy.js';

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
  const notice = $derived(studio.soundNoticeOf[part]);
  /** Whether there is anything of this part to show as notes. */
  const sounds = $derived(studio.chords.length > 0 && (part === 'chords' || studio.parts.arp.on));
  let notesOpen = $state(false);

  function isLoaded(id: SoundId): boolean {
    return studio.sounds.some((sound) => sound.id === id && chooser.isLoaded(sound));
  }
</script>

{#snippet steps()}
  {#if sounds}
    <h3>{STEPS_TITLE}</h3>
    <p class="hint">{STEPS_HINT}</p>
    <StepGrid
      sequence={studio.sequence}
      chords={studio.chords}
      {part}
      bar={shownBar(conductor.currentBar, studio.selected, reveal.keptBar)}
      {meter}
      position={conductor.position}
    />
  {/if}
{/snippet}

{#snippet picker()}
  <SoundPicker
    sound={part === 'chords' ? studio.chordSound : studio.arpSound}
    sounds={studio.sounds}
    load={chooser.loads[part]}
    {isLoaded}
    onchoose={(sound: SoundInfo) => {
      chooser.choose(part, sound);
    }}
    oncancel={() => {
      chooser.cancel(part);
    }}
    onretry={() => {
      chooser.retry(part);
    }}
  />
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
        {partRowLabel(each, studio.parts.arp.on)}
      </button>
    {/each}
  </div>
  {#if notice !== null}
    <p class="hint">{notice}</p>
  {/if}
  {#if part === 'chords'}
    <ChordsPartBody
      settings={studio.parts.chords}
      {picker}
      onchange={actions.changeChordPart}
      onroll={actions.rollChordPart}
      {steps}
    />
  {:else}
    <ArpPartBody
      settings={studio.parts.arp}
      {picker}
      {meter}
      onchange={actions.changeArp}
      onroll={actions.rollArpSeed}
      {steps}
      moreOpen={reveal.moreOpen.arp}
      onmore={() => {
        reveal.moreOpen.arp = !reveal.moreOpen.arp;
      }}
    />
  {/if}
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

  h3 {
    margin: var(--space-s) 0 0;
    font-size: var(--body-text);
  }
</style>
