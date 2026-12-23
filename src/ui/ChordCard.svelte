<!-- Everything about one chord: where next, how it is built, why it is here; move and remove. -->
<script lang="ts">
  import { tick } from 'svelte';

  import type { Chord, ChordRef, Explanation, Key, Move, MoveGroup } from '$core/harmony';
  import type { SoundId } from '$core/sound';
  import type { ChordKind, NoteName, ScaleName } from '$core/theory';
  import type { VoicedNote } from '$core/voicing';

  import {
    MOVE_EARLIER_LABEL,
    MOVE_LATER_LABEL,
    ONE_CHORD_WHY,
    REMOVE_LABEL,
    TABS_LABEL,
    TAB_LABELS,
    barOf,
  } from './card-copy.js';
  import ChordBuild from './ChordBuild.svelte';
  import { chordLabel } from './chord-label.js';
  import { pairCaption, whyHere } from './explorer-copy.js';
  import { FUNCTION_NAMES, FUNCTION_TEXT } from './function-copy.js';
  import { suggestionKey } from './pair.js';
  import type { PairView } from './pair.js';
  import type { ChordTab } from './reveal.svelte.js';
  import WhereNext from './WhereNext.svelte';

  interface Props {
    key: Key;
    kind: ChordKind;
    /** The sound the chord part plays in; a pair heard in another one is cleared. */
    sound: SoundId;
    chord: Chord;
    /** Its bar, counted from 0, of `count`. */
    index: number;
    count: number;
    next: Readonly<Record<MoveGroup, readonly Move[]>>;
    builtVoicing: readonly VoicedNote[];
    explanation: Explanation;
    full: boolean;
    tab: ChordTab;
    ontab: (tab: ChordTab) => void;
    onadd: (ref: ChordRef) => void;
    /** Plays the pair and returns the two voicings it plays. */
    onhear: (to: Chord) => readonly (readonly VoicedNote[])[];
    onmove: (from: number, to: number) => void;
    onremove: (index: number) => void;
  }

  /** What a pair was heard with: it stays shown only while all of this is unchanged. */
  interface Heard extends PairView {
    readonly index: number;
    readonly symbol: string;
    readonly tonic: NoteName;
    readonly scale: ScaleName;
    readonly kind: ChordKind;
    readonly sound: SoundId;
  }

  const {
    key,
    kind,
    sound,
    chord,
    index,
    count,
    next,
    builtVoicing,
    explanation,
    full,
    tab,
    ontab,
    onadd,
    onhear,
    onmove,
    onremove,
  }: Props = $props();

  const TABS: readonly ChordTab[] = ['next', 'built', 'why'];
  const id = $props.id();

  let heard = $state.raw<Heard | null>(null);
  let earlier = $state<HTMLButtonElement>();
  let later = $state<HTMLButtonElement>();
  let footerHeight = $state(0);

  const stale = $derived(
    heard !== null &&
      (heard.index !== index ||
        heard.symbol !== chord.symbol ||
        heard.tonic !== key.tonic ||
        heard.scale !== key.scale ||
        heard.kind !== kind ||
        heard.sound !== sound),
  );
  const why = $derived(whyHere(key, explanation, index));

  $effect(() => {
    if (stale) heard = null;
  });

  function hear(to: Chord): void {
    const voicings = onhear(to);

    if (voicings.length === 0) return;

    heard = {
      toKey: suggestionKey(to),
      caption: pairCaption(chord, to),
      voicings,
      index,
      symbol: chord.symbol,
      tonic: key.tonic,
      scale: key.scale,
      kind,
      sound,
    };
  }

  /** The arrow keys step through the tabs, around the ends. */
  function step(event: KeyboardEvent): void {
    // With a modifier the arrows are the browser's: Alt+Left goes back.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];

    if (by === undefined) return;

    const to = TABS[(TABS.indexOf(tab) + by + TABS.length) % TABS.length] ?? tab;

    event.preventDefault();
    ontab(to);
    document.getElementById(`${id}-${to}`)?.focus();
  }

  /** A button that the move disables gives its focus to the other one. */
  async function moveTo(to: number): Promise<void> {
    const pressed = to < index ? earlier : later;
    const other = to < index ? later : earlier;

    onmove(index, to);
    await tick();

    if (pressed?.disabled === true) other?.focus();
  }
</script>

<h2 tabindex="-1">
  {chordLabel(chord)} · {FUNCTION_NAMES[chord.harmonicFunction]}.
  <span class="hint">{FUNCTION_TEXT[chord.harmonicFunction]}</span>
</h2>
<p class="hint">{barOf(index, count)}</p>
<div class="row" role="tablist" aria-label={TABS_LABEL}>
  {#each TABS as name (name)}
    <button
      type="button"
      class="choice"
      role="tab"
      id="{id}-{name}"
      aria-selected={tab === name}
      aria-controls="{id}-panel"
      tabindex={tab === name ? 0 : -1}
      onkeydown={step}
      onclick={() => {
        ontab(name);
      }}
    >
      {TAB_LABELS[name]}
    </button>
  {/each}
</div>
<div
  class="panel"
  role="tabpanel"
  id="{id}-panel"
  aria-labelledby="{id}-{tab}"
  style:--footer="{footerHeight}px"
>
  {#if tab === 'next'}
    <WhereNext {key} from={chord} {next} {full} pair={stale ? null : heard} {onadd} onhear={hear} />
  {:else if tab === 'built'}
    <ChordBuild {chord} voicing={builtVoicing} />
  {:else}
    {#each why as line (line)}
      <p>{line}</p>
    {:else}
      <p class="hint">{ONE_CHORD_WHY}</p>
    {/each}
  {/if}
</div>
<div class="row footer" bind:offsetHeight={footerHeight}>
  <button
    bind:this={earlier}
    type="button"
    class="choice"
    aria-label="Move {chordLabel(chord)} earlier"
    disabled={index === 0}
    onclick={() => moveTo(index - 1)}
  >
    {MOVE_EARLIER_LABEL}
  </button>
  <button
    bind:this={later}
    type="button"
    class="choice"
    aria-label="Move {chordLabel(chord)} later"
    disabled={index === count - 1}
    onclick={() => moveTo(index + 1)}
  >
    {MOVE_LATER_LABEL}
  </button>
  <button
    type="button"
    class="choice"
    aria-label="{REMOVE_LABEL} {chordLabel(chord)}, chord {index + 1}"
    onclick={() => {
      onremove(index);
    }}
  >
    {REMOVE_LABEL}
  </button>
</div>

<style>
  h2,
  p {
    margin: 0;
  }

  span {
    font-weight: normal;
  }

  .row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-s);
  }

  /* The three tabs share one line, their words wrapping inside them on a narrow screen. */
  [role='tab'] {
    flex: 1;
    padding-inline: var(--space-xs);
  }

  [aria-selected='true'] {
    border-color: var(--selected);
    background: var(--accent-bg);
  }

  .panel {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
  }

  /* Held at the bottom of the sheet or the pane while the card scrolls under it. */
  .footer {
    position: sticky;
    bottom: 0;
    padding-block: var(--space-s);
    background: var(--backdrop);
    /* Fills the scroller's bottom padding, where the card would show through under it. */
    box-shadow: 0 var(--space-m) var(--backdrop);
  }

  /* A short window has no room to hold it: it ends the card. */
  :global(main.short) .footer {
    position: static;
    box-shadow: none;
  }

  /* What takes focus scrolls up clear of the footer and the scroller's padding under it. */
  .panel :global(*) {
    scroll-margin-bottom: calc(var(--footer) + var(--space-m));
  }
</style>
