/**
 * Tells when the user holds the row, or the large notes, with a finger on it or a mouse drag from
 * it, and when they have let go and it has come to rest.
 */

/** How long the row must be still after letting go: a flick is over, and a tap's click in. */
export const SETTLE_MS = 300;

export interface Holdable {
  hold(): void;
  release(): void;
}

class RowHold {
  private touching = false;
  private dragging = false;
  private settling: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly scroller: HTMLElement,
    private readonly row: Holdable,
  ) {}

  /** A finger elsewhere on the screen does not count. */
  touched({ touches }: TouchEvent): void {
    this.touching = [...touches].some(({ target }) => this.scroller.contains(target as Node));

    if (this.touching) this.hold();
    else this.letGo();
  }

  pressed({ pointerType }: PointerEvent): void {
    if (pointerType !== 'mouse') return;

    this.dragging = true;
    this.hold();
  }

  /** The mouse button is up, wherever the pointer is. */
  dropped(): void {
    if (!this.dragging) return;

    this.dragging = false;
    this.letGo();
  }

  /** A scroll while the row settles: it is not still yet. */
  scrolled(): void {
    if (this.settling !== undefined) this.settle();
  }

  stop(): void {
    clearTimeout(this.settling);
    this.settling = undefined;
  }

  private hold(): void {
    this.stop();
    this.row.hold();
  }

  private letGo(): void {
    if (!this.touching && !this.dragging) this.settle();
  }

  private settle(): void {
    this.stop();
    this.settling = setTimeout(() => {
      this.settling = undefined;
      this.row.release();
    }, SETTLE_MS);
  }
}

/** A finger coming down on the row, and lifting or being taken over by the browser. */
function listenToTouches(
  scroller: HTMLElement,
  held: RowHold,
  options: AddEventListenerOptions,
): void {
  const touched = (event: Event): void => {
    held.touched(event as TouchEvent);
  };

  scroller.addEventListener(
    'touchstart',
    (event) => {
      // Where the lift is told: from a tile or note removed mid-touch it no longer bubbles here.
      event.target?.addEventListener('touchend', touched, options);
      event.target?.addEventListener('touchcancel', touched, options);
      touched(event);
    },
    options,
  );
}

/** Listens for as long as the returned function has not been called. */
export function holdRow(scroller: HTMLElement, row: Holdable): () => void {
  const held = new RowHold(scroller, row);
  const listening = new AbortController();
  const options = { signal: listening.signal, passive: true };

  const dropped = (): void => {
    held.dropped();
  };

  listenToTouches(scroller, held, options);
  scroller.addEventListener(
    'pointerdown',
    (event) => {
      held.pressed(event);
    },
    options,
  );
  scroller.addEventListener(
    'scroll',
    () => {
      held.scrolled();
    },
    options,
  );
  window.addEventListener('pointerup', dropped, options);
  // Browsers may not report a release on a scroll bar; a move with no button down does.
  window.addEventListener(
    'pointermove',
    ({ buttons }) => {
      if (buttons === 0) dropped();
    },
    options,
  );

  return () => {
    listening.abort();
    held.stop();
  };
}
