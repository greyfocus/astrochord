<!--
  An envelope drawn large, with a handle at each turn to drag. The handles are for a finger or a
  mouse only: the keyboard and screen readers have the values below.
-->
<script lang="ts">
  import type { Envelope, EnvelopeField } from '$core/sound';

  import { dragged, draggedField, handleSpots, HANDLES, nearestHandle } from './curve-drag.js';
  import type { Handle } from './curve-drag.js';
  import { CURVE, envelopePath, envelopePoints } from './envelope-path.js';
  import { NOTE_ENDS } from './shape-copy.js';

  interface Props {
    envelope: Envelope;
    /** The value shown below, whose handle is filled in; none for a named shape. */
    field: EnvelopeField | null;
    /** The envelope a drag has made, and the value the drag is mostly about. */
    ondrag: (envelope: Envelope, field: EnvelopeField) => void;
  }

  const { envelope, field, ondrag }: Props = $props();

  /** The handles' room at the sides, and the words' above the curve. */
  const PADDING = { padX: 18, padY: 16 };

  /** A press that moves less than this many pixels is a tap, which changes nothing. */
  const SLOP = 3;

  interface Drag {
    readonly pointer: number;
    readonly handle: Handle;
    readonly x: number;
    readonly y: number;
    readonly from: Envelope;
    moving: boolean;
  }

  let drawing = $state<HTMLElement>();
  let width = $state(0);
  let height = $state(0);
  let drag: Drag | null = null;

  const box = $derived({ width, height, ...PADDING });
  const points = $derived(envelopePoints(envelope, box, CURVE));
  const path = $derived(envelopePath(points));
  const spots = $derived(handleSpots(points));
  const active = $derived(field === 'sustain' ? 'decay' : field);

  function press(event: PointerEvent): void {
    if (drag !== null || event.button !== 0 || !drawing) return;

    const { left, top } = drawing.getBoundingClientRect();
    const { clientX: x, clientY: y, pointerId: pointer } = event;
    const handle = nearestHandle(points, { x: x - left, y: y - top });

    drag = { pointer, handle, x, y, from: envelope, moving: false };
  }

  function move(event: PointerEvent): void {
    if (drag?.pointer !== event.pointerId) return;

    const by = { x: event.clientX - drag.x, y: event.clientY - drag.y };

    if (!drag.moving && Math.hypot(by.x, by.y) < SLOP) return;

    drag.moving = true;
    ondrag(
      dragged(drag.from, drag.handle, by, box),
      draggedField(drag.handle, by, field ?? 'attack'),
    );
  }

  function end(event: PointerEvent): void {
    if (drag?.pointer === event.pointerId) drag = null;
  }
</script>

<svelte:window onpointermove={move} onpointerup={end} onpointercancel={end} />

<div
  class="drawing"
  aria-hidden="true"
  bind:this={drawing}
  bind:clientWidth={width}
  bind:clientHeight={height}
>
  {#if width > 0}
    <svg>
      <path class="area" d="{path}Z" />
      <line class="guide" x1={points.endX} x2={points.endX} y1="0" y2={height} />
      <path class="curve" d={path} />
    </svg>
    <span class="ends" style:left="{points.endX}px">{NOTE_ENDS}</span>
    {#each HANDLES as handle (handle)}
      <span
        class="knob"
        role="presentation"
        class:active={active === handle}
        data-handle={handle}
        style:left="{spots[handle].x}px"
        style:top="{spots[handle].y}px"
        onpointerdown={press}
      ></span>
    {/each}
  {/if}
</div>

<style>
  .drawing {
    --knob: 0.875rem;

    position: relative;
    flex: 1 0 4.5rem;
    max-height: 15rem;
    border: var(--control-border);
    border-radius: var(--radius);
    background: var(--surface);
    user-select: none;
    -webkit-user-select: none;
  }

  /* The wide pane has no height to fill. */
  :global(main[data-layout='wide']) .drawing {
    flex: none;
    height: 10rem;
  }

  svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }

  .area {
    fill: var(--part);
    fill-opacity: 0.18;
  }

  .guide {
    stroke: var(--border);
    stroke-dasharray: 3 4;
  }

  .curve {
    fill: none;
    stroke: var(--part);
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .ends {
    position: absolute;
    top: 0.375rem;
    margin-left: var(--space-xs);
    font-size: var(--cell-text-size);
    line-height: 1;
    white-space: nowrap;
    pointer-events: none;
  }

  .knob {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    width: var(--touch-target);
    height: var(--touch-target);
    transform: translate(-50%, -50%);
    touch-action: none;
    cursor: grab;
  }

  .knob::before {
    content: '';
    box-sizing: border-box;
    width: var(--knob);
    height: var(--knob);
    border: var(--marker-width) solid var(--part);
    border-radius: 50%;
    background: var(--ink);
  }

  .active::before {
    background: var(--part);
  }
</style>
