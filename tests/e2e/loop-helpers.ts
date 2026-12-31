import type { Page } from '@playwright/test';
import { isWide, lane, progressionChips } from './helpers.ts';

/** The key, scale, tempo and time signature as the page shows them. */
export async function keyShown(page: Page): Promise<string> {
  if (!(await isWide(page)))
    return (await page.getByRole('button', { name: /▾$/ }).innerText()).trim();

  const chosen = (name: string) => page.getByRole('combobox', { name, exact: true }).inputValue();
  const meter = page
    .getByRole('group', { name: 'Time signature' })
    .getByRole('button', { pressed: true });

  return [
    await chosen('Key'),
    await chosen('Scale'),
    await page.getByText(/^\d+ BPM$/).innerText(),
    await meter.innerText(),
  ].join(' · ');
}

/** Every note the lanes draw. The drums' are drawn together, as a path for each strength. */
export async function lanesShown(page: Page): Promise<string[]> {
  const notes: string[] = [];

  for (const part of ['chords', 'arp', 'bass'] as const) {
    const drawn = await lane(page, part)
      .locator('rect')
      .evaluateAll((rects) =>
        rects.map((rect) =>
          ['data-pitch', 'x', 'data-length'].map((name) => rect.getAttribute(name)).join(' '),
        ),
      );

    notes.push(`${part}: ${drawn.join(', ')}`);
  }

  const drums = await lane(page, 'drums')
    .locator('path[data-part]')
    .evaluateAll((paths) =>
      paths.map((path) => ['data-strength', 'd'].map((name) => path.getAttribute(name)).join(' ')),
    );

  notes.push(`drums: ${drums.join(', ')}`);

  return notes;
}

/** What the page shows of the loop. */
export async function loopShown(page: Page) {
  return {
    key: await keyShown(page),
    chords: await progressionChips(page).allInnerTexts(),
    lanes: await lanesShown(page),
  };
}
