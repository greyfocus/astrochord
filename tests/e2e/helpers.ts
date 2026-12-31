import { expect, test, type Locator, type Page } from '@playwright/test';

/** Collects console errors and page errors; call it before `page.goto`. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];

  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));

  return errors;
}

/**
 * How many pixels the page, the body of an open sheet or panel, or an open dialog is wider than it shows; 0
 * or less means no overflow. They are fixed, which the page's width does not
 * see.
 */
export function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => {
    const boxes = [
      document.documentElement,
      ...document.querySelectorAll('.sheet > .body, .part-panel > .body, dialog[open]'),
    ];

    return Math.max(...boxes.map((box) => box.scrollWidth - box.clientWidth));
  });
}

/** Counts the `AudioContext`s the page creates and keeps the latest as `window.__context`. */
export async function countAudioContexts(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __contexts: number;
      __context: AudioContext;
      AudioContext: typeof AudioContext;
    };
    const Original = w.AudioContext;

    w.__contexts = 0;
    w.AudioContext = class extends Original {
      constructor(options?: AudioContextOptions) {
        super(options);
        w.__contexts += 1;
        w.__context = this;
      }
    };
  });
}

export function contextCount(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __contexts: number }).__contexts);
}

/** The most chords a progression holds; the state module's cap, pinned by a unit test. */
export const MAX_CHORDS = 16;

/** The button with exactly this accessible name. */
export function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

/** Presses the button with exactly this accessible name. */
export async function tap(page: Page, name: string): Promise<void> {
  await button(page, name).click();
}

/** The on/off switch with this name. */
export function onOff(page: Page, name: string) {
  return page.getByRole('switch', { name, exact: true });
}

/** The tiles of the progression, apart from the lists of the views below it. */
export function progressionChips(page: Page) {
  return page.getByLabel('Your progression').getByRole('listitem');
}

/** The key the app saves its state under. */
export const STORAGE_KEY = 'astrochord';

/** Opens the page with this state saved; a reload then keeps what the app has saved since. */
export async function openSaved(page: Page, saved: object): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      if (window.localStorage.getItem(key) === null) window.localStorage.setItem(key, value);
    },
    [STORAGE_KEY, JSON.stringify(saved)] as const,
  );
  await page.goto('/');
}

/** Puts an analyser before the audio output, for `peak`; call it before `page.goto`. */
export async function listen(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __analyser?: AnalyserNode };
    const connect = Reflect.get(AudioNode.prototype, 'connect') as (
      this: AudioNode,
      ...args: unknown[]
    ) => unknown;

    function heard(this: AudioNode, ...args: unknown[]): unknown {
      const [to] = args;

      if (to !== this.context.destination) return connect.apply(this, args);

      if (w.__analyser === undefined) {
        w.__analyser = this.context.createAnalyser();
        // The most it can hold.
        w.__analyser.fftSize = 32768;
        connect.call(w.__analyser, to);
      }

      return connect.call(this, w.__analyser);
    }

    Reflect.set(AudioNode.prototype, 'connect', heard);
  });
}

/**
 * The loudest sample of about the last 0.7 s of what reached the output. Not a number until
 * something is connected to it, so that no expectation of silence holds before then.
 */
export function peak(page: Page): Promise<number> {
  return page.evaluate(() => {
    const analyser = (window as unknown as { __analyser?: AnalyserNode }).__analyser;

    if (analyser === undefined) return Number.NaN;

    const samples = new Float32Array(analyser.fftSize);

    analyser.getFloatTimeDomainData(samples);

    return samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
  });
}

/** A narrow phone viewport. */
export const NARROW = { width: 320, height: 640 };

const TOUCH_TARGET = 44;

/** Counts `AudioContext`s before each test and expects no console or page errors after it. */
export function watchPage(): void {
  let errors: string[] = [];

  test.beforeEach(async ({ page }) => {
    errors = collectErrors(page);
    await countAudioContexts(page);
  });

  test.afterEach(() => {
    expect(errors).toEqual([]);
  });
}

