import { seconds } from '$core/time';
import { describe, expect, it } from 'vitest';

import { soundId } from '$core/sound';
import type { SoundInfo } from '$core/sound';
import { midi } from '$core/theory';

import { chooseSound, soundsFor } from '.';
import type { SoundCatalogue } from '.';

function sound(id: string): SoundInfo {
  return {
    id: soundId(id),
    name: id,
    range: { low: midi(36), high: midi(96) },
    articulations: ['sustain'],
    hasPedal: false,
    downloadBytes: 0,
    envelope: { attack: seconds(0.01), decay: seconds(0.5), sustain: 0.6, release: seconds(0.4) },
    character: 'For tests.',
    family: 'keys',
    credit: null,
  };
}

const kit = (id: string): SoundInfo => ({ ...sound(id), family: 'lofi-kit' });

const catalogue: SoundCatalogue = {
  sounds: [sound('piano'), sound('pad'), sound('pluck'), kit('room'), kit('dusty')],
  defaults: {
    chords: soundId('piano'),
    arp: soundId('pluck'),
    bass: soundId('pad'),
    drums: soundId('room'),
  },
  fallback: soundId('piano'),
};

describe('chooseSound', () => {
  it('keeps a saved sound the catalogue has', () => {
    const chosen = chooseSound(catalogue, 'arp', soundId('pad'));

    expect(chosen.sound.id).toBe('pad');
    expect(chosen.replaced).toBe(false);
  });

  it("gives the part's default when nothing was saved", () => {
    const chosen = chooseSound(catalogue, 'arp', null);

    expect(chosen.sound.id).toBe('pluck');
    expect(chosen.replaced).toBe(false);
  });

  it("replaces an unknown sound with the fallback, not the part's default", () => {
    const chosen = chooseSound(catalogue, 'arp', soundId('gone'));

    expect(chosen.sound.id).toBe('piano');
    expect(chosen.replaced).toBe(true);
  });

  it('throws when the catalogue lacks its own fallback', () => {
    const broken: SoundCatalogue = { ...catalogue, sounds: [sound('pad')] };

    expect(() => chooseSound(broken, 'chords', null)).toThrow(RangeError);
  });
});

const idsOf = (sounds: readonly SoundInfo[]) => sounds.map(({ id }) => id);

describe('soundsFor', () => {
  it('gives the drums the kits and nothing else', () => {
    expect(idsOf(soundsFor(catalogue, 'drums'))).toEqual(['room', 'dusty']);
  });

  it.each(['chords', 'arp', 'bass'] as const)('gives %s every sound but the kits', (part) => {
    expect(idsOf(soundsFor(catalogue, part))).toEqual(['piano', 'pad', 'pluck']);
  });
});

describe('chooseSound and kits', () => {
  it('replaces a kit saved for the bass with the fallback', () => {
    const chosen = chooseSound(catalogue, 'bass', soundId('dusty'));

    expect([chosen.sound.id, chosen.replaced]).toEqual(['piano', true]);
  });

  it.each(['pad', 'gone'])('replaces %s saved for the drums with their default', (saved) => {
    const chosen = chooseSound(catalogue, 'drums', soundId(saved));

    expect([chosen.sound.id, chosen.replaced]).toEqual(['room', true]);
  });

  it('keeps a saved kit, and gives the default when none was saved', () => {
    expect(chooseSound(catalogue, 'drums', soundId('dusty')).sound.id).toBe('dusty');
    expect(chooseSound(catalogue, 'drums', null)).toEqual({
      sound: kit('room'),
      replaced: false,
    });
  });
});
