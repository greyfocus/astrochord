<!-- One value of an envelope: how fast a note starts, drops or fades, or how loud it is held. -->
<script lang="ts">
  import type { EnvelopeField } from '$core/sound';

  import { ENVELOPE_HINTS, ENVELOPE_LABELS, envelopeValue } from './shape-copy.js';
  import { SLIDER_END, placeOf, valueAt } from './shape-scale.js';
  import SliderField from './SliderField.svelte';

  interface Props {
    field: EnvelopeField;
    value: number;
    onchange: (value: number) => void;
  }

  const { field, value, onchange }: Props = $props();
</script>

<SliderField
  label={ENVELOPE_LABELS[field]}
  hint={ENVELOPE_HINTS[field]}
  min={0}
  max={SLIDER_END}
  step={1}
  value={placeOf(field, value)}
  text={envelopeValue(field, value)}
  onchange={(place: number) => {
    onchange(valueAt(field, place));
  }}
/>
