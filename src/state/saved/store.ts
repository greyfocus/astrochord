import type { Fields } from './fields';
import { parseState, SAVE_VERSION, STORAGE_KEY, DEFAULT_STATE } from './parse';
import type { SavedState } from './parse';

/** The part of `localStorage` the page uses. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  /** Optional, since only the kept loops take anything out again. */
  removeItem?(key: string): void;
}

/** Reads the saved state; any failure (no store, no record, bad JSON) gives the defaults. */
export function loadState(store: KeyValueStore | null): SavedState {
  try {
    const raw = store?.getItem(STORAGE_KEY) ?? null;

    return raw === null ? DEFAULT_STATE : parseState(JSON.parse(raw));
  } catch {
    return DEFAULT_STATE;
  }
}

/** A loop as it is kept: what `saveState` writes, but for whether the keyboard is shown. */
export function recordOf(loop: Pick<SavedState, 'settings' | 'progression' | 'parts'>): Fields {
  return {
    version: SAVE_VERSION,
    ...loop.settings,
    progression: loop.progression,
    parts: loop.parts,
  };
}

/** Writes the state; a missing or failing store (private mode, quota) is ignored. */
export function saveState(store: KeyValueStore | null, state: SavedState): void {
  try {
    store?.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...recordOf(state), keyboardOpen: state.keyboardOpen }),
    );
  } catch {
    // Saving is a convenience; the page works without it.
  }
}
