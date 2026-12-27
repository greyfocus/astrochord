import { describe, expect, it } from 'vitest';
import { ARP_SEED } from '$core/arpeggio';
import { BASS_SEED } from '$core/bass';
import { CHORD_SEED } from '$core/rhythm';
import { soundId } from '$core/sound';
import { DEFAULT_PARTS } from '$state/parts';
import { parseParts } from './parse-parts';

const FULL = {
  chords: { voicing: 'spread', voiceLeading: false, pattern: 'ballad', sound: 'pluck', seed: 9 },
  arp: {
    on: true,
    mode: 'alberti',
    rate: '1/16',
    octaves: 3,
    gate: 'long',
    sound: 'soft-pad',
    seed: 123,
    hits: 3,
    rotate: 2,
    bars: 4,
    lift: true,
  },
  bass: {
    on: true,
    pattern: 'walking',
    rhythm: 'push',
    outsideNotes: false,
    sound: 'round-bass',
    seed: 7,
  },
};

const PARSED = parseParts(FULL);

describe('parseParts', () => {
  it('reads a full record', () => {
    expect(PARSED).toEqual({
      levels: { chords: 100, arp: 100, bass: 100 },
      bass: FULL.bass,
      chords: {
        on: true,
        voicing: 'spread',
        voiceLeading: false,
        pattern: 'ballad',
        sound: 'pluck',
        seed: 9,
      },
      arp: {
        on: true,
        mode: 'alberti',
        rate: '1/16',
        octaves: 3,
        gate: 'long',
        sound: 'soft-pad',
        seed: 123,
        hits: 3,
        rotate: 2,
        bars: 4,
        lift: true,
      },
    });
  });

  it.each([
    ['kept when false', { ...FULL.chords, on: false }, false],
    ['on when not a boolean', { ...FULL.chords, on: 1 }, true],
    ['on when missing', FULL.chords, true],
  ])('the chord part’s switch is %s', (_case, chords, on) => {
    expect(parseParts({ ...FULL, chords }).chords.on).toBe(on);
  });

  it.each(['invent', 'pinky', 'skip'])('keeps the saved arpeggiator mode %s', (mode) => {
    expect(parseParts({ ...FULL, arp: { ...FULL.arp, mode } }).arp.mode).toBe(mode);
  });

  it.each([undefined, null, [], 'parts', 3])('gives the defaults for %j', (value) => {
    expect(parseParts(value)).toEqual(DEFAULT_PARTS);
  });

  it('gives the defaults for a part that is not a record', () => {
    expect(parseParts({ ...FULL, chords: null }).chords).toEqual(DEFAULT_PARTS.chords);
    expect(parseParts({ ...FULL, arp: [] }).arp).toEqual(DEFAULT_PARTS.arp);
  });

  it('loads a fast triplet rate and the most hits and rotation', () => {
    const arp = { ...FULL.arp, rate: '1/16T', hits: 31, rotate: 31 };

    expect(parseParts({ ...FULL, arp }).arp).toEqual(arp);
  });

  it.each([1, 2, 4])('keeps a length of %i bars, in Random too', (bars) => {
    const arp = { ...FULL.arp, mode: 'random', bars };

    expect(parseParts({ ...FULL, arp }).arp.bars).toBe(bars);
  });

  it.each([undefined, 3, '2'])('loads a length of %j as one bar', (bars) => {
    expect(parseParts({ ...FULL, arp: { ...FULL.arp, bars } }).arp.bars).toBe(1);
  });

  it.each([true, false])('keeps Lift saved as %j at every length', (lift) => {
    for (const bars of [1, 2, 4]) {
      expect(parseParts({ ...FULL, arp: { ...FULL.arp, bars, lift } }).arp.lift).toBe(lift);
    }
  });

  it.each([
    [undefined, 1, true],
    [undefined, 2, false],
    [undefined, 4, false],
    ['yes', 1, true],
    ['yes', 2, false],
    ['yes', 4, false],
  ])('reads Lift saved as %j at length %i as %j, so that it sounds as it did', (lift, bars, on) => {
    expect(parseParts({ ...FULL, arp: { ...FULL.arp, bars, lift } }).arp.lift).toBe(on);
  });

  it.each([
    ['chords', 'voicing', 'wide'],
    ['chords', 'voiceLeading', 'yes'],
    ['chords', 'pattern', 'samba'],
    ['chords', 'seed', -1],
    ['chords', 'seed', 1.5],
    ['chords', 'seed', 2 ** 32],
    ['chords', 'seed', '5'],
    ['arp', 'on', 1],
    ['arp', 'mode', 'chaos'],
    ['arp', 'rate', '1/64'],
    ['arp', 'octaves', 4],
    ['arp', 'octaves', 1.5],
    ['arp', 'gate', 'staccato'],
    ['arp', 'seed', -1],
    ['arp', 'seed', 1.5],
    ['arp', 'seed', 2 ** 32],
    ['arp', 'seed', '7'],
    ['arp', 'hits', 0],
    ['arp', 'hits', 32],
    ['arp', 'hits', 1.5],
    ['arp', 'hits', '3'],
    ['arp', 'rotate', -1],
    ['arp', 'rotate', 32],
    ['arp', 'rotate', 1.5],
  ] as const)('falls back for %s.%s = %j and keeps the other fields', (part, field, value) => {
    const other = part === 'chords' ? 'arp' : 'chords';
    const parsed = parseParts({ ...FULL, [part]: { ...FULL[part], [field]: value } });
    const defaults = new Map<string, unknown>(Object.entries(DEFAULT_PARTS[part]));

    expect(parsed[part]).toEqual({ ...PARSED[part], [field]: defaults.get(field) });
    expect(parsed[other]).toEqual(PARSED[other]);
  });

  it('keeps a package 4 arpeggiator without a seed and gives it seed 1', () => {
    const old: Record<string, unknown> = { ...FULL.arp };

    delete old.seed;

    expect(parseParts({ ...FULL, arp: old }).arp).toEqual({ ...PARSED.arp, seed: ARP_SEED });
  });

  it('loads a chord part from before the seed unchanged, with the default seed', () => {
    const old = { on: false, voicing: 'open', voiceLeading: true, pattern: 'push', sound: 'pluck' };

    expect(parseParts({ ...FULL, chords: old }).chords).toEqual({ ...old, seed: CHORD_SEED });
  });

  it('keeps the Invent rhythm', () => {
    const chords = { ...FULL.chords, pattern: 'invent' };

    expect(parseParts({ ...FULL, chords }).chords.pattern).toBe('invent');
  });

  it('loads a state from before Hits and Rotate as All and 0', () => {
    const old: Record<string, unknown> = { ...FULL.arp };

    delete old.hits;
    delete old.rotate;

    expect(parseParts({ ...FULL, arp: old }).arp).toEqual({
      ...PARSED.arp,
      hits: 'all',
      rotate: 0,
    });
  });

  it('keeps a valid seed at the edges of its range', () => {
    const seed = (value: number) =>
      parseParts({ ...FULL, arp: { ...FULL.arp, seed: value } }).arp.seed;

    expect(seed(0)).toBe(0);
    expect(seed(2 ** 32 - 1)).toBe(2 ** 32 - 1);
  });

  it('keeps a sound id of the right shape and drops anything else', () => {
    const sound = (value: unknown) =>
      parseParts({ ...FULL, chords: { ...FULL.chords, sound: value } }).chords.sound;

    expect(sound('pluck')).toBe(soundId('pluck'));
    expect(sound(null)).toBeNull();
    expect(sound('Pluck!')).toBeNull();
    expect(sound(42)).toBeNull();
    expect(sound('')).toBeNull();
  });

  it('applies the same sound rule to the arpeggiator', () => {
    expect(parseParts({ ...FULL, arp: { ...FULL.arp, sound: 'Nope' } }).arp.sound).toBeNull();
  });
});

