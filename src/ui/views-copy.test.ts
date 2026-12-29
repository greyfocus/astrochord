import { expect, test } from 'vitest';
import { midi, noteName, pitchName } from '$core/theory';
import { stepCount } from '$core/time';
import { copyName, ringingLine, shortGapPhrase, stepsHint, strumLine } from './views-copy.js';

const PLAYING = 'The outlined square is playing now.';
const SIXTEENTHS = `One square per sixteenth note, as on a step sequencer. ${PLAYING}`;

test.each([
  ['4/4', 16, SIXTEENTHS],
  ['3/4', 12, SIXTEENTHS],
  ['6/8', 12, SIXTEENTHS],
  ['4/4', 12, `One square per triplet note. ${PLAYING}`],
  ['3/4', 9, `One square per triplet note. ${PLAYING}`],
  ['4/4', 24, `One square per fast triplet note, six to a beat. ${PLAYING}`],
  ['3/4', 18, `One square per fast triplet note, six to a beat. ${PLAYING}`],
  ['4/4', 32, `One square per 1/32 note. ${PLAYING}`],
  ['6/8', 24, `One square per 1/32 note. ${PLAYING}`],
] as const)('the hint in %s with %s cells names the square', (meter, cells, hint) => {
  expect(stepsHint(stepCount(cells), meter)).toBe(hint);
});

const barNote = (name: string, pitch: number, tied: boolean) => ({
  name: pitchName(noteName(name), midi(pitch)),
  pitch: midi(pitch),
  tied,
});

test('a tied note is marked in words', () => {
  expect(copyName(barNote('G', 67, true))).toBe('G3 (tied)');
  expect(copyName(barNote('G', 67, false))).toBe('G3');
});

test('the line names the tied notes alone, and there is none without one', () => {
  const struck = barNote('A', 69, false);

  expect(ringingLine([barNote('G#', 68, true), struck])).toBe(
    'Still ringing from the bar before: G♯3.',
  );
  expect(ringingLine([struck])).toBeNull();
  expect(ringingLine([])).toBeNull();
});

test.each([
  [['fast'], 'Strummed: each note starts a 1/128 note after the one below.'],
  [['slow'], 'Strummed: each note starts a 1/32 note after the one below.'],
  [
    ['slow', 'fast'],
    'Strummed: each note starts a 1/32 note after the one below, or a 1/128 note on short chords.',
  ],
] as const)('the line for the paces %j', (paces, line) => {
  expect(strumLine(paces)).toBe(line);
});

test('a bar with no strike of two notes has no strum line', () => {
  expect(strumLine([])).toBeNull();
});

test('the gap of short chords is named only when there is one', () => {
  expect(shortGapPhrase('fast')).toBe(', or a 1/128 note on short chords');
  expect(shortGapPhrase(undefined)).toBe('');
});
