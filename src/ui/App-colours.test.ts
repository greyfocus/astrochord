import { expect, test } from 'vitest';
import { memoryStore, renderApp, setup, tapChord } from './app-fixtures';

const TONIC = 'rgb(94, 201, 143)';
const DOMINANT = 'rgb(240, 122, 122)';

test('chords and legend swatches take their colour from the function', async () => {
  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });
  const border = (label: string) =>
    getComputedStyle(screen.getByRole('button', { name: label, exact: true }).element())
      .borderLeftColor;

  await tapChord(screen, 'C · I');
  expect(border('C · I')).toBe(TONIC);
  expect(border('G · V')).toBe(DOMINANT);
  expect(border('C · I, chord 1')).toBe(TONIC);

  const swatches = [...screen.container.querySelectorAll('.swatch')];

  expect(getComputedStyle(swatches[0] as Element).backgroundColor).toBe(TONIC);
  expect(getComputedStyle(swatches[2] as Element).backgroundColor).toBe(DOMINANT);
});

test('what is pressed or selected takes the selected token', async () => {
  const screen = await renderApp({ connectAudio: setup().connectAudio, store: memoryStore() });
  const button = (name: string) => screen.getByRole('button', { name, exact: true });
  const style = (name: string) => getComputedStyle(button(name).element());

  await tapChord(screen, 'C · I');
  await tapChord(screen, 'C · I, chord 1');
  document.documentElement.style.setProperty('--selected', 'rgb(255, 0, 255)');

  await expect.poll(() => style('C · I, chord 1').outlineColor).toBe('rgb(255, 0, 255)');
  expect(style('Triads').borderTopColor).toBe('rgb(255, 0, 255)');
  await button('C major · 96 · 4/4 ▾').click();
  await expect.poll(() => style('4/4').borderTopColor).toBe('rgb(255, 0, 255)');
});
