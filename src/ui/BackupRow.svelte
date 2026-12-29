<!-- The loops to a file and back. What came of it is said by the shelf's notice. -->
<script lang="ts">
  import { tick } from 'svelte';

  import { afterFrame } from './after-frame.js';
  import { handOver } from './hand-over.js';
  import type { LoopShelf } from './loop-shelf.svelte.js';
  import { BACK_UP_LABEL, NO_FILE, RESTORE_LABEL } from './loops-copy.js';

  interface Props {
    shelf: LoopShelf;
    /** Something has been done, which the notice may say. */
    onsaid: () => void;
    /** Takes the focus when the button that had it is disabled. */
    onfocusheading: () => void;
  }

  const { shelf, onsaid, onfocusheading }: Props = $props();

  let input = $state<HTMLInputElement>();
  /** Whether a file is still being handed over: a second share would fail, and download. */
  let handing = false;

  /** Once the notice has been drawn empty, so that the same words are announced again. */
  const drawn = () => new Promise<void>((resolve) => void afterFrame(resolve));

  async function handBackUp(): Promise<void> {
    shelf.say('');

    const backup = shelf.backup();

    if (backup === null) {
      // Another tab has taken the loops: the button is disabled, and cannot keep the focus.
      await tick();
      onfocusheading();

      return;
    }

    const file = new File([backup.text], backup.name, { type: 'application/json' });
    // Before anything is awaited, for the share sheet.
    const handed = await handOver(file);

    if (handed === 'cancelled') return;

    await drawn();
    shelf.say(handed === 'done' ? backup.done : NO_FILE);
    onsaid();
  }

  async function backUp(): Promise<void> {
    if (handing) return;

    handing = true;

    try {
      await handBackUp();
    } finally {
      handing = false;
    }
  }

  async function restore(chooser: HTMLInputElement): Promise<void> {
    const file = chooser.files?.[0];

    // Emptied, so that the same file can be chosen again.
    chooser.value = '';

    if (file === undefined) return;

    shelf.say('');

    // A file that cannot be read is no backup.
    const text = await file.text().catch(() => '');

    await drawn();
    shelf.restore(text);
    onsaid();
  }
</script>

<div class="backup">
  <button
    type="button"
    class="choice"
    disabled={shelf.loops.length === 0}
    onclick={() => void backUp()}
  >
    {BACK_UP_LABEL}
  </button>
  <button type="button" class="choice" onclick={() => input?.click()}>{RESTORE_LABEL}</button>
  <input
    bind:this={input}
    type="file"
    accept=".json,application/json"
    hidden
    onchange={(event) => void restore(event.currentTarget)}
  />
</div>

<style>
  .backup {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }
</style>
