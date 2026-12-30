<!--
  How a part sounds: its sound, level and shape. None of them is disabled while the part is off:
  it can be prepared before it is heard, and a download must stay cancellable.
-->
<script lang="ts">
  import { isPitched, soundsFor } from '$core/arrangement';
  import type { Part, PitchedPart } from '$core/arrangement';
  import type { Level, Shape, SoundId, SoundInfo } from '$core/sound';

  import type { Actions } from './actions.js';
  import { LEVEL_HINT } from './part-copy.js';
  import LevelSlider from './LevelSlider.svelte';
  import ShapeField from './ShapeField.svelte';
  import type { SoundChooser } from './sound-chooser.svelte.js';
  import SoundPicker from './SoundPicker.svelte';
  import type { Studio } from './studio.svelte.js';

  interface Props {
    part: Part;
    studio: Studio;
    actions: Actions;
    chooser: SoundChooser;
  }

  const { part, studio, actions, chooser }: Props = $props();

  /** The one line of hint is Level's while this part's Level was the last to be used. */
  let levelUsed = $state<Part | null>(null);

  const sound = $derived(studio.soundOf[part]);

  function isLoaded(id: SoundId): boolean {
    return studio.sounds.some((each) => each.id === id && chooser.isLoaded(each));
  }
</script>

{#snippet shapeField(shaped: PitchedPart)}
  <ShapeField
    shape={studio.parts.shapes[shaped]}
    own={sound.envelope}
    aside={levelUsed === shaped ? LEVEL_HINT : null}
    onuse={() => {
      levelUsed = null;
    }}
    onchange={(shape: Shape) => {
      actions.changeShape(shaped, shape);
    }}
  />
{/snippet}

<!--
  Built anew for each part: its open list, what it has announced and a slider being dragged belong
  to that part.
-->
{#key part}
  <div class="part-sound" data-part={part}>
    <div class="pair">
      <SoundPicker
        {sound}
        sounds={soundsFor(studio.catalogue, part)}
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
      <LevelSlider
        level={studio.parts.levels[part]}
        onchange={(level: Level) => {
          levelUsed = part;
          actions.changeLevel(part, level);
        }}
      />
    </div>
    {#if isPitched(part)}
      {@render shapeField(part)}
    {:else if levelUsed === part}
      <p class="hint">{LEVEL_HINT}</p>
    {/if}
  </div>
{/key}

<style>
  .part-sound {
    flex: 1 0 auto;
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    min-width: 0;
  }

  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-m);
    align-items: start;
  }

  /* A phone on its side: the curve has a column of its own. */
  @media (max-height: 30rem) and (min-width: 37.5rem) {
    :global(.part-panel) .part-sound {
      display: grid;
      grid-template: auto 1fr / repeat(2, minmax(0, 1fr));
      gap: var(--space-s) var(--space-m);
    }
  }
</style>
