/** The page to print on paper: the tallest roll the ranges allow, on A4 and Letter, never split. */
import { expect, test, type Page } from '@playwright/test';
import { openSaved, tap, watchPage } from './helpers.ts';

watchPage();

const BARS = 16;
/** 24 points for the label and titles, then 50 rows of 8. */
const TALLEST_VIEW = 424;
const MARGIN_MM = 10;
const PX_PER_MM = 96 / 25.4;
/** Slack for boxes measured in fractions of a pixel. */
const ROUNDING = 0.5;

const PAPERS = [
  { format: 'A4', width: 210, height: 297 },
  { format: 'Letter', width: 215.9, height: 279.4 },
] as const;

/** A 50-row arpeggio at 1/32 over 16 bars of D flat major, with the chords and the bass. */
const LOOP = {
  version: 1,
  tonic: 1,
  progression: Array.from({ length: BARS }, (_, bar) => ({
    degree: bar % 2 === 0 ? 3 : 1,
    borrowed: false,
    seventh: false,
  })),
  parts: {
    arp: {
      on: true,
      mode: 'pedal',
      bars: 2,
      lift: true,
      octaves: 3,
      rate: '1/32',
      sound: 'electric-piano',
    },
    bass: { on: true },
  },
};

async function openPrintPage(page: Page): Promise<void> {
  await openSaved(page, LOOP);
  await tap(page, 'Menu');
  await tap(page, 'Export');

  const link = page.getByRole('link', { name: 'Open the page' });

  await page.goto(new URL((await link.getAttribute('href')) ?? '', page.url()).href);
  await expect(page.locator('footer')).toBeVisible();
}

/** The heading, each roll and the footer as laid out in one long column. */
function blocks(page: Page): Promise<{ top: number; bottom: number }[]> {
  return page.locator('main > header, main > .box, main > footer').evaluateAll((elements) =>
    elements.map((element) => {
      const { top, bottom } = element.getBoundingClientRect();

      return { top, bottom };
    }),
  );
}

/** The pages that filling them with whole blocks, in order, comes to. */
function pagesFor(column: readonly { top: number; bottom: number }[], room: number): number {
  let pages = 1;
  let filled = 0;
  let last = column[0]?.top ?? 0;

  for (const { top, bottom } of column) {
    const height = bottom - top;
    const next = filled + (top - last) + height;

    last = bottom;

    if (next <= room + ROUNDING) {
      filled = next;
    } else {
      // A margin at the top of a page is dropped.
      pages += 1;
      filled = height;
    }
  }

  return pages;
}

test('no roll is split on A4 or Letter, upright or sideways', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop-chromium', 'Only Chromium makes a PDF; once is all');

  await openPrintPage(page);

  const drawn = await page.locator('svg[data-part]').evaluateAll((drawings) =>
    drawings.map((drawing) => ({
      part: drawing.getAttribute('data-part'),
      titles: drawing.querySelectorAll('.title').length,
    })),
  );

  expect([...new Set(drawn.map(({ part }) => part))]).toEqual(['chords', 'arp', 'bass']);

  for (const part of ['chords', 'arp', 'bass']) {
    const titles = drawn.filter((each) => each.part === part).map((each) => each.titles);

    expect(
      titles.reduce((sum, count) => sum + count, 0),
      part,
    ).toBe(BARS);
  }

  await expect(page.locator(`svg[viewBox$=" ${String(TALLEST_VIEW)}"]`).first()).toBeVisible();
  await page.emulateMedia({ media: 'print' });

  for (const paper of PAPERS) {
    for (const landscape of [false, true]) {
      await test.step(`${paper.format} ${landscape ? 'sideways' : 'upright'}`, async () => {
        const [across, down] = landscape
          ? [paper.height, paper.width]
          : [paper.width, paper.height];
        const width = Math.floor((across - 2 * MARGIN_MM) * PX_PER_MM);
        const room = (down - 2 * MARGIN_MM) * PX_PER_MM;

        await page.setViewportSize({ width, height: Math.floor(room) });

        const column = await blocks(page);

        for (const { top, bottom } of column) expect(bottom - top).toBeLessThanOrEqual(room);

        const pdf = await page.pdf({ format: paper.format, landscape });
        const printed = pdf.toString('latin1').match(/\/Type\s*\/Page(?!s)/g)?.length;

        expect(printed).toBe(pagesFor(column, room));
      });
    }
  }
});
