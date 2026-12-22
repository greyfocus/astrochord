import type { Credit } from '$core/sound';

export const START_AGAIN_LABEL = 'Start again';

export const SOUNDS_LABEL = 'Sounds and credits';

export const ABOUT_LABEL = 'About Astrochord';

export const ABOUT_TEXT =
  'Astrochord is a toy for finding chord progressions and ways to play them, made for hobby producers with little music theory. Everything runs in your browser.';

export const SOURCE_LABEL = 'Source code on GitHub';

export const SOURCE_URL = 'https://github.com/greyfocus/Astrochord';

/** Who to thank for a sound, and under what licence. */
export const creditLine = (credit: Credit | null): string =>
  credit === null
    ? 'Made in your browser. Nothing to credit.'
    : `By ${credit.author}, ${credit.source}, ${credit.licence}.`;
