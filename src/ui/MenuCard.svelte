<!-- The menu: Start again, then what the sounds are and what Astrochord is. -->
<script lang="ts">
  import type { SoundInfo } from '$core/sound';

  import {
    ABOUT_LABEL,
    ABOUT_TEXT,
    creditLine,
    SOUNDS_LABEL,
    SOURCE_LABEL,
    SOURCE_URL,
    START_AGAIN_LABEL,
  } from './menu-copy.js';
  import MoreRow from './MoreRow.svelte';

  interface Props {
    sounds: readonly SoundInfo[];
    onstartagain: () => void;
  }

  const { sounds, onstartagain }: Props = $props();

  let soundsOpen = $state(false);
  let aboutOpen = $state(false);
</script>

<div class="menu">
  <button type="button" class="choice" onclick={onstartagain}>{START_AGAIN_LABEL}</button>
  <MoreRow
    label={SOUNDS_LABEL}
    open={soundsOpen}
    ontoggle={() => {
      soundsOpen = !soundsOpen;
    }}
  >
    <ul>
      {#each sounds as sound (sound.id)}
        <li>
          <strong>{sound.name}</strong>
          <span>{sound.character}</span>
          <span class="credit">{creditLine(sound.credit)}</span>
        </li>
      {/each}
    </ul>
  </MoreRow>
  <MoreRow
    label={ABOUT_LABEL}
    open={aboutOpen}
    ontoggle={() => {
      aboutOpen = !aboutOpen;
    }}
  >
    <p>{ABOUT_TEXT}</p>
    <a href={SOURCE_URL}>{SOURCE_LABEL}</a>
  </MoreRow>
</div>

<style>
  .menu {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
  }

  .menu > button {
    align-self: flex-start;
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: var(--space-m);
    margin: 0;
    padding: 0 0 0 var(--space-s);
    list-style: none;
  }

  li {
    display: flex;
    flex-direction: column;
  }

  .credit {
    font-size: var(--small-text);
    color: var(--muted);
  }

  p {
    margin: 0;
  }

  a {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    min-height: var(--touch-target);
    color: var(--accent);
  }
</style>
