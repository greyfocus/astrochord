/**
 * Whether a new bar turns the page of the row, or of the large notes, whose bars stand for its
 * tiles. It follows the loop unless a chord card is open or the user has scrolled the chord that
 * just played out of view; while held, a turn waits for the release.
 */
import type { InView } from './row-view.js';

/** What following reads of the row, and the one thing it does to it. */
export interface FollowedRow {
  /** How much of the tile at this index is in view. */
  view(index: number): InView;
  turnTo(index: number): void;
  bars(): number;
  cardOpen(): boolean;
}

/** A turn that fell due while the row was held, from the bar that had played before it. */
interface DueTurn {
  readonly from: number | null;
}

export class RowFollow {
  private bar: number | null = null;
  private due: DueTurn | null = null;
  private held = false;

  constructor(private readonly row: FollowedRow) {}

  /** The bar now sounding, or null when nothing plays. */
  barChanged(bar: number | null): void {
    const from = this.bar;

    this.bar = bar;

    if (bar === null) this.due = null;
    else if (!this.wanted(from, bar)) return;
    else if (this.held) this.due ??= { from };
    else this.row.turnTo(bar);
  }

  hold(): void {
    this.held = true;
  }

  release(): void {
    const { due, bar } = this;

    this.held = false;
    this.due = null;

    if (due !== null && bar !== null && this.wanted(due.from, bar)) this.row.turnTo(bar);
  }

  /** `from` is null on Play; its chord may be gone, and then the last one stands in for it. */
  private wanted(from: number | null, bar: number): boolean {
    if (this.row.cardOpen()) return false;

    if (from !== null && this.row.view(Math.min(from, this.row.bars() - 1)) === 'none') {
      return false;
    }

    return this.row.view(bar) !== 'whole';
  }
}
