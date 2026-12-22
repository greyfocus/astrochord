import { parseState, SAVE_VERSION, STORAGE_KEY, DEFAULT_STATE } from './parse';
import type { SavedState } from './parse';

/** The part of `localStorage` the page uses. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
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

/** Writes the state; a missing or failing store (private mode, quota) is ignored. */
export function saveState(store: KeyValueStore | null, state: SavedState): void {
  try {
    store?.setItem(
      STORAGE_KEY,
      JSON.stringify({
        version: SAVE_VERSION,
        ...state.settings,
        progression: state.progression,
        parts: state.parts,
        keyboardOpen: state.keyboardOpen,
      }),
    );
  } catch {
    // Saving is a convenience; the page works without it.
  }
}
