import { expect, test, vi } from 'vitest';
import { seededRandom } from '$core/random';
import { level, soundId } from '$core/sound';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { TEST_SOUND, TEST_SOUND_2 } from '$playback/fake-engine';
import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_STATE } from '$state/saved';
import type { SavedState } from '$state/saved';
import { TEST_CATALOGUE } from './app-fixtures';
import { Studio } from './studio.svelte.js';
import { studioOf } from './views-fixtures';

const ONE: SavedState = {
  ...DEFAULT_STATE,
  progression: [{ degree: 1, borrowed: false, seventh: false }],
};

test('saves once with the new state for each transition that changes it', () => {
  const save = vi.fn();
  const studio = new Studio(ONE, save, TEST_CATALOGUE, seededRandom(1));

  studio.setTempo(bpm(120));
  expect(save).toHaveBeenCalledTimes(1);
  expect(save).toHaveBeenLastCalledWith(studio.session.saved);
  expect(studio.settings.tempo).toBe(120);

  const transitions = [
    () => {
      studio.setMeter('3/4');
    },
    () => {
      studio.setChordKind('seventh');
    },
    () => {
      studio.setTonic(pitchClass(noteName('D')));
    },
    () => {
      studio.setScale('minor');
    },
    () => {
      studio.add({ degree: 5, borrowed: false, seventh: false });
    },
    () => {
      studio.move(0, 1);
    },
    () => {
      studio.remove(0);
    },
    () => {
      studio.clear();
    },
  ];

  for (const [index, transition] of transitions.entries()) {
    transition();
    expect(save).toHaveBeenCalledTimes(index + 2);
    expect(save).toHaveBeenLastCalledWith(studio.session.saved);
  }
});

test('does not save when nothing changes, or for a selection', () => {
  const save = vi.fn();
  const studio = new Studio(ONE, save, TEST_CATALOGUE, seededRandom(1));

  studio.setTempo(studio.settings.tempo);
  studio.select(0);
  expect(studio.selected).toBe(0);
  studio.select(null);
  expect(save).not.toHaveBeenCalled();
});

test('reads the chords in the key and scale', () => {
  const studio = new Studio(ONE, vi.fn(), TEST_CATALOGUE, seededRandom(1));

  expect(studio.chords.map((c) => c.symbol)).toEqual(['C']);
  studio.setScale('minor');
  expect(studio.chords.map((c) => c.symbol)).toEqual(['Cm']);
  expect(studio.palette.diatonic).toHaveLength(7);
  studio.setScale('major');
  studio.setTonic(pitchClass(noteName('Bb')));
  expect(studio.chords.map((c) => c.symbol)).toEqual(['Bb']);
  expect(studio.key.tonic).toBe('Bb');
  expect(studio.progression).toHaveLength(1);
});

test('says whether the saved state changed', () => {
  const studio = new Studio(ONE, vi.fn(), TEST_CATALOGUE, seededRandom(1));

  expect(studio.setTempo(studio.settings.tempo)).toBe(false);
  expect(studio.setMeter(studio.settings.meter)).toBe(false);
  expect(studio.select(0)).toBe(false);
  expect(studio.setMeter('3/4')).toBe(true);
  expect(studio.setTempo(bpm(120))).toBe(true);
  expect(studio.clear()).toBe(true);
  expect(studio.clear()).toBe(false);
});

const TWO: SavedState = {
  ...DEFAULT_STATE,
  progression: [
    { degree: 1, borrowed: false, seventh: false },
    { degree: 4, borrowed: false, seventh: false },
  ],
};

function withSounds(chords: string | null, arp: string | null): SavedState {
  return {
    ...TWO,
    parts: {
      ...DEFAULT_STATE.parts,
      chords: { ...DEFAULT_STATE.parts.chords, sound: chords === null ? null : soundId(chords) },
      arp: { ...DEFAULT_STATE.parts.arp, sound: arp === null ? null : soundId(arp) },
    },
  };
}

