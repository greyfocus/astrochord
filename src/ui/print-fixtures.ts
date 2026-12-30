/** Loops for the page to print, and the page over one of them. */
import { render } from 'vitest-browser-svelte';
import { onTestFinished, vi } from 'vitest';

import type { Degree } from '$core/theory';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { ELECTRIC_PIANO, SYNTH_CATALOGUE } from '$playback/synth-catalogue';
import { addressOf } from '$state/address';
import { DEFAULT_PARTS } from '$state/parts';
import type { LoopContent } from '$state/records';
import { DEFAULT_SETTINGS } from '$state/settings';

import PrintPage from './PrintPage.svelte';
import { DEFAULT_THEME, PRINT_PAGE, applyTheme } from './themes.js';

type ChordAt = { readonly degree: Degree; readonly seventh?: boolean };

const chord = (at: ChordAt) => ({ borrowed: false, seventh: false, ...at });

const BALLAD_CHORDS: readonly ChordAt[] = [
  { degree: 6 },
  { degree: 4 },
  { degree: 1 },
  { degree: 5 },
];
const SHORT_STRIKE_CHORDS: readonly ChordAt[] = [
  { degree: 6 },
  { degree: 4 },
  { degree: 1 },
  { degree: 5, seventh: true },
];
const THREE_PART_CHORDS: readonly ChordAt[] = [
  { degree: 1 },
  { degree: 6 },
  { degree: 4 },
  { degree: 5 },
  { degree: 3 },
  { degree: 6 },
  { degree: 2 },
  { degree: 5 },
];
const MEDIANT: ChordAt = { degree: 3 };
const TONIC: ChordAt = { degree: 1 };

/** A slow ballad, strummed: the chord part alone. Its strikes are all long, so all take Slow. */
export const BALLAD: LoopContent = {
  settings: { ...DEFAULT_SETTINGS, tempo: bpm(78) },
  progression: BALLAD_CHORDS.map(chord),
  parts: {
    ...DEFAULT_PARTS,
    chords: { ...DEFAULT_PARTS.chords, pattern: 'ballad', strum: 'slow' },
  },
};

/**
 * Strummed in short strikes. The last chord is a seventh, whose four notes do not fit into them at
 * the slow gap, so both gaps occur.
 */
export const BOTH_GAPS: LoopContent = {
  settings: BALLAD.settings,
  progression: SHORT_STRIKE_CHORDS.map(chord),
  parts: {
    ...DEFAULT_PARTS,
    chords: { ...DEFAULT_PARTS.chords, pattern: 'charleston', strum: 'slow' },
  },
};

/** Eight bars with all three parts, the arpeggio in 1/16 triplets. */
export const THREE_PARTS: LoopContent = {
  settings: { ...DEFAULT_SETTINGS, tempo: bpm(96) },
  progression: THREE_PART_CHORDS.map(chord),
  parts: {
    ...DEFAULT_PARTS,
    arp: { ...DEFAULT_PARTS.arp, on: true, rate: '1/16T', gate: 'short' },
    bass: { ...DEFAULT_PARTS.bass, on: true },
  },
};

/** Eight bars of chords over Boom bap, which has hits of all three strengths. */
export const WITH_DRUMS: LoopContent = {
  settings: THREE_PARTS.settings,
  progression: THREE_PARTS.progression,
  parts: { ...DEFAULT_PARTS, drums: { ...DEFAULT_PARTS.drums, on: true, beat: 'boom-bap' } },
};

const SIXTEEN_BARS = 16;

/** The tallest roll the ranges allow: 50 rows, over 16 bars. */
export const TALLEST: LoopContent = {
  settings: { ...DEFAULT_SETTINGS, tonic: pitchClass(noteName('Db')) },
  progression: Array.from({ length: SIXTEEN_BARS }, (_, bar) =>
    chord(bar % 2 === 0 ? MEDIANT : TONIC),
  ),
  parts: {
    ...DEFAULT_PARTS,
    arp: {
      ...DEFAULT_PARTS.arp,
      on: true,
      mode: 'pedal',
      bars: 2,
      octaves: 3,
      rate: '1/32',
      sound: ELECTRIC_PIANO,
    },
  },
};

export const hashOf = (content: LoopContent, name = 'Loop') => `#${addressOf(name, content)}`;

/** The page to print at this hash, with its own colours; all is put back after the test. */
export async function printPage(hash: string, homeScreen = false) {
  const title = document.title;

  applyTheme(document.documentElement, PRINT_PAGE);
  history.replaceState(null, '', hash === '' ? location.pathname + location.search : hash);
  onTestFinished(() => {
    history.replaceState(null, '', location.pathname + location.search);
    applyTheme(document.documentElement, DEFAULT_THEME);
    document.title = title;
    vi.restoreAllMocks();
  });

  return await render(PrintPage, { catalogue: SYNTH_CATALOGUE, homeScreen });
}
