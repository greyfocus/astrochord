import { tick } from 'svelte';

import type { Part } from '$core/arrangement';
import type { PresetStyle } from '$core/presets';
import type { UndoPoint } from '$state/session';
import type { Parts } from '$state/parts';
import type { Settings } from '$state/settings';

export type ChordTab = 'next' | 'built' | 'why';

/** The line said after a preset, a new idea or an opened loop, with what it left. */
export interface Loaded {
  readonly text: string;
  readonly point: UndoPoint;
  readonly settings: Settings;
  readonly parts: Parts;
}

/**
 * Whether the line still holds: until the next change. A level is no change here, except after an
 * opened loop, whose Undo point holds the levels.
 */
export function stillHolds(
  loaded: Loaded,
  now: {
    readonly undoPoint: UndoPoint | null;
    readonly settings: Settings;
    readonly parts: Parts;
  },
): boolean {
  const { chords, arp, bass, drums, shapes } = loaded.parts;

  return (
    now.undoPoint === loaded.point &&
    now.settings === loaded.settings &&
    now.parts.chords === chords &&
    now.parts.arp === arp &&
    now.parts.bass === bass &&
    now.parts.drums === drums &&
    now.parts.shapes === shapes
  );
}

/** What a part's detail is about: how it sounds, or which notes it plays. */
export type PartSide = 'sound' | 'notes';

export interface PartDetail {
  readonly kind: 'part';
  readonly part: Part;
  readonly side: PartSide;
}

/** Something that opens in a sheet, a panel or the right pane. The chord card shows the selected chord. */
export type Detail =
  | { readonly kind: 'chord' }
  | { readonly kind: 'progression' }
  | PartDetail
  | { readonly kind: 'key' }
  | { readonly kind: 'presets' }
  | { readonly kind: 'menu' }
  | { readonly kind: 'loops' }
  | { readonly kind: 'export' };

// The `data-focus-key`s of the buttons there is one of.
/** The compact layout's key button, and the key select that takes its place on wide screens. */
export const KEY_BUTTON_KEY = 'key';
export const MENU_KEY = 'menu';
export const PRESETS_KEY = 'presets';
export const EXPLAIN_KEY = 'explain';
export const UNDO_KEY = 'undo';
export const PLAY_KEY = 'play';

/** The `data-focus-key` of a progression's `+` tile. */
export const PLUS_KEY = 'plus';

/** The `data-focus-key` of a kept loop's name. */
export const loopKey = (id: string): string => `loop-${id}`;

/** The `data-focus-key` of the empty progression's New idea. */
export const START_IDEA_KEY = 'start-idea';

/** The `data-focus-key` of the empty progression's Try a preset. */
export const TRY_PRESET_KEY = 'try-preset';

/** The `data-focus-key` of the tile of the chord at an index. */
export const tileKey = (index: number): string => `tile-${String(index)}`;

/** The `data-focus-key` of a part's lane. */
export const laneKey = (part: Part): string => `lane-${part}`;

/** The `data-focus-key` of a lane's sound button. */
export const soundKey = (part: Part): string => `sound-${part}`;

const ROLL_PREFIX = 'roll-';

/** The `data-focus-key` of a lane's ⤢, which opens the part's large notes. */
export const rollKey = (part: Part): string => `${ROLL_PREFIX}${part}`;

/** Whether an element is on the page, takes room and is not covered, so that focus can go to it. */
const hasBox = (element: HTMLElement | null): element is HTMLElement =>
  element !== null && element.getClientRects().length > 0 && element.closest('[inert]') === null;

/** The element carrying this `data-focus-key`, if it is on the page. */
export const keyed = (key: string): HTMLElement | null =>
  // Escaped: a loop's identity comes from a file, and may hold anything.
  document.querySelector<HTMLElement>(`[data-focus-key="${CSS.escape(key)}"]`);

