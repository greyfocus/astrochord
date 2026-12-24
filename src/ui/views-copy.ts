import type { Part } from '$core/arrangement';

/** How each part is named above its step grid and as its sheet's heading. */
export const PART_CAPTIONS: Readonly<Record<Part, string>> = {
  chords: 'Chord part',
  arp: 'Arpeggiator',
  bass: 'Bass line',
};

export const STEPS_TITLE = 'Steps in one bar';

/** Starts the bass's own line under a chord in Notes to copy. */
export const BASS_LINE_LABEL = 'Bass';
export const NOTES_TITLE = 'Notes to copy';

export const KEYBOARD_TITLE = 'Keyboard';

export const STEPS_HINT =
  'One square per sixteenth note, as on a step sequencer. The outlined square is playing now.';

export const NOTES_HINT = 'Middle C is C3, as in Ableton Live.';