/** Expects the "Sound on." status and exactly one `AudioContext`. */
export async function expectSoundOnOnce(page: Page): Promise<void> {
  await expect(page.getByText('Sound on.')).toBeVisible();
  expect(await contextCount(page)).toBe(1);
}

/** Expects every control on the page, or in `within`, to be at least 44 px high (buttons also wide). */
export async function expectTouchTargets(within: Page | Locator): Promise<void> {
  const boxes = await within
    .locator('button, select, input[type="range"], input[type="text"], summary')
    // What a sheet hides behind it cannot be touched.
    .filter({ visible: true })
    .evaluateAll((elements) =>
      elements.map((el) => {
        const { width, height } = el.getBoundingClientRect();

        return {
          tag: el.tagName,
          name: el.getAttribute('aria-label') ?? el.textContent.trim(),
          width,
          height,
        };
      }),
    );

  for (const box of boxes) {
    expect(box.height, `${box.name} height`).toBeGreaterThanOrEqual(TOUCH_TARGET);

    if (box.tag === 'BUTTON')
      expect(box.width, `${box.name} width`).toBeGreaterThanOrEqual(TOUCH_TARGET);
  }
}

/** How long a test waits for the loop to start sounding. */
export const PLAYING_WAIT = 2000;

/** The squares of the grid whose caption has this text. */
export function grid(page: Page, caption: string): Locator {
  return page.locator('figure').filter({ hasText: caption }).locator('.cell');
}

/** The text of every square of the grid whose caption has this text. */
export function gridSquares(page: Page, caption: string): Promise<(string | null)[]> {
  return grid(page, caption).evaluateAll((cells) => cells.map((cell) => cell.textContent));
}

/** Whether the page shows the wide layout. */
export async function isWide(page: Page): Promise<boolean> {
  const main = page.locator('main[data-layout]');

  await expect(main).toBeVisible();

  return (await main.getAttribute('data-layout')) === 'wide';
}

/** Shows the key, scale, tempo and meter controls: compact opens their sheet. */
export async function openKey(page: Page): Promise<void> {
  if (!(await isWide(page))) await page.getByRole('button', { name: /▾$/ }).click();
}

/** Closes the key and tempo sheet of the compact layout, which covers the page. */
export async function closeKey(page: Page): Promise<void> {
  if (!(await isWide(page))) await closeDetail(page);
}

type KeyChoice = 'Key' | 'Scale' | 'Time signature' | 'Swing';

/** Chooses a key, scale, time signature or swing, after `openKey`: a button on compact, a select on wide. */
export async function choose(page: Page, label: KeyChoice, option: string): Promise<void> {
  if (await isWide(page)) {
    await page.getByRole('combobox', { name: label, exact: true }).selectOption({ label: option });
  } else {
    await page
      .getByRole('group', { name: label, exact: true })
      .getByRole('button', { name: option, exact: true })
      .click();
  }
}