const NO_NOTICE = { chords: null, arp: null, bass: null, drums: null };
const REPLACED = 'Test sound is playing instead.';

test('each part plays its own default sound when none was saved', () => {
  const studio = new Studio(TWO, vi.fn(), TEST_CATALOGUE, seededRandom(1));

  expect(studio.chordSound).toBe(TEST_SOUND);
  expect(studio.arpSound).toBe(TEST_SOUND_2);
  expect(studio.soundNoticeOf).toEqual(NO_NOTICE);
});

test('a part setting changes the sequence and is saved', () => {
  const save = vi.fn();
  const studio = new Studio(TWO, save, TEST_CATALOGUE, seededRandom(1));
  const before = studio.sequence;

  expect(studio.setChordPart({ voicing: 'spread' })).toBe(true);
  expect(studio.parts.chords.voicing).toBe('spread');
  expect(studio.sequence).not.toBe(before);
  expect(save).toHaveBeenLastCalledWith(studio.session.saved);
  expect(studio.sequence.events.some((e) => e.part === 'arp')).toBe(false);
  expect(studio.setArp({ on: true })).toBe(true);
  expect(studio.sequence.events.some((e) => e.part === 'arp' && e.sound === TEST_SOUND_2.id)).toBe(
    true,
  );
  expect(save).toHaveBeenCalledTimes(2);
  expect(studio.setArp({ on: true })).toBe(false);
  expect(save).toHaveBeenCalledTimes(2);
});

test('the voicings are the ones the chord part plays, voice-led by default', () => {
  const studio = new Studio(TWO, vi.fn(), TEST_CATALOGUE, seededRandom(1));
  const played = studio.sequence.events.filter((e) => e.part === 'chords');

  expect(studio.voicings.flat().map((n) => n.pitch)).toEqual([60, 64, 67, 60, 65, 69]);
  expect(played.map((e) => e.pitch)).toEqual(studio.voicings.flat().map((n) => n.pitch));
  studio.setChordPart({ voiceLeading: false });
  expect(studio.voicings.flat().map((n) => n.pitch)).toEqual([60, 64, 67, 65, 69, 72]);
});

test('an unknown saved sound gives the default sound and a notice', () => {
  const studio = new Studio(
    withSounds('harpsichord', null),
    vi.fn(),
    TEST_CATALOGUE,
    seededRandom(1),
  );

  expect(studio.chordSound).toBe(TEST_SOUND);
  expect(studio.soundNoticeOf).toEqual({ ...NO_NOTICE, chords: REPLACED });
});

test('two unknown sounds give two notices, the arpeggiator replaced by the fallback', () => {
  const studio = new Studio(
    withSounds('harpsichord', 'celesta'),
    vi.fn(),
    TEST_CATALOGUE,
    seededRandom(1),
  );

  expect(studio.arpSound).toBe(TEST_SOUND);
  expect(studio.soundNoticeOf).toEqual({ ...NO_NOTICE, chords: REPLACED, arp: REPLACED });
});

test.each([
  ['voicing', { voicing: 'open' }],
  ['rhythm', { pattern: 'pulse' }],
  ['sound', { sound: TEST_SOUND_2.id }],
] as const)('changing the chord part %s clears its notice and saves the sound', (_n, change) => {
  const save = vi.fn();
  const studio = new Studio(
    withSounds('harpsichord', 'celesta'),
    save,
    TEST_CATALOGUE,
    seededRandom(1),
  );

  studio.setChordPart(change);
  expect(studio.soundNoticeOf).toEqual({ ...NO_NOTICE, arp: REPLACED });
  expect(studio.parts.chords.sound).toBe('sound' in change ? change.sound : TEST_SOUND.id);
  expect(save).toHaveBeenCalledOnce();
});

