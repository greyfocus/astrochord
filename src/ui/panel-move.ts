/**
 * How a part's panel opens and closes: the whole page scrolls until the part's lane is at the top,
 * while the panel rises under it, and the same way back (ADR 0036).
 */
import { cubicOut } from 'svelte/easing';
import { prefersReducedMotion } from 'svelte/motion';
import type { TransitionConfig } from 'svelte/transition';

const MOVE_MS = 280;
/** With reduced motion the page is moved at once and the panel fades. */
const FADE_MS = 150;

/** Between a lane at the top and the panel under it. */
const UNDER_LANE = 4;

const WHOLE = 100;

/** A lane says in its style how far from the top it is to stand, clear of the safe area. */
const marginOf = (lane: HTMLElement): number =>
  Number.parseFloat(getComputedStyle(lane).scrollMarginTop);

/** How far down the screen the panel begins once this lane is at the top. */
export const panelTop = (lane: HTMLElement): number =>
  marginOf(lane) + lane.offsetHeight + UNDER_LANE;

export class PanelMove {
  /** Where the page was when the panel opened, to go back to however the closing begins. */
  private home = 0;
  /** Whether a panel is open, on compact screens or since. */
  private away = false;
  private target = 0;

  constructor(private readonly lane: () => HTMLElement | null) {}

  /** Finds the lane again: it moves when the page is laid out anew. */
  private aim(): void {
    const lane = this.lane();

    if (lane) this.target = lane.getBoundingClientRect().top + window.scrollY - marginOf(lane);
  }

  /** Puts the lane at the top at once, as after a resize. */
  align(): void {
    this.aim();
    window.scrollTo(0, this.target);
  }

  /** Once the panel is closed: the next one opens from wherever the page then is. */
  forget(): void {
    this.away = false;
  }

  opening(): TransitionConfig {
    if (!this.away) this.home = window.scrollY;

    this.away = true;
    this.aim();

    return this.between(this.target);
  }

  closing(): TransitionConfig {
    return this.between(this.home);
  }

  /** The transition; `end` is where the page ends up, both ways of which are the same path. */
  private between(end: number): TransitionConfig {
    if (prefersReducedMotion.current) {
      window.scrollTo(0, end);

      return { duration: FADE_MS, css: (t) => `opacity: ${String(t)}` };
    }

    return {
      duration: MOVE_MS,
      easing: cubicOut,
      // It leaves from where its header was pulled down to.
      css: (t, u) =>
        `transform: translateY(calc(${String(t)} * var(--pull) + ${String(u * WHOLE)}%))`,
      tick: (t) => {
        window.scrollTo(0, this.home + (this.target - this.home) * t);
      },
    };
  }
}
