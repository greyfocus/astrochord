/** The beats a drum part can play (the spec's section 4). */

/** The beats in the groups the menu shows them in. */
export const BEAT_GROUPS = {
  club: ['four-on-the-floor', 'two-step', 'dembow'],
  band: ['rock', 'half-time', 'funk', 'breakbeat', 'shuffle'],
  'laid-back': ['boom-bap', 'sparse', 'bossa', 'one-drop', 'swing-ride', 'invent'],
} as const;

export type BeatId = (typeof BEAT_GROUPS)[keyof typeof BEAT_GROUPS][number];

/** A beat written in the table; Invent makes its own. */
export type WrittenBeatId = Exclude<BeatId, 'invent'>;

/** Every beat: the groups in turn, which is the menu's order. */
export const BEAT_IDS: readonly BeatId[] = Object.values(BEAT_GROUPS).flat();
