import { describe, expect, it } from 'vitest';

import { ARP_MODES, SEEDED_ARP_MODES, isSeeded } from './types';

describe('isSeeded', () => {
  it('is true for exactly the seeded modes', () => {
    expect(ARP_MODES.filter(isSeeded)).toEqual([...SEEDED_ARP_MODES]);
  });

  it('is false for a fixed-order mode', () => {
    expect(isSeeded('up')).toBe(false);
  });
});
