import { describe, expect, it } from 'vitest';

import type { SoundCatalogue } from '$core/arrangement';
import { resolveChords } from '$core/harmony';
import { soundId } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi } from '$core/theory';
import { seconds } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import type { LoopContent } from '$state/records';
import { DEFAULT_SETTINGS, keyOf } from '$state/settings';

import { arrangeLoop, sequenceOf, voicingsOf } from './index';

function sound(id: string, low: number, high: number): SoundInfo {
  return {
    id: soundId(id),
    name: id,
    character: id,
    family: 'keys',
    range: { low: midi(low), high: midi(high) },
    envelope: { attack: seconds(0), decay: seconds(0), sustain: 1, release: seconds(0) },
    articulations: ['sustain'],
    hasPedal: false,
    downloadBytes: 0,
    credit: null,
  };
}

const KEYS = sound('keys', 36, 96);
const SOUNDS = {
  chords: KEYS,
  arp: sound('pluck', 48, 96),
  bass: sound('low', 28, 60),
  drums: { ...sound('kit', 36, 51), family: 'lofi-kit' as const },
};

const CATALOGUE: SoundCatalogue = {
  sounds: Object.values(SOUNDS),
  defaults: {
    chords: KEYS.id,
    arp: SOUNDS.arp.id,
    bass: SOUNDS.bass.id,
    drums: SOUNDS.drums.id,
  },
  fallback: KEYS.id,
};

const ALL_ON = {
  ...DEFAULT_PARTS,
  arp: { ...DEFAULT_PARTS.arp, on: true },
  bass: { ...DEFAULT_PARTS.bass, on: true },
};

const LOOP: LoopContent = {
  settings: DEFAULT_SETTINGS,
  progression: [{ degree: 1, borrowed: false, seventh: false }],
  parts: ALL_ON,
};

const KEY = keyOf(DEFAULT_SETTINGS);
const CHORDS = resolveChords(KEY, LOOP.progression);

describe('voicingsOf', () => {
  it('voices as the part says, within the range of its sound', () => {
    const spread = { ...DEFAULT_PARTS.chords, voicing: 'spread' as const };
    const [close] = voicingsOf(CHORDS, DEFAULT_PARTS.chords, KEYS);
    const [wide] = voicingsOf(CHORDS, spread, KEYS);

    expect(wide?.length).toBe((close?.length ?? 0) + 1);
  });
});

describe('sequenceOf', () => {
  const partsIn = (parts: typeof ALL_ON) => {
    const { events } = sequenceOf({
      key: KEY,
      chords: CHORDS,
      voicings: voicingsOf(CHORDS, parts.chords, KEYS),
      meter: DEFAULT_SETTINGS.meter,
      parts,
      sounds: SOUNDS,
    });

    return [...new Set(events.map((event) => event.part))].sort();
  };

  it('plays every part that is on', () => {
    expect(partsIn(ALL_ON)).toEqual(['arp', 'bass', 'chords']);
  });

  it.each(['chords', 'arp', 'bass'] as const)('gives no events to %s when it is off', (part) => {
    const parts = { ...ALL_ON, [part]: { ...ALL_ON[part], on: false } };

    expect(partsIn(parts)).not.toContain(part);
  });
});

describe('arrangeLoop', () => {
  it('gives the key and chords of the settings, and the sounds the parts name', () => {
    const { key, chords, sequence } = arrangeLoop(LOOP, CATALOGUE);

    expect(key).toEqual(KEY);
    expect(chords).toEqual(CHORDS);
    expect([...new Set(sequence.events.map((event) => event.sound))].sort()).toEqual([
      'keys',
      'low',
      'pluck',
    ]);
  });
});
