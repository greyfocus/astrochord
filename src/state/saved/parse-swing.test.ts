import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS } from '$state/settings';

import { parseState } from './parse';
import { recordOf } from './store';

const saved = (swing: unknown) => parseState({ version: 1, swing }).settings.swing;

describe('parseState and the swing', () => {
  it('is off by default', () => {
    expect(DEFAULT_SETTINGS.swing).toBe(50);
    expect(parseState({ version: 1 }).settings.swing).toBe(50);
  });

  it.each([50, 54, 58, 62, 66])('reads %i back as it was saved', (swing) => {
    const state = parseState({ version: 1, swing });
    const again = parseState(JSON.parse(JSON.stringify(recordOf(state))));

    expect(again.settings.swing).toBe(swing);
  });

  it.each([55, 0, '58', null])('gives Off for %j', (value) => {
    expect(saved(value)).toBe(50);
  });
});
