/** The large notes of the browser tests: the loop they start from, and how they are opened. */
import { expect, type Locator, type Page } from '@playwright/test';
import { button, openSaved, progressionChips } from './helpers.ts';

export const PARTS = ['chords', 'arp', 'bass'] as const;
export type Part = (typeof PARTS)[number];

export const NAMES: Readonly<Record<Part, string>> = { chords: 'Chord', arp: 'Arp', bass: 'Bass' };

/** Pitch class of F♯, whose sevenths have long names. */
const F_SHARP = 6;

export interface Loop {
  readonly length?: number;
  readonly sevenths?: boolean;
  /** Whether the arpeggio and the bass play too. */
  readonly all?: boolean;
  readonly speed?: { readonly meter: string; readonly tempo: number };
}

/** Starts the page with this loop saved, the arpeggio over three octaves. */
export async function openLoop(page: Page, loop: Loop = {}): Promise<void> {
  const { length = 4, sevenths = false, all = true, speed } = loop;
  const saved = {
    version: 1,
    ...(sevenths ? { tonic: F_SHARP, scale: 'major', chordKind: 'seventh' } : {}),
    ...speed,
    progression: Array.from({ length }, (_, i) => ({
      degree: (i % 7) + 1,
      borrowed: false,
      seventh: sevenths,
    })),
    parts: { chords: { on: true }, arp: { on: all, octaves: 3 }, bass: { on: all } },
  };

  await openSaved(page, saved);
  await expect(progressionChips(page)).toHaveCount(length);
}

/** A lane's ⤢. */
export function expander(page: Page, part: Part): Locator {
  return button(page, `Larger ${NAMES[part].toLowerCase()} notes`);
}

export function dialog(page: Page): Locator {
  return page.getByRole('dialog');
}

export function inDialog(page: Page, name: string): Locator {
  return dialog(page).getByRole('button', { name, exact: true });
}

export function scroller(page: Page): Locator {
  return page.locator('.roll-scroll');
}

export async function openRoll(page: Page, part: Part): Promise<void> {
  await expander(page, part).click();
  await expect(dialog(page)).toBeVisible();
  // The dialog opens a frame or more before its drawing is made.
  await expect(dialog(page).locator('.roll-scroll')).toBeVisible();
}

export async function closeRoll(page: Page): Promise<void> {
  await inDialog(page, 'Close notes').click();
  await expect(dialog(page)).toHaveCount(0);
}
