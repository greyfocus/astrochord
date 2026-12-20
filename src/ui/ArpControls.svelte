<script lang="ts">
  import {
    ARP_GATES,
    ARP_OCTAVES,
    ARP_RATES,
    arpSteps,
    fittedHits,
    isSeeded,
  } from '$core/arpeggio';
  import type { SoundId, SoundInfo } from '$core/sound';
  import type { Meter } from '$core/time';
  import type { ArpPartSettings } from '$state/parts';

  import { pick } from './pick.js';
  import PartSection from './PartSection.svelte';
  import {
    ARP_GATE_HINT,
    ARP_GATE_LABELS,
    ARP_HINT,
    ARP_OCTAVES_HINT,
    ARP_MODE_GROUPS,
    ARP_MODE_HINTS,
    ARP_MODE_LABELS,
    ARP_RATE_HINT,
    hitsLabel,
    octavesLabel,
    ROLL_ARP_HINTS,
    ROLL_ARP_LABEL,
  } from './part-copy.js';
  import RhythmFields from './RhythmFields.svelte';
  import SeedField from './SeedField.svelte';
  import SelectField from './SelectField.svelte';
  import SoundField from './SoundField.svelte';
  import Switch from './Switch.svelte';
  import ToggleGroup from './ToggleGroup.svelte';

  interface Props {
    settings: ArpPartSettings;
    /** The sound the part plays: the saved one, or the one that replaces it. */
    sound: SoundInfo;
    sounds: readonly SoundInfo[];
    meter: Meter;
    onchange: (change: Partial<ArpPartSettings>) => void;
    onroll: () => void;
  }

  const { settings, sound, sounds, meter, onchange, onroll }: Props = $props();

  const MODES = ARP_MODE_GROUPS.flatMap((group) => group.modes);
  const MODE_OPTIONS = MODES.map((mode) => ARP_MODE_LABELS[mode]);
  const MODE_GROUPS = ARP_MODE_GROUPS.map((group) => ({
    label: group.label,
    size: group.modes.length,
  }));

  const steps = $derived(arpSteps(meter, settings.rate));
  const hits = $derived(fittedHits(settings.hits, steps));
  const hitsPart = $derived(hits < steps ? ` · ${hitsLabel(hits, steps)} rhythm` : '');
  const summary = $derived(
    settings.on
      ? `Arpeggiator: ${ARP_MODE_LABELS[settings.mode]} · ${settings.rate}${hitsPart} · ${octavesLabel(settings.octaves)} · ${ARP_GATE_LABELS[settings.gate]} · ${sound.name}`
      : 'Arpeggiator: off',
  );

  function chooseMode(index: number): void {
    onchange({ mode: pick(MODES, index, settings.mode) });
  }

  function chooseRate(index: number): void {
    onchange({ rate: pick(ARP_RATES, index, settings.rate) });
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

  function chooseSound(id: SoundId): void {
    onchange({ sound: id });
  }
</script>

<PartSection {summary}>
  <Switch
    label="Arpeggiator"
    on={settings.on}
    ontoggle={() => {
      onchange({ on: !settings.on });
    }}
  />
  <p class="hint">{ARP_HINT}</p>
  <fieldset disabled={!settings.on}>
    <SelectField
      label="Mode"
      options={MODE_OPTIONS}
      groups={MODE_GROUPS}
      selected={MODES.indexOf(settings.mode)}
      onchange={chooseMode}
    />
    <p class="hint">{ARP_MODE_HINTS[settings.mode]}</p>
    {#if isSeeded(settings.mode)}
      <button type="button" class="choice roll" onclick={onroll}>{ROLL_ARP_LABEL}</button>
      <p class="hint">{ROLL_ARP_HINTS[settings.mode]}</p>
      <SeedField seed={settings.seed} onchange={chooseSeed} />
    {/if}
    <ToggleGroup
      label="Rate"
      options={ARP_RATES}
      selected={ARP_RATES.indexOf(settings.rate)}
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
    <RhythmFields {settings} {steps} {hits} {onchange} />
    <SoundField {sound} {sounds} onchange={chooseSound} />
  </fieldset>
</PartSection>

<style>
  fieldset {
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    margin: 0;
    padding: 0;
    border: 0;
    min-width: 0;
  }

  .roll {
    align-self: flex-start;
  }

  fieldset:disabled {
    opacity: var(--disabled-opacity);
  }
</style>
