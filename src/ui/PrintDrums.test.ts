// The drums' roll on the page to print: names at the left and three strengths told apart.
import { expect, test } from 'vitest';
import { hashOf, printPage, THREE_PARTS, WITH_DRUMS } from './print-fixtures';

/** The room at the left of every roll, for the names of its rows. */
const NAMES_WIDTH = 31;
/** How much the spaces between the samples may differ, the fonts of machines differing. */
const EVEN_ENOUGH = 3;
/** How far a hit starts into its cell. */
const HIT_INSET = 0.5;

const rolls = (name: string) =>
  [...document.querySelectorAll<SVGSVGElement>('svg[role="img"]')].filter((svg) =>
    svg.getAttribute('aria-label')?.startsWith(name),
  );

const drumRoll = async () => {
  await printPage(hashOf(WITH_DRUMS));

  return rolls('Drum notes')[0] as SVGSVGElement;
};

const all = (within: Element, selector: string) => [
  ...within.querySelectorAll<SVGGraphicsElement>(selector),
];

/** The first of what the roll holds. */
const one = (within: Element, selector: string) => all(within, selector)[0] as SVGGraphicsElement;

/** A colour's lightness as a black-and-white printer has it, from 0 to 255. */
function greyOf(element: Element, paint: 'fill' | 'stroke' = 'fill'): number {
  const [red = 0, green = 0, blue = 0] = drawn(getComputedStyle(element)[paint]);

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** The colour as sRGB bytes, however the browser writes it. */
function drawn(colour: string): number[] {
  const context = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;

  context.fillStyle = colour;
  context.fillRect(0, 0, 1, 1);

  return [...context.getImageData(0, 0, 1, 1).data];
}

test('is named for the drums and its bars, and listed by drum', async () => {
  const svg = await drumRoll();

  expect(rolls('Drum notes').map((each) => each.getAttribute('aria-label'))).toEqual([
    'Drum notes, bars 1 to 4',
    'Drum notes, bars 5 to 8',
  ]);
  expect(svg.querySelector('.part')?.textContent).toBe('Drums');
  expect(document.querySelector('main')?.textContent).toContain('Kick loud');
});

test('names each drum and its key at the left, and shades no row', async () => {
  const svg = await drumRoll();
  const names = all(svg, '.key').map((key) => all(key, 'tspan').map((line) => line.textContent));

  expect(names).toEqual([
    ['Closed', 'hat F♯1'],
    ['Snare', 'D1'],
    ['Kick', 'C1'],
  ]);
  expect(all(svg, '[data-black]')).toEqual([]);

  for (const line of all(svg, '.key tspan')) {
    const { x, width } = line.getBBox();

    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + width).toBeLessThanOrEqual(NAMES_WIDTH);
  }
});

test('keeps each row’s name clear of the next’s', async () => {
  const boxes = all(await drumRoll(), '.key').map((key) => key.getBBox());

  for (const [index, box] of boxes.slice(1).entries()) {
    expect((boxes[index]?.y ?? 0) + (boxes[index]?.height ?? 0)).toBeLessThanOrEqual(box.y + 0.5);
  }
});

test('puts each hit in its own drum’s row, level with that drum’s name', async () => {
  const svg = await drumRoll();
  // Closed hat, snare and kick, from the top, as they are named.
  const pitches = ['42', '38', '36'];
  const edges = all(svg, 'line.row').map((line) => Number(line.getAttribute('y1')));
  const names = all(svg, '.key').map((key) => key.getBBox());
  const hits = all(svg, '[data-note]');
  const rows = [...edges].sort((a, b) => a - b);

  expect(new Set(hits.map((hit) => hit.dataset['pitch']))).toEqual(new Set(pitches));
  expect(rows).toHaveLength(pitches.length + 1);

  for (const hit of hits) {
    const row = pitches.indexOf(hit.dataset['pitch'] ?? '');
    const { y, height } = hit.getBBox();
    const name = names[row] as DOMRect;

    expect(y).toBeGreaterThan(rows[row] as number);
    expect(y + height).toBeLessThan(rows[row + 1] as number);
    expect(Math.abs(y + height / 2 - (name.y + name.height / 2))).toBeLessThan(1);
  }

  expect(rows.at(-1)).toBeLessThanOrEqual(svg.viewBox.baseVal.height);
});