/** Expects this key, scale, time signature or swing to be the chosen one, after `openKey`. */
export async function expectChosen(page: Page, label: KeyChoice, option: string): Promise<void> {
  if (await isWide(page)) {
    await expect(page.getByRole('combobox', { name: label, exact: true })).toHaveValue(option);
  } else {
    await expect(
      page
        .getByRole('group', { name: label, exact: true })
        .getByRole('button', { name: option, exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
  }
}

export async function play(page: Page): Promise<void> {
  await tap(page, 'Play');
}

/** Opens the card of the chord whose tile reads this, such as `G · V, chord 3`. */
export async function openChord(page: Page, label: string): Promise<void> {
  await tap(page, label);
  await expect(page.getByRole('tablist')).toBeVisible();
}

/** The tile of the chord at this index of the progression, from 0. */
export function tile(page: Page, index: number): Locator {
  return page.locator(`[data-focus-key="tile-${String(index)}"]`);
}

/** The row's sideways scroller. */
export function row(page: Page): Locator {
  return page.locator('.scroll');
}

/** A part's lane in the stage. */
export function lane(page: Page, part: Part) {
  return page.locator(`[data-focus-key="lane-${part}"]`);
}

type Part = 'chords' | 'arp' | 'bass' | 'drums';

const TITLES = { chords: 'Chord', arp: 'Arp', bass: 'Bass', drums: 'Drum' } as const;

/** A lane's button for its part's sound. */
export function soundButton(page: Page, part: Part): Locator {
  return page.locator(`[data-focus-key="sound-${part}"]`);
}

/** Waits until no part's panel is on its way in or out. */
async function panelRests(page: Page): Promise<void> {
  await expect(page.locator('.part-panel:is(.opening, [inert])')).toHaveCount(0);
}

/** Opens one side of a part from its lane, after closing the panel of another part over it. */
async function openPart(page: Page, opener: Locator, title: string): Promise<void> {
  if (await opener.evaluate((element) => element.closest('[inert]') !== null))
    await closeDetail(page);

  await opener.click();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  await panelRests(page);
}

/** Opens a part's notes by tapping its lane. */
export async function openLane(page: Page, part: Part): Promise<void> {
  await openPart(page, lane(page, part), `${TITLES[part]} notes`);
}

/** Opens a part's sound. */
export async function openSound(page: Page, part: Part): Promise<void> {
  await openPart(page, soundButton(page, part), `${TITLES[part]} sound`);
}

/** Shows the lit keyboard, after closing any sheet: compact keeps it behind a row. */
export async function showKeyboard(page: Page): Promise<void> {
  if (await isWide(page)) return;

  const row = button(page, 'Keyboard');

  if ((await row.getAttribute('aria-expanded')) === 'false') await row.click();
}

/** The lines of Notes to copy: under the keyboard on wide, a row of the open part's notes else. */
export async function noteLines(page: Page): Promise<Locator> {
  if (!(await isWide(page))) {
    const row = button(page, 'Notes to copy');

    if ((await row.getAttribute('aria-expanded')) === 'false') await row.click();
  }

  return page.getByRole('region', { name: 'Notes to copy' }).getByRole('listitem');
}

/** Opens the progression card: in the sheet on compact screens, in the pane on wide ones. */
export async function openExplain(page: Page): Promise<void> {
  await tap(page, 'Explain the progression');
  await expect(page.getByRole('heading', { name: 'Explain my progression' })).toBeFocused();
}

/** Closes what is open. */
export async function closeDetail(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Close (sheet|pane|panel)$/ }).click();
  await expect(page.locator('.part-panel')).toHaveCount(0);
}

/** Clears the progression from its card, then closes the sheet; the wide pane keeps the card. */
export async function clearProgression(page: Page): Promise<void> {
  await openExplain(page);
  await tap(page, 'Clear');

  if (!(await isWide(page))) await closeDetail(page);
}

/** Shows the borrowed chords: compact keeps them behind a row, wide under their heading. */
export async function showBorrowed(page: Page): Promise<void> {
  if (await isWide(page)) return;

  const row = button(page, 'Borrowed');

  if ((await row.getAttribute('aria-expanded')) === 'false') await row.click();
}

/** Rolls new chords with the button above the chord buttons. */
export async function rollChords(page: Page): Promise<void> {
  await page.locator('#chord-buttons').getByRole('button', { name: 'Roll chords' }).click();
}

/** How far the element reaches under the sheet or panel; 0 or less means it is clear of it. */
export async function underSheet(page: Page, element: Locator): Promise<number> {
  const box = await element.boundingBox();
  const sheet = await page.locator('.sheet, .part-panel').boundingBox();

  return (box?.y ?? 0) + (box?.height ?? 0) - (sheet?.y ?? 0);
}
