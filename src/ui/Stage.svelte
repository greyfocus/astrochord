<!--
  The stage: the progression and a lane per part on one grid with a column per bar, so that the
  lanes share the tiles' time axis. A long row scrolls sideways here, never the page.
-->
<script lang="ts">
  import { tick } from 'svelte';

  import { PARTS, isPitched } from '$core/arrangement';
  import type { Part } from '$core/arrangement';
  import { isFull } from '$state/progression';

  import type { Actions } from './actions.js';
  import { chordLabel } from './chord-label.js';
  import type { Conductor } from './conductor.svelte.js';
  import { HeldView } from './held-view.svelte.js';
  import Keyboard from './Keyboard.svelte';
  import Lane from './Lane.svelte';
  import MoreRow from './MoreRow.svelte';
  import { UNDO_TEXT } from './preset-copy.js';
  import ProgressionRow from './ProgressionRow.svelte';
  import { stillHolds } from './reveal.svelte.js';
  import type { PartSide, Reveal } from './reveal.svelte.js';
  import { shownBar } from './shown-bar.js';
  import { ALL_OFF_NOTE, LANE_HINT, positionLabel, TILE_HINT } from './stage-copy.js';
  import StageScroller from './StageScroller.svelte';
  import type { Studio } from './studio.svelte.js';
  import { KEYBOARD_TITLE } from './views-copy.js';

  interface Props {
    studio: Studio;
    conductor: Conductor;
    actions: Actions;
    reveal: Reveal;
    wide: boolean;
    /** Whether the window is short, where a sheet leaves the stage little room. */
    short: boolean;
    /** Whether a sheet covers the page: the stage then shows the row and one lane at most. */
    covered: boolean;
    /** Whether a part's panel is open: only the part's lane stays in use, and nothing moves. */
    paneled: boolean;
  }

  const { studio, conductor, actions, reveal, wide, short, covered, paneled }: Props = $props();

  /** The columns of an empty stage: three tiles' width for what to start from. */
  const START_TILES = 3;

  const lanes = new HeldView(
    () => studio.progression,
    () => ({ sequence: studio.sequence, meter: studio.settings.meter }),
  );
  const bars = $derived(studio.chords.length);
  const full = $derived(isFull(studio.progression));
  const columns = $derived(
    `repeat(${String(bars || START_TILES)}, minmax(var(--touch-target), 1fr))`,
  );

  /** The only lane to show over a sheet: the chords', if it is about them. */
  const pinned = $derived.by((): Part | null => {
    const kind = reveal.detail?.kind;

    return kind === 'chord' || kind === 'progression' ? 'chords' : null;
  });

  /** A loop with bars that nothing plays. */
  const allOff = $derived(bars > 0 && !PARTS.some((part) => studio.partsOn[part]));
  /** The line of a preset or loop just loaded or of a new idea, while it holds. */
  const loaded = $derived(
    reveal.loaded !== null && stillHolds(reveal.loaded, studio) ? reveal.loaded.text : null,
  );
  /**
   * The line that shows with its Undo: both wait while a loop plays with every part off, and
   * the line says instead why nothing sounds.
   */
  const announced = $derived(allOff && conductor.playing ? null : loaded);
  /** What the message line's status region says: that line before the parts being off. */
  const message = $derived(announced ?? (allOff ? ALL_OFF_NOTE : ''));
  /**
   * A short window over a sheet keeps the line in view only beside the presets and Your loops,
   * after a preset or a loop was loaded or an idea was rolled there: that line, or the all-off
   * one in its place.
   */
  const aside = $derived(
    short && covered && !['presets', 'loops'].includes(reveal.detail?.kind ?? ''),
  );
  /** Unseen, the line is still read by screen readers. */
  const unseenLine = $derived(bars === 0 || (covered && (loaded === null || aside)));
  /**
   * Each hint until what it names is tapped; none over a loaded preset or loop or a new idea,
   * behind a sheet or with every part off. While playing on wide, the position leaves room for
   * the first only.
   */
  const hint = $derived.by(() => {
    if (bars === 0 || covered || message !== '') return '';

    const hints = [reveal.tileTapped ? '' : TILE_HINT, reveal.laneTapped ? '' : LANE_HINT];

    const unseen = hints.filter((each) => each !== '');
    const beside = wide && conductor.currentBar !== null;

    return (beside ? unseen.slice(0, 1) : unseen).join(' ');
  });

  /**
   * None under the large notes, which cover the lanes: a playhead that moves there, unseen, has
   * the browser compose the whole of the large drawing again every frame.
   */
  const lanePosition = $derived(reveal.roll === null ? conductor.position : null);

  /** What the tiles read, which sets their widths; it stays when only other settings change. */
  const tileText = $derived(studio.chords.map(chordLabel).join());

  /** Undo's own line goes with it, and so does the empty row's button: the heading takes focus. */
  function undoLoad(): void {
    actions.undo();
    reveal.focusProgression();
  }

  async function newIdea(): Promise<void> {
    actions.newIdea();
    await tick();
    reveal.focusProgression();
  }

  /** To the chord buttons: compact scrolls to them, wide, where they show, focuses the first. */
  async function toChords(): Promise<void> {
    const buttons = document.getElementById('chord-buttons');

    if (wide) {
      buttons?.querySelector<HTMLElement>('button[data-function]')?.focus();

      return;
    }

    actions.closeDetail();
    await tick();
    // Not at all when they are in view already, so the progression stays.
    buttons?.scrollIntoView({ block: 'nearest' });
  }