test('changing an arpeggiator setting clears its notice and saves the sound', () => {
  const studio = new Studio(
    withSounds('harpsichord', 'celesta'),
    vi.fn(),
    TEST_CATALOGUE,
    seededRandom(1),
  );

  studio.setArp({ mode: 'down' });
  expect(studio.parts.arp.sound).toBe(TEST_SOUND.id);
  expect(studio.soundNoticeOf).toEqual({ ...NO_NOTICE, chords: REPLACED });
  studio.setChordPart({ voiceLeading: false });
  expect(studio.soundNoticeOf).toEqual(NO_NOTICE);
});

test('a setting changed while no sound is saved keeps the default unsaved', () => {
  const studio = new Studio(TWO, vi.fn(), TEST_CATALOGUE, seededRandom(1));

  studio.setChordPart({ voicing: 'open' });
  studio.setArp({ on: true });
  expect(studio.parts.chords.sound).toBeNull();
  expect(studio.parts.arp.sound).toBeNull();
});

test('the arpeggiator hits setting reaches the arrangement', () => {
  const studio = new Studio(ONE, vi.fn(), TEST_CATALOGUE, seededRandom(1));

  studio.setArp({ on: true, rate: '1/8', hits: 3 });

  expect(studio.sequence.events.filter((e) => e.part === 'arp')).toHaveLength(3);
});

test('keeps the keyboard row open or closed, saving only a change', () => {
  const save = vi.fn();
  const studio = new Studio(ONE, save, TEST_CATALOGUE, seededRandom(1));

  expect(studio.keyboardOpen).toBe(false);
  expect(studio.setKeyboardOpen(true)).toBe(true);
  expect(studio.keyboardOpen).toBe(true);
  expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ keyboardOpen: true }));
  expect(studio.setKeyboardOpen(true)).toBe(false);
  expect(save).toHaveBeenCalledOnce();
});

test('starts again, and its undo point brings everything back', () => {
  const studio = new Studio(ONE, vi.fn(), TEST_CATALOGUE, seededRandom(1));

  expect(studio.undoPoint).toBeNull();
  expect(studio.startAgain()).toBe(true);
  expect(studio.progression).toEqual([]);
  expect(studio.undoPoint).toBe(studio.session.undo);
  expect(studio.canUndo).toBe(true);
  studio.undo();
  expect(studio.progression).toEqual(ONE.progression);
  expect(studio.undoPoint).toBeNull();
});

test('offers the catalogue’s sounds', () => {
  const studio = new Studio(TWO, vi.fn(), TEST_CATALOGUE, seededRandom(1));

  expect(studio.sounds).toBe(TEST_CATALOGUE.sounds);
});

test('with the chord part off it plays nothing, and the chords are voiced as before', () => {
  const studio = studioOf([1, 5]);
  const voicings = studio.voicings;

  expect(studio.partsOn).toEqual({ chords: true, arp: false, bass: false, drums: false });
  expect(studio.listedPart).toBe('chords');
  studio.setChordPart({ on: false });

  expect(studio.sequence.events.filter((e) => e.part === 'chords')).toEqual([]);
  expect(studio.voicings).toEqual(voicings);
  expect(studio.partsOn).toEqual({ chords: false, arp: false, bass: false, drums: false });
  expect(studio.listedPart).toBeNull();
});

test('the listed part is the first one that is on', () => {
  const chords = { ...DEFAULT_PARTS.chords, on: false };
  const studio = studioOf([1], { chords, arp: { ...DEFAULT_PARTS.arp, on: true } });

  expect(studio.listedPart).toBe('arp');
});

test('a level leaves the sequence the same object, and is saved', () => {
  const save = vi.fn();
  const studio = new Studio(ONE, save, TEST_CATALOGUE, seededRandom(1));
  const sequence = studio.sequence;

  expect(studio.setLevel('chords', level(50))).toBe(true);
  expect(studio.sequence).toBe(sequence);
  expect(studio.parts.levels.chords).toBe(level(50));
  expect(save).toHaveBeenLastCalledWith({ ...ONE, parts: studio.parts });
  expect(studio.setLevel('chords', level(50))).toBe(false);
});