test('starts each hit just past the line of its step', async () => {
  const svg = await drumRoll();
  const lineAt = (kind: string) => Number(one(svg, `line[data-line="${kind}"]`).getAttribute('x1'));
  const hitAt = (from: number) => one(svg, `[data-note][data-from="${String(from)}"]`);

  // Steps 0 and 4 of 4/4: the first bar line and the first count line.
  expect(hitAt(0).getBBox().x).toBeCloseTo(lineAt('bar') + HIT_INSET, 2);
  expect(hitAt(4).getBBox().x).toBeCloseTo(lineAt('count') + HIT_INSET, 2);
});

test('draws its bars under the other parts’, at one width', async () => {
  const svg = await drumRoll();
  const chords = rolls('Chords notes')[0] as SVGSVGElement;
  const barsOf = (roll: Element) =>
    all(roll, 'line[data-line="bar"]').map((line) => line.getAttribute('x1'));

  expect(barsOf(svg)).toEqual(barsOf(chords));
});

test('draws loud solid, normal grey and soft an outline, told apart without colour', async () => {
  const svg = await drumRoll();
  const hit = (strength: string) => one(svg, `[data-note][data-strength="${strength}"]`);
  const [loud, normal, soft] = [hit('loud'), hit('normal'), hit('soft')];

  expect(greyOf(normal) - greyOf(loud)).toBeGreaterThan(50);
  expect(greyOf(soft) - greyOf(normal)).toBeGreaterThan(50);
  expect(greyOf(soft)).toBeCloseTo(255, 0);
  expect(getComputedStyle(soft).stroke).not.toBe('none');
  // Its outline is what is left to see, so it stands well off the paper.
  expect(greyOf(soft) - greyOf(soft, 'stroke')).toBeGreaterThan(50);
});

test('parts one hit from the next, on the same row, with paper between their strokes', async () => {
  const hats = all(await drumRoll(), '[data-note][data-pitch="42"]').map((hit) => ({
    box: hit.getBBox(),
    stroke: parseFloat(getComputedStyle(hit).strokeWidth),
  }));

  expect(hats.length).toBeGreaterThan(1);

  for (const [index, { box, stroke }] of hats.slice(1).entries()) {
    const before = hats[index]?.box as DOMRect;

    expect(box.x - (before.x + before.width) - stroke).toBeGreaterThanOrEqual(0.5);
  }
});

test('shows a sample of each strength with its word beside the part’s name', async () => {
  const svg = await drumRoll();
  const samples = all(svg, '[data-sample]');
  const words = all(svg, '.strength');
  const hits = samples.map((sample) => getComputedStyle(sample).fill);

  expect(samples.map((sample) => sample.getAttribute('data-sample'))).toEqual([
    'loud',
    'normal',
    'soft',
  ]);
  expect(words.map((word) => word.textContent)).toEqual(['loud', 'normal', 'soft']);
  expect(hits).toEqual(
    ['loud', 'normal', 'soft'].map(
      (strength) => getComputedStyle(one(svg, `[data-note][data-strength="${strength}"]`)).fill,
    ),
  );

  // In a row from the name, each word after its sample and nothing on another.
  const pairs = samples.flatMap((sample, index) => [sample, words[index] as SVGGraphicsElement]);
  const row = [one(svg, '.part'), ...pairs].map((each) => each.getBBox());

  for (const [index, box] of row.slice(1).entries()) {
    expect(box.x).toBeGreaterThan((row[index]?.x ?? 0) + (row[index]?.width ?? 0));
  }

  // About as much space after each word, up to the sample that follows it.
  const spaces = samples.slice(1).map((sample, index) => {
    const word = (words[index] as SVGGraphicsElement).getBBox();

    return sample.getBBox().x - (word.x + word.width);
  });

  expect(Math.max(...spaces) - Math.min(...spaces)).toBeLessThan(EVEN_ENOUGH);
});

test('leaves the other parts’ rolls as they were', async () => {
  await printPage(hashOf(THREE_PARTS));

  expect(all(document.body, '[data-sample], [data-strength]')).toEqual([]);
  expect(all(document.body, '[data-black]').length).toBeGreaterThan(0);
});