</script>

<section aria-labelledby="progression-title">
  <StageScroller
    progression={studio.progression}
    {tileText}
    selected={studio.selected}
    current={conductor.currentBar}
  >
    <div class="grid" style:grid-template-columns={columns}>
      <ProgressionRow
        chords={studio.chords}
        current={conductor.currentBar}
        selected={studio.selected}
        {full}
        inert={paneled}
        explaining={reveal.isOpen({ kind: 'progression' })}
        onopen={actions.openChord}
        onexplain={(opener: HTMLElement) => {
          actions.toggleDetail({ kind: 'progression' }, opener);
        }}
        choosingPreset={reveal.isOpen({ kind: 'presets' })}
        onpreset={(opener: HTMLElement) => {
          actions.toggleDetail({ kind: 'presets' }, opener);
        }}
        onidea={newIdea}
        onplus={toChords}
      />
      <!--
        One line of constant height, so that nothing under it moves as its text comes and goes.
        Always on the page, so that its status region is there before it has anything to say.
      -->
      <div class="message" class:visually-hidden={unseenLine}>
        <p role="status">{message}</p>
        {#if announced !== null}
          <!-- Not where the line is unseen: focus must not go to a button out of sight. -->
          {#if !aside}
            <button type="button" class="choice" inert={paneled} onclick={undoLoad}>
              {UNDO_TEXT}
            </button>
          {/if}
        {:else if hint !== ''}
          <p inert={paneled}>{hint}</p>
        {/if}
        <!-- Such a line, or the all-off one, leaves it no room at 1024 wide. -->
        {#if wide && bars > 0 && message === ''}
          <p class="position">{positionLabel(conductor.currentBar, studio.chords)}</p>
        {/if}
      </div>
      {#each PARTS as part (part)}
        <Lane
          {part}
          {bars}
          sequence={lanes.shown.sequence}
          meter={lanes.shown.meter}
          position={lanePosition}
          on={studio.partsOn[part]}
          notice={studio.soundNoticeOf[part]}
          sound={studio.soundOf[part]}
          shape={isPitched(part) ? studio.parts.shapes[part] : null}
          side={reveal.sideOf(part)}
          hidden={covered && pinned !== part}
          inert={paneled && reveal.sideOf(part) === null}
          onopen={(side: PartSide, opener: HTMLElement) => {
            actions.openLane(part, side, opener);
          }}
          ontoggle={() => {
            actions.togglePart(part);
          }}
          onexpand={(opener: HTMLElement) => {
            reveal.openRoll(part, opener);
          }}
        />
      {/each}
    </div>
  </StageScroller>
  {#if !wide && !covered}
    <!--
      With no chord the row is unseen but keeps its place, open or shut, so that the first chord
      moves nothing under the stage.
    -->
    <div class:unseen={bars === 0} inert={paneled}>
      <MoreRow
        label={KEYBOARD_TITLE}
        open={studio.keyboardOpen}
        ontoggle={() => {
          studio.setKeyboardOpen(!studio.keyboardOpen);
        }}
      >
        <Keyboard
          sequence={studio.sequence}
          meter={studio.settings.meter}
          bar={shownBar(conductor.currentBar, studio.selected, reveal.keptBar)}
          outlined={studio.listedPart}
          partsOn={studio.partsOn}
          position={conductor.position}
          titled={false}
        />
      </MoreRow>
    </div>
  {/if}
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    min-width: 0;
  }

  /* As wide as its widest tile needs, in every column, so the columns stay equal. */
  .grid {
    --column-gap: var(--space-xs);
    --tile-height: 3rem;
    display: grid;
    gap: var(--stage-gap, var(--space-s)) var(--column-gap);
    min-width: max-content;
  }

  /*
   * In view while a long row scrolls, over its fades, and as wide as what shows of it. Not a
   * container query unit: with one, WebKit lays the page out half-updated when a sheet closes, and
   * scrolls it.
   */
  .message:not(.visually-hidden) {
    grid-column: 1 / -1;
    position: sticky;
    left: 0;
    z-index: 1;
    display: flex;
    align-items: center;
    width: calc(var(--view-width) - 2 * var(--space-xs));
    height: var(--touch-target);
    font-size: var(--small-text);
    line-height: 1.25;
  }

  .message p {
    min-width: 0;
    margin: 0;
  }

  .message button {
    flex-shrink: 0;
    margin-left: var(--space-s);
  }

  .message .position {
    flex-shrink: 0;
    margin-left: auto;
    padding-left: var(--space-s);
    white-space: nowrap;
  }

  .unseen {
    visibility: hidden;
  }
</style>
