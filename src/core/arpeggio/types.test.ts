import { describe, expect, it } from 'vitest';

import { ARP_MODES, SEEDED_ARP_MODES, isArpHits, isArpRotate, isSeeded } from './types';

describe('isSeeded', () => {
  it('is true for exactly the seeded modes', () => {
    expect(ARP_MODES.filter(isSeeded)).toEqual([...SEEDED_ARP_MODES]);
  });

  it('is false for a fixed-order mode', () => {
    expect(isSeeded('up')).toBe(false);
  });
});

describe('isArpHits', () => {
  it.each(['all', 1, 15])('accepts %j', (value) => {
    expect(isArpHits(value)).toBe(true);
  });

  it.each([0, 16, 1.5, '3', null])('rejects %j', (value) => {
    expect(isArpHits(value)).toBe(false);
  });
});

describe('isArpRotate', () => {
  it.each([0, 15])('accepts %j', (value) => {
    expect(isArpRotate(value)).toBe(true);
  });

  it.each([-1, 16, 1.5, '0'])('rejects %j', (value) => {
    expect(isArpRotate(value)).toBe(false);
  });
});
