import { describe, expect, it } from 'vitest';

import { PARTS } from '.';

describe('PARTS', () => {
  it('lists the chord part, then the arpeggiator, then the bass', () => {
    expect(PARTS).toEqual(['chords', 'arp', 'bass']);
  });
});
