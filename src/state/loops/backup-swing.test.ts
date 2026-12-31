import { describe, expect, it } from 'vitest';

import { readBackup } from './backup';
import { listText, loopsIn } from './list';

const CHORD = { degree: 1, borrowed: false, seventh: false };
const LOOP = { id: 'a', name: 'A', version: 1, progression: [CHORD] };

function loopsOf(record: object) {
  const backup = readBackup(listText([record]));

  if (backup.status !== 'read') throw new Error(backup.status);

  return loopsIn(backup.records);
}

describe('the swing in a backup', () => {
  it('is Off for a loop from before it', () => {
    expect(loopsOf(LOOP).loops[0]?.content.settings.swing).toBe(50);
  });

  it('comes back as it was kept', () => {
    expect(loopsOf({ ...LOOP, swing: 58 }).loops[0]?.content.settings.swing).toBe(58);
  });

  it('makes a loop unreadable when it is not known', () => {
    expect(loopsOf({ ...LOOP, swing: 55 })).toEqual({ loops: [], unreadable: 1 });
  });
});
