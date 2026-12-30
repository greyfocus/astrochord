import { describe, expect, it } from 'vitest';

import { MIDDLE_C, midi } from '$core/theory';

import { DRUM_KEYS, DRUMS, drumKeyName, drumOf } from '.';

describe('the drums', () => {
  it('stand from the ride down to the kick', () => {
    expect(DRUMS).toEqual(['ride', 'open', 'closed', 'clap', 'rim', 'snare', 'kick']);
  });

  it.each([
    ['kick', 36, 'C1'],
    ['rim', 37, 'C#1'],
    ['snare', 38, 'D1'],
    ['clap', 39, 'D#1'],
    ['closed', 42, 'F#1'],
    ['open', 46, 'A#1'],
    ['ride', 51, 'D#2'],
  ] as const)('puts the %s on key %i, called %s', (drum, key, name) => {
    expect(DRUM_KEYS[drum]).toBe(key);
    expect(drumKeyName(drum)).toBe(name);
    expect(drumOf(DRUM_KEYS[drum])).toBe(drum);
  });

  it('has no drum on another key', () => {
    expect(drumOf(MIDDLE_C)).toBeNull();
    expect(drumOf(midi(40))).toBeNull();
  });
});
