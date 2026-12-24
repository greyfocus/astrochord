<!-- The arpeggiator's own part of its sheet: settings, steps, dice and More. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  import {
    ARP_GATES,
    ARP_OCTAVES,
    arpRates,
    arpSteps,
    fittedHits,
    fittedRate,
    isSeeded,
  } from '$core/arpeggio';
  import type { Meter } from '$core/time';
  import type { ArpPartSettings } from '$state/parts';

  import ArpOrder from './ArpOrder.svelte';
  import MoreRow from './MoreRow.svelte';
  import { pick } from './pick.js';
  import {
    ARP_GATE_HINT,
    ARP_GATE_LABELS,
    ARP_OCTAVES_HINT,
    ARP_RATE_HINT,
    MORE_LABEL,
    moreSummary,
    ROLL_ARP_HINTS,
    ROLL_ARP_LABEL,
  } from './part-copy.js';
  import RhythmFields from './RhythmFields.svelte';
  import RollRow from './RollRow.svelte';
  import SeedField from './SeedField.svelte';
  import SelectField from './SelectField.svelte';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    settings: ArpPartSettings;
    meter: Meter;
    onchange: (change: Partial<ArpPartSettings>) => void;
    onroll: () => void;
    /** The part's steps in one bar. */
    steps: Snippet;
    moreOpen: boolean;
    onmore: () => void;
  }

  const { settings, meter, onchange, onroll, steps, moreOpen, onmore }: Props = $props();

  const rates = $derived(arpRates(meter));
  const count = $derived(arpSteps(meter, settings.rate));
  const hits = $derived(fittedHits(settings.hits, count));

  function chooseRate(index: number): void {
    onchange({ rate: pick(rates, index, settings.rate) });
  }

  function chooseOctaves(index: number): void {
    onchange({ octaves: pick(ARP_OCTAVES, index, settings.octaves) });
  }

  function chooseGate(index: number): void {
    onchange({ gate: pick(ARP_GATES, index, settings.gate) });
  }

  function chooseSeed(seed: number): void {
    onchange({ seed });
  }
</script>

<ArpOrder mode={settings.mode} {onchange} />
<SelectField
  label="Rate"
  options={rates}
  selected={rates.indexOf(fittedRate(settings.rate, meter))}
  onchange={chooseRate}
/>
<p class="hint">{ARP_RATE_HINT}</p>
<ToggleGroup
  label="Octaves"
  options={ARP_OCTAVES.map((octaves) => String(octaves))}
  selected={ARP_OCTAVES.indexOf(settings.octaves)}
  onchange={chooseOctaves}
/>
<p class="hint">{ARP_OCTAVES_HINT}</p>
<ToggleGroup
  label="Gate"
  options={ARP_GATES.map((gate) => ARP_GATE_LABELS[gate])}
  selected={ARP_GATES.indexOf(settings.gate)}
  onchange={chooseGate}
/>
<p class="hint">{ARP_GATE_HINT}</p>
{@render steps()}
{#if isSeeded(settings.mode)}
  <RollRow label={ROLL_ARP_LABEL} hint={ROLL_ARP_HINTS[settings.mode]} {onroll} />
{/if}
<MoreRow
  label={MORE_LABEL}
  summary={moreSummary(settings, count, hits)}
  open={moreOpen}
  ontoggle={onmore}
>
  <RhythmFields {settings} {meter} steps={count} {hits} {onchange} />
  {#if isSeeded(settings.mode)}
    <SeedField seed={settings.seed} onchange={chooseSeed} />
  {/if}
</MoreRow>
