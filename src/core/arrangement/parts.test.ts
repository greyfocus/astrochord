import { describe, expect, it } from 'vitest';

import { PARTS, PITCHED_PARTS, isPitched } from '.';

describe('PARTS', () => {
  it('lists the chord part, then the arpeggiator, then the bass and the drums', () => {
    expect(PARTS).toEqual(['chords', 'arp', 'bass', 'drums']);
  });
});

describe('the pitched parts', () => {
  it('are every part but the drums', () => {
    expect(PITCHED_PARTS).toEqual(['chords', 'arp', 'bass']);
    expect(PARTS.filter((part) => !isPitched(part))).toEqual(['drums']);
  });
});
