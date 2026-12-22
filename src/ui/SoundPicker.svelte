<!--
  A part's Sound control: a button naming its sound, which shows the catalogue's sounds in place.
  A sound being downloaded says so in its row.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';

  import type { SoundId, SoundInfo } from '$core/sound';

  import MoreRow from './MoreRow.svelte';
  import type { SoundLoad } from './sound-chooser.svelte.js';
  import {
    CANCEL_LOAD_LABEL,
    LOAD_FAILED,
    LOAD_FAILED_SHORT,
    loadedPercent,
    loadEnded,
    loadingLabel,
    loadingName,
    loadStarted,
    soundLabel,
    soundSize,
    TRY_AGAIN_LABEL,
  } from './sound-copy.js';

  interface Props {
    /** The sound the part plays: the saved one, or the one that replaces it. */
    sound: SoundInfo;
    sounds: readonly SoundInfo[];
    load: SoundLoad | null;
    isLoaded: (id: SoundId) => boolean;
    onchoose: (sound: SoundInfo) => void;
    oncancel: () => void;
    onretry: () => void;
  }

  const { sound, sounds, load, isLoaded, onchoose, oncancel, onretry }: Props = $props();

  // A download under way, or failed, is in sight when the sheet opens.
  let open = $state(untrack(() => load !== null));

  /** Changes when a row gains or loses its button, not with each step of progress. */
  const stage = $derived(load === null ? '' : `${load.sound} ${load.status}`);
  let shown = untrack(() => stage);
  let loadingSound = untrack(() => load?.sound);
  /** What a screen reader is told: a load's start, its failure or its end, not its progress. */
  let announced = $state('');

  const nameOf = (id: SoundId | undefined): string =>
    sounds.find((each) => each.id === id)?.name ?? '';

  /** Says nothing of a load that was cancelled: its sound is not ready, even if it is the part's. */
  function announcement(before: SoundId | undefined): string {
    if (load === null)
      return before === sound.id && isLoaded(sound.id) ? loadEnded(sound.name) : '';

    return load.status === 'failed' ? LOAD_FAILED : loadStarted(nameOf(load.sound));
  }

  const summary = $derived.by(() => {
    if (open || load === null) return '';

    return ` · ${load.status === 'loading' ? loadingLabel(load.fraction) : LOAD_FAILED_SHORT}`;
  });

  // Cancel and Try again go when the load changes: their row takes the focus they had.
  $effect.pre(() => {
    if (stage === shown) return;

    shown = stage;
    announced = announcement(loadingSound);
    loadingSound = load?.sound;

    const focused = document.activeElement;
    const row = focused?.closest('.load')?.parentElement?.querySelector('button');

    if (!row) return;

    void tick().then(() => {
      if (focused?.isConnected !== true) row.focus({ preventScroll: true });
    });
  });
</script>

<MoreRow
  label={soundLabel(sound.name)}
  {summary}
  {open}
  ontoggle={() => {
    open = !open;
  }}
>
  <ul>
    {#each sounds as each (each.id)}
      <li>
        <button
          type="button"
          class="choice"
          aria-pressed={each.id === sound.id}
          onclick={() => {
            onchoose(each);
          }}
        >
          <span class="name">{each.name}</span>
          {#if each.downloadBytes > 0 && !isLoaded(each.id)}
            <span class="size">{soundSize(each.downloadBytes)}</span>
          {/if}
          <span class="character">{each.character}</span>
        </button>
        {#if load?.sound === each.id}
          <div class="load">
            {#if load.status === 'loading'}
              <span
                role="progressbar"
                aria-label={loadingName(each.name)}
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow={loadedPercent(load.fraction)}
              >
                {loadingLabel(load.fraction)}
              </span>
              <button type="button" class="choice" onclick={oncancel}>{CANCEL_LOAD_LABEL}</button>
            {:else}
              <span>{LOAD_FAILED}</span>
              <button type="button" class="choice" onclick={onretry}>{TRY_AGAIN_LABEL}</button>
            {/if}
          </div>
        {/if}
      </li>
    {/each}
  </ul>
</MoreRow>
<!-- Always here, list open or not: a region added along with its text is not announced. -->
<p class="visually-hidden" role="status">{announced}</p>

<style>
  ul {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li button[aria-pressed] {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    column-gap: var(--space-s);
    width: 100%;
    text-align: start;
  }

  .size,
  .character {
    font-size: var(--small-text);
    color: var(--muted);
  }

  .character {
    flex-basis: 100%;
  }

  .load {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-s);
    margin-top: var(--space-xs);
    font-size: var(--small-text);
  }
</style>
