import { expect, test, vi } from 'vitest';
import type { ChordRef } from '$core/harmony';
import { seededRandom } from '$core/random';
import type { Degree } from '$core/theory';
import { DEFAULT_PARTS } from '$state/parts';
import { DEFAULT_STATE } from '$state/saved';
import type { SavedState } from '$state/saved';
import { TEST_CATALOGUE, minorRiff } from './app-fixtures';
import { Studio } from './studio.svelte.js';

const SEED = 1;
const ROLL_LENGTH = 4;

const triad = (degree: Degree): ChordRef => ({ degree, borrowed: false, seventh: false });

function studioOf(degrees: readonly Degree[], change: Partial<SavedState> = {}) {
  const save = vi.fn();
  const studio = new Studio(
    { ...DEFAULT_STATE, progression: degrees.map(triad), ...change },
    save,
    TEST_CATALOGUE,
    seededRandom(SEED),
  );

  return { studio, save };
}

function fail(): never {
  throw new Error('missing');
}

const names = (notes: readonly { name: string; pitch: number }[]) =>
  notes.map((n) => `${n.name}${String(Math.floor(n.pitch / 12) - 2)}`);

test('the explored chord is the selected one, else the last, else none', () => {
  const { studio } = studioOf([1, 4, 5]);

  expect(studio.exploredIndex).toBe(2);
  expect(studio.explored?.symbol).toBe('G');
  studio.select(1);
  expect(studio.exploredIndex).toBe(1);
  expect(studio.explored?.symbol).toBe('F');
  studio.clear();
  expect(studio.exploredIndex).toBeNull();
  expect(studio.explored).toBeNull();
  expect(studio.next).toEqual({ strong: [], smooth: [], twist: [] });
  expect(studio.builtVoicing).toEqual([]);
  expect(studio.pairVoicings(studio.palette.diatonic[0] ?? fail())).toEqual([]);
});

test('where next from G in C major: strong is only C', () => {
  const { studio } = studioOf([1, 5]);

  expect(studio.next.strong.map((move) => move.to.symbol)).toEqual(['C']);
});

test('inserting after the selected chord selects the new one', () => {
  const { studio, save } = studioOf([1, 5]);

  studio.select(0);
  expect(studio.insertAfterExplored(triad(6))).toBe(1);
  expect(studio.progression.map((ref) => ref.degree)).toEqual([1, 6, 5]);
  expect(studio.selected).toBe(1);
  expect(studio.exploredIndex).toBe(1);
  expect(save).toHaveBeenCalledWith(studio.session.saved);
});

test('inserting without a selection appends, and nothing is inserted when full', () => {
  const { studio } = studioOf([1, 5]);

  expect(studio.insertAfterExplored(triad(6))).toBe(2);
  expect(studio.progression.map((ref) => ref.degree)).toEqual([1, 5, 6]);
  expect(studio.selected).toBeNull();

  const full = studioOf([1, 2, 3, 4, 5, 6, 7, 1]).studio;

  expect(full.insertAfterExplored(triad(6))).toBeNull();
});

test('loading a preset sets its scale, and it is the preset until a chord is added', () => {
  const { studio } = studioOf([1, 5]);

  expect(studio.preset).toBeNull();
  expect(studio.canUndo).toBe(false);
  expect(studio.loadPreset(minorRiff())).toBe(true);
  expect(studio.settings.scale).toBe('minor');
  expect(studio.preset?.id).toBe('minor-riff');
  expect(studio.canUndo).toBe(true);
  expect(studio.loadPreset(minorRiff())).toBe(false);
  studio.add(triad(5));
  expect(studio.preset).toBeNull();
  expect(studio.canUndo).toBe(false);
});

test('rolling gives four chords, the same four for the same seed', () => {
  const first = studioOf([1]).studio;
  const second = studioOf([1]).studio;

  expect(first.rollProgression()).toBe(true);
  expect(second.rollProgression()).toBe(true);
  expect(first.progression).toHaveLength(ROLL_LENGTH);
  expect(second.progression).toEqual(first.progression);
});

test('undo brings back the progression and scale a preset replaced, with none selected', () => {
  const { studio } = studioOf([1, 5]);

  studio.select(1);
  studio.loadPreset(minorRiff());
  expect(studio.selected).toBeNull();
  expect(studio.undo()).toBe(true);
  expect(studio.progression.map((ref) => ref.degree)).toEqual([1, 5]);
  expect(studio.settings.scale).toBe('major');
  expect(studio.selected).toBeNull();
  expect(studio.canUndo).toBe(false);
  expect(studio.undo()).toBe(false);
});

test('the pair from G to C is voice-led in close position', () => {
  const { studio } = studioOf([5]);
  const c = studio.palette.diatonic[0] ?? fail();
  const [first = [], second = []] = studio.pairVoicings(c);

  expect(names(first)).toEqual(['G3', 'B3', 'D4']);
  expect(names(second)).toEqual(['G3', 'C4', 'E4']);
});

test('the built voicing of G7 is G3 B3 D4 F4', () => {
  const { studio } = studioOf([], { progression: [{ degree: 5, borrowed: false, seventh: true }] });

  expect(names(studio.builtVoicing)).toEqual(['G3', 'B3', 'D4', 'F4']);
});

test('the explanation of C Am F G goes back home', () => {
  const { studio } = studioOf([1, 6, 4, 5]);

  expect(studio.explanation.into).toHaveLength(ROLL_LENGTH);
  expect(studio.explanation.back?.kind).toBe('home');
  expect(studio.explanation.back?.to.symbol).toBe('C');
});

test('rolling the chord part saves a different voicing and pattern', () => {
  const { studio, save } = studioOf([1, 5]);
  const before = studio.parts.chords;

  expect(studio.rollChordPart()).toBe(true);

  const after = studio.parts.chords;

  expect(after.voicing !== before.voicing || after.pattern !== before.pattern).toBe(true);
  expect(after.voiceLeading).toBe(before.voiceLeading);
  expect(save).toHaveBeenLastCalledWith(studio.session.saved);
});

test('rolling the arpeggiator saves a new seed and changes its random notes', () => {
  const { studio, save } = studioOf([1, 5], {
    parts: { ...DEFAULT_PARTS, arp: { ...DEFAULT_PARTS.arp, on: true, mode: 'random' } },
  });
  const arpPitches = () =>
    studio.sequence.events.filter((e) => e.part === 'arp').map((e) => e.pitch);
  const before = arpPitches();
  const seed = studio.parts.arp.seed;

  expect(studio.rollArpSeed()).toBe(true);
  expect(studio.parts.arp.seed).not.toBe(seed);
  expect(save).toHaveBeenLastCalledWith(studio.session.saved);
  expect(arpPitches()).not.toEqual(before);
});
