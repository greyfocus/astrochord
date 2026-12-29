<!-- A small drawing of an envelope, in its part's colour, or muted. -->
<script lang="ts">
  import type { Envelope } from '$core/sound';

  import { envelopePath, envelopePoints, GLYPH } from './envelope-path.js';

  interface Props {
    envelope: Envelope;
    /** Muted, for one that does not play. */
    quiet: boolean;
  }

  const { envelope, quiet }: Props = $props();

  /** The padding holds half of the line's width. */
  const BOX = { width: 28, height: 14, padX: 1.25, padY: 1.25 };

  const VIEW = [0, 0, BOX.width, BOX.height].join(' ');
  const FLOOR = `M${String(BOX.padX)} ${String(BOX.height - BOX.padY)}H${String(BOX.width - BOX.padX)}`;

  const path = $derived(envelopePath(envelopePoints(envelope, BOX, GLYPH)));
  const area = $derived(`${path}Z`);
</script>

<svg class:quiet aria-hidden="true" width={BOX.width} height={BOX.height} viewBox={VIEW}>
  <path class="base" d={FLOOR} />
  <path class="area" d={area} />
  <path d={path} />
</svg>

<style>
  svg {
    --line: var(--part);
    display: block;
    flex-shrink: 0;
    overflow: visible;
    fill: none;
    stroke: var(--line);
    stroke-width: 1.75;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .quiet {
    --line: var(--muted);
  }

  .base {
    stroke: color-mix(in srgb, var(--muted) 45%, transparent);
    stroke-width: 1.25;
  }

  .area {
    fill: var(--line);
    fill-opacity: 0.25;
    stroke: none;
  }
</style>