describe('parseParts and the levels', () => {
  const full = { chords: 100, arp: 100, bass: 100 };

  it('keeps them', () => {
    expect(parseParts({ levels: { chords: 0, arp: 55, bass: 20 } }).levels).toEqual({
      chords: 0,
      arp: 55,
      bass: 20,
    });
  });

  it.each([-5, 105, 57, '50', undefined])('gives full for %s, each on its own', (value) => {
    expect(parseParts({ levels: { chords: value, arp: 55, bass: 20 } }).levels).toEqual({
      chords: 100,
      arp: 55,
      bass: 20,
    });
    expect(parseParts({ levels: { chords: 55, arp: value, bass: 20 } }).levels).toEqual({
      chords: 55,
      arp: 100,
      bass: 20,
    });
    expect(parseParts({ levels: { chords: 55, arp: 20, bass: value } }).levels).toEqual({
      chords: 55,
      arp: 20,
      bass: 100,
    });
  });

  it('gives full for a record without them', () => {
    expect(parseParts(FULL).levels).toEqual(full);
  });
});

describe('parseParts and the bass', () => {
  it.each([
    ['on', false],
    ['pattern', 'octaves'],
    ['rhythm', 'offbeat'],
    ['outsideNotes', true],
    ['sound', 'pluck'],
    ['seed', 0],
  ])('keeps %s', (field, value) => {
    expect(parseParts({ ...FULL, bass: { ...FULL.bass, [field]: value } }).bass).toEqual({
      ...FULL.bass,
      [field]: value,
    });
  });

  it.each([
    ['on', 'yes'],
    ['pattern', 'slap'],
    ['rhythm', 'swing'],
    ['outsideNotes', 1],
    ['sound', 'Nope'],
    ['seed', -1],
    ['seed', 1.5],
  ] as const)('falls back for %s = %j and keeps the other fields', (field, value) => {
    const defaults = new Map<string, unknown>(Object.entries(DEFAULT_PARTS.bass));
    const parsed = parseParts({ ...FULL, bass: { ...FULL.bass, [field]: value } });

    expect(parsed.bass).toEqual({ ...FULL.bass, [field]: defaults.get(field) });
    expect(parsed.arp).toEqual(PARSED.arp);
  });

  it.each([undefined, null, 'bass'])(
    'gives a record with %j for bass the defaults, off',
    (bass) => {
      expect(parseParts({ ...FULL, bass }).bass).toEqual({
        on: false,
        pattern: 'root',
        rhythm: 'beat',
        outsideNotes: true,
        sound: null,
        seed: BASS_SEED,
      });
    },
  );
});
