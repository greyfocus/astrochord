import { expect, test } from 'vitest';
import {
  BASS_PATTERN_HINTS,
  BASS_PATTERN_LABELS,
  BASS_RHYTHM_HINTS,
  BASS_RHYTHM_LABELS,
  bassMoreSummary,
  OUTSIDE_NOTES_HINT,
  ROLL_BASS_HINTS,
} from './bass-copy.js';

test('the patterns are named and explained as the spec has them', () => {
  expect(BASS_PATTERN_LABELS).toEqual({
    root: 'Root',
    'root-fifth': 'Root-5th',
    octaves: 'Octaves',
    walking: 'Walking',
  });
  expect(BASS_PATTERN_HINTS).toEqual({
    root: 'Root: the note the chord is named after. Simple and solid.',
    'root-fifth': 'Root-5th: the root, then the fifth, five notes up the scale. A steady sway.',
    octaves: 'Octaves: the root, jumping up to the same note higher and back.',
    walking: 'Walking: moves from note to note, leading into the next chord.',
  });
});

test('the rhythms are named and explained as the spec has them', () => {
  expect(BASS_RHYTHM_LABELS).toEqual({
    held: 'Held',
    beat: 'On the beat',
    eighths: 'Eighths',
    offbeat: 'Offbeat',
    push: 'Push',
  });
  expect(BASS_RHYTHM_HINTS).toEqual({
    held: 'Held: long notes that leave room.',
    beat: 'On the beat: a note on every beat.',
    eighths: 'Eighths: short even notes that drive the loop.',
    offbeat: 'Offbeat: between the beats, as in house and disco.',
    push: 'Push: groups that lean across the beat.',
  });
});

test('Outside notes and the roll are explained as the spec has them', () => {
  const rhythm = 'Picks a different rhythm at random.';

  expect(OUTSIDE_NOTES_HINT).toBe(
    'Outside notes: the last note before a chord may sit just outside the key, a half step from the next root.',
  );
  expect(ROLL_BASS_HINTS).toEqual({
    root: rhythm,
    'root-fifth': rhythm,
    octaves: rhythm,
    walking: 'Finds another way to walk through the chords.',
  });
});

test('the closed More row names the seed only when it is not the default', () => {
  expect(bassMoreSummary(1)).toBe('');
  expect(bassMoreSummary(7)).toBe(' · seed 7');
});
