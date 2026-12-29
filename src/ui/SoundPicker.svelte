<!--
  A part's Sound control: a field naming its sound, which opens a list of the catalogue's sounds
  over what is below it.
  A sound being downloaded says so in its row.
-->
<script lang="ts">
  import { tick, untrack } from 'svelte';

  import type { SoundId, SoundInfo } from '$core/sound';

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
    SOUND_FIELD_LABEL,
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
  const id = $props.id();

  // A download under way, or failed, is in sight when the part's sound opens.
  let open = $state(untrack(() => load !== null));
  let box = $state<HTMLElement>();
  let toggle = $state<HTMLElement>();

  function close(): void {
    open = false;
    toggle?.focus({ preventScroll: true });
  }

  /** One that must be downloaded first keeps the list open, which shows how far it is. */
  function choose(chosen: SoundInfo): void {
    if (chosen.downloadBytes === 0 || isLoaded(chosen.id)) close();

    onchoose(chosen);
  }

  /** Play lets the sounds be heard as they are chosen, so using it leaves the list as it is. */
  function leave({ target }: Event): void {
    if (!(target instanceof Element) || target.closest('.play') !== null) return;

    if (box?.contains(target) === false) open = false;
  }

  /** Before the page's own Escape, which closes the panel. */
  function escape(event: KeyboardEvent): void {
    if (!open || event.key !== 'Escape') return;

    // What opened over the page since has it first.
    if (event.target instanceof Element && event.target.closest('dialog') !== null) return;

    event.preventDefault();
    close();
  }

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

<svelte:window
  onpointerdown={leave}
  onfocusin={(event: FocusEvent) => {
    // The heading is given it as the sound opens, when a download already shows in the list.
    if (!(event.target instanceof HTMLHeadingElement)) leave(event);
  }}
  onkeydowncapture={escape}
/>

<div class="field">
  <span id="{id}-label">{SOUND_FIELD_LABEL}</span>
  <div class="box" bind:this={box}>
    <button
      type="button"
      class="choice toggle"
      bind:this={toggle}
      class:open
      aria-label="{soundLabel(sound.name)}{summary}"
      aria-expanded={open}
      onclick={() => {
        open = !open;
      }}
    >
      <span>{sound.name}{summary}</span>
      <span class="arrow" aria-hidden="true">▾</span>
    </button>
    {#if open}
      <ul aria-labelledby="{id}-label">
        {#each sounds as each (each.id)}
          <li>
            <button
              type="button"
              class="choice"
              aria-pressed={each.id === sound.id}
              onclick={() => {
                choose(each);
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
                  <button type="button" class="choice" onclick={oncancel}>
                    {CANCEL_LOAD_LABEL}
                  </button>
                {:else}
                  <span>{LOAD_FAILED}</span>
                  <button type="button" class="choice" onclick={onretry}>{TRY_AGAIN_LABEL}</button>
                {/if}
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</div>
<!-- Always here, list open or not: a region added along with its text is not announced. -->
<p class="visually-hidden" role="status">{announced}</p>

<style>
  .box {
    position: relative;
    border: var(--control-border);
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
  }

  /* The box and the list have the borders: no button in them looks like one of its own. */
  .box button.toggle,
  li button[aria-pressed] {
    width: 100%;
    border: 0;
    background: none;
    text-align: start;
  }

  .toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-s);
  }

  /* On one line, whatever it says: the list hangs from it and must fit the panel. */
  .toggle span:first-child {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .arrow {
    color: var(--muted);
  }

  .open .arrow {
    transform: rotate(180deg);
  }

  ul {
    /* What stands above it in a panel, whose height it must not pass. */
    --above: 5.5rem;

    position: absolute;
    z-index: 2;
    top: calc(100% + var(--space-xs));
    left: -1px;
    box-sizing: border-box;
    width: min(20rem, 100cqw);
    max-height: calc(100cqh - var(--above));
    overflow: auto;
    overscroll-behavior: contain;
    margin: 0;
    padding: 0;
    border: var(--control-border);
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: 0 0 var(--space-m) var(--shade);
    list-style: none;
  }

  li + li {
    border-top: var(--control-border);
  }

  li button[aria-pressed] {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    column-gap: var(--space-s);
    border-radius: 0;
  }

  li:last-child button[aria-pressed]:last-child {
    border-radius: 0 0 var(--radius) var(--radius);
  }

  li button[aria-pressed='true'] {
    background: var(--accent-bg);
    box-shadow: inset var(--function-border) 0 0 var(--selected);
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
    padding: var(--space-xs) var(--space-m) var(--space-s);
    font-size: var(--small-text);
  }
</style>
