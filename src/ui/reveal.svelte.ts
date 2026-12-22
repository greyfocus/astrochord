import type { Part } from '$core/arrangement';
import type { PresetStyle } from '$core/presets';

export type ChordTab = 'next' | 'built' | 'why';

/** Something that opens in the sheet or the right pane. The chord card shows the selected chord. */
export type Detail =
  | { readonly kind: 'chord' }
  | { readonly kind: 'progression' }
  | { readonly kind: 'part'; readonly part: Part }
  | { readonly kind: 'key' }
  | { readonly kind: 'presets' }
  | { readonly kind: 'menu' };

function sameDetail(a: Detail, b: Detail): boolean {
  if (a.kind === 'part') return b.kind === 'part' && a.part === b.part;

  return a.kind === b.kind;
}

/** What is open, what opened it, and the choices kept for this visit only. Nothing is saved. */
export class Reveal {
  detail: Detail | null = $state.raw(null);
  chordTab: ChordTab = $state('next');
  tileTapped = $state(false);
  laneTapped = $state(false);
  moreOpen: Record<Part, boolean> = $state({ chords: false, arp: false });
  presetStyle: PresetStyle = $state('pop');
  private opener: HTMLElement | null = null;

  open(detail: Detail, opener: HTMLElement | null): void {
    this.detail = detail;
    this.opener = opener;
  }

  toggle(detail: Detail, opener: HTMLElement | null): void {
    if (this.isOpen(detail)) this.close();
    else this.open(detail, opener);
  }

  isOpen(detail: Detail): boolean {
    return this.detail !== null && sameDetail(this.detail, detail);
  }

  /** Closes what is open and gives focus back to its opener, if that is still on the page. */
  close(): void {
    if (this.detail === null) return;

    this.detail = null;

    this.refocus(this.opener);
  }

  /**
   * Focuses this element; if it has been built anew, the one now carrying its `data-focus-key`;
   * failing that, the progression heading. So focus never falls to the body.
   */
  refocus(element: HTMLElement | null): void {
    const key = element?.dataset['focusKey'];
    let found = element?.isConnected === true ? element : null;

    if (found === null && key !== undefined) {
      found = document.querySelector<HTMLElement>(`[data-focus-key="${key}"]`);
    }

    if (found === null) this.focusProgression();
    else found.focus();
  }

  /** Where focus goes when the element that had it is gone, so it never falls to the body. */
  focusProgression(): void {
    document.getElementById('progression-title')?.focus();
  }
}
