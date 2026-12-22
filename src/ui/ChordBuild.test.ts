import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import { palette } from '$core/harmony';
import { closeVoicing } from '$core/voicing';
import { midi, noteName } from '$core/theory';
import ChordBuild from './ChordBuild.svelte';

const key = { tonic: noteName('C'), scale: 'major' } as const;
const range = { low: midi(36), high: midi(96) };

function chordOf(symbol: string, kind: 'triad' | 'seventh') {
  const found = palette(key, kind).diatonic.find((c) => c.symbol === symbol);

  if (found === undefined) throw new Error('no chord');

  return found;
}

test('lists the quality and a line for each note of G7', async () => {
  const chord = chordOf('G7', 'seventh');
  const screen = await render(ChordBuild, { chord, voicing: closeVoicing(chord, range) });

  await expect
    .element(screen.getByText('Dominant seventh chord: a major chord with a minor seventh on top.'))
    .toBeVisible();
  await expect
    .element(screen.getByText('G: the root, the note the chord is named after.'))
    .toBeVisible();
  await expect
    .element(
      screen.getByText('B: major third, 4 half steps. Gives a major chord its bright sound.'),
    )
    .toBeVisible();
  await expect
    .element(screen.getByText('D: perfect fifth, 7 half steps. Solid and open.'))
    .toBeVisible();
  await expect
    .element(screen.getByText('F: minor seventh, 10 half steps. Adds a bluesy pull.'))
    .toBeVisible();
  expect(screen.container.querySelectorAll('li')).toHaveLength(4);
});

test('outlines the notes on a keyboard named by them', async () => {
  const chord = chordOf('G7', 'seventh');
  const screen = await render(ChordBuild, { chord, voicing: closeVoicing(chord, range) });
  const outlined = [...screen.container.querySelectorAll('[data-outline]')].map((key) =>
    key.getAttribute('data-pitch'),
  );

  await expect.element(screen.getByRole('group', { name: 'Notes: G3, B3, D4, F4' })).toBeVisible();
  expect(outlined).toEqual(['67', '71', '74', '77']);
});

test('describes a triad, a diminished chord and the other qualities', async () => {
  const chord = chordOf('Bdim', 'triad');
  const screen = await render(ChordBuild, { chord, voicing: closeVoicing(chord, range) });

  await expect
    .element(screen.getByText('Diminished chord: a root, a minor third and a diminished fifth.'))
    .toBeVisible();
  await expect
    .element(screen.getByText('F: diminished fifth, 6 half steps. Tense and unstable.'))
    .toBeVisible();
});