/** Focuses without scrolling; what a closing sheet still hides, once it shows again. */
function focusInPlace(element: HTMLElement): void {
  element.focus({ preventScroll: true });

  if (document.activeElement !== element) {
    void tick().then(() => {
      element.focus({ preventScroll: true });
    });
  }
}

function sameDetail(a: Detail, b: Detail): boolean {
  if (a.kind === 'part') return b.kind === 'part' && a.part === b.part && a.side === b.side;

  return a.kind === b.kind;
}

/** What is open, what opened it, and the choices kept for this visit only. Nothing is saved. */
export class Reveal {
  detail: Detail | null = $state.raw(null);
  chordTab: ChordTab = $state('next');
  tileTapped = $state(false);
  laneTapped = $state(false);
  moreOpen: Record<Part, boolean> = $state({
    chords: false,
    arp: false,
    bass: false,
    drums: false,
  });
  presetStyle: PresetStyle = $state('pop');
  /** Whether a preset also applies its style. */
  presetStyled = $state(true);
  loaded: Loaded | null = $state.raw(null);
  /** The bar of the chord card that a part's detail took the place of, while that is open. */
  keptBar: number | null = $state(null);
  /** The part whose large notes cover the page; null when closed. */
  roll: Part | null = $state(null);
  /**
   * The `data-focus-key` that takes the focus instead of the heading of the detail now opening.
   * Not state: clearing it must not move the focus again.
   */
  landing: string | null = null;
  private opener: HTMLElement | null = null;
  private rollOpener: HTMLElement | null = null;

  open(detail: Detail, opener: HTMLElement | null): void {
    this.detail = detail;
    this.opener = opener;

    if (detail.kind !== 'part') this.keptBar = null;
  }

  toggle(detail: Detail, opener: HTMLElement | null): void {
    if (this.isOpen(detail)) this.close();
    else this.open(detail, opener);
  }

  isOpen(detail: Detail): boolean {
    return this.detail !== null && sameDetail(this.detail, detail);
  }

  /** Which of a part's details is open. */
  sideOf(part: Part): PartSide | null {
    return this.detail?.kind === 'part' && this.detail.part === part ? this.detail.side : null;
  }

  /** Closes what is open and gives focus back to its opener, if that is still on the page. */
  close(opener: HTMLElement | null = this.opener): void {
    if (this.detail === null) return;

    this.detail = null;
    this.keptBar = null;

    this.refocus(opener);
  }

  /** Shows a part's large notes over whatever is open, which stays. */
  openRoll(part: Part, opener: HTMLElement): void {
    this.roll = part;
    this.rollOpener = opener;
  }

  switchRoll(part: Part): void {
    this.roll = part;
  }

  /**
   * Closes the large notes and, once the page behind is back in reach, focuses the ⤢ of the part
   * last shown, else the one that opened them, else any.
   */
  closeRoll(): void {
    const part = this.roll;

    if (part === null) return;

    this.roll = null;

    void tick().then(() => {
      const found = [
        keyed(rollKey(part)),
        this.rollOpener,
        ...document.querySelectorAll<HTMLElement>(`[data-focus-key^="${ROLL_PREFIX}"]`),
      ].find(hasBox);

      if (found === undefined) this.focusProgression();
      else found.focus({ preventScroll: true });
    });
  }

  /**
   * Focuses this element; if it has been built anew, the one now carrying its `data-focus-key`;
   * failing that, the progression heading. So focus never falls to the body.
   */
  refocus(element: HTMLElement | null): void {
    const key = element?.dataset['focusKey'];
    let found = element?.isConnected === true ? element : null;

    if (found === null && key !== undefined) found = keyed(key);

    if (found === null) this.focusProgression();
    else focusInPlace(found);
  }

  /** Focuses the element with this `data-focus-key`, else the progression heading. */
  focusKey(key: string): void {
    this.refocus(keyed(key));
  }

  /** Where focus goes when the element that had it is gone, so it never falls to the body. */
  focusProgression(): void {
    document.getElementById('progression-title')?.focus({ preventScroll: true });
  }
}
