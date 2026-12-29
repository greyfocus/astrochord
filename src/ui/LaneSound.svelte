<!-- The button of a lane that opens its part's sound: it shows how the part's notes start and fade. -->
<script lang="ts">
  import type { Part } from '$core/arrangement';
  import { envelopeOf } from '$core/sound';
  import type { Shape, SoundInfo } from '$core/sound';

  import EnvelopeGlyph from './EnvelopeGlyph.svelte';
  import LaneTool from './LaneTool.svelte';
  import { soundButtonLabel } from './part-copy.js';
  import { soundKey } from './reveal.svelte.js';
  import { shapeName } from './shape-copy.js';

  interface Props {
    part: Part;
    on: boolean;
    sound: SoundInfo;
    shape: Shape;
    /** Whether the part's sound is open. */
    expanded: boolean;
    onopen: (opener: HTMLElement) => void;
  }

  const { part, on, sound, shape, expanded, onopen }: Props = $props();
</script>

<LaneTool
  place={1}
  onpress={onopen}
  data-focus-key={soundKey(part)}
  aria-label={soundButtonLabel(part, sound.name, shapeName(shape))}
  aria-expanded={expanded}
>
  <EnvelopeGlyph envelope={envelopeOf(shape, sound.envelope)} quiet={!on} />
</LaneTool>
