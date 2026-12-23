const BYTES_PER_MEGABYTE = 1_000_000;
const SIZE_DECIMALS = 1;
const PERCENT = 100;

/** The label over the Sound control. */
export const SOUND_FIELD_LABEL = 'Sound';

/** The Sound control's button, naming the part's sound. */
export const soundLabel = (name: string): string => `Sound: ${name}`;

/** What a sound costs to download, in decimal megabytes: `4.2 MB`. */
export function soundSize(bytes: number): string {
  return `${(bytes / BYTES_PER_MEGABYTE).toFixed(SIZE_DECIMALS)} MB`;
}

/** How far along a download is, as a whole number: it reaches 100 only when done. */
export function loadedPercent(fraction: number): number {
  return Math.floor(fraction * PERCENT);
}

/** How far a download is, from its fraction: `Loading · 40%`. */
export function loadingLabel(fraction: number): string {
  return `Loading · ${String(loadedPercent(fraction))}%`;
}

export const CANCEL_LOAD_LABEL = 'Cancel';

export const LOAD_FAILED = "Couldn't load. Check your connection and try again.";

/** The closed Sound control's word for a failed download. */
export const LOAD_FAILED_SHORT = "Couldn't load";

/** Names the progress of a download. */
export const loadingName = (name: string): string => `Loading ${name}`;

/** Said when a download starts, and when its sound is the part's. */
export const loadStarted = (name: string): string => `${loadingName(name)}.`;
export const loadEnded = (name: string): string => `${name} is ready.`;

export const TRY_AGAIN_LABEL = 'Try again';
