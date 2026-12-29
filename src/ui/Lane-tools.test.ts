/** The two buttons at a lane's end. */
import { expect, test } from 'vitest';
import './Theme.svelte';
import { lane } from './app-fixtures';
import { hit, mount, props } from './lane-fixtures';

const tool = (container: Element, key: string) =>
  container.querySelector(`[data-focus-key="${key}"]`) as HTMLElement;

test('the sound button is named for what the part plays, and opens its sound', async () => {
  const given = props('arp');
  const screen = await mount(given);
  const button = screen.getByRole('button', { name: 'Arp sound: Second test sound, Natural' });

  await expect.element(button).toHaveAttribute('aria-expanded', 'false');
  await button.click();
  expect(given.onopen).toHaveBeenCalledExactlyOnceWith('sound', button.element());
  await screen.rerender({ ...given, side: 'sound', shape: 'long-tail' });
  await expect
    .element(screen.getByRole('button', { name: 'Arp sound: Second test sound, Long tail' }))
    .toHaveAttribute('aria-expanded', 'true');
  await expect.element(lane(screen, 'arp')).toHaveAttribute('aria-expanded', 'false');
});

const CASES = (['chords', 'arp', 'bass'] as const).flatMap((part) => [
  { part, on: true },
  { part, on: false },
]);

/** How far the sound button's right edge is from its lane's: the room of ⤢, there or not. */
const FROM_RIGHT = 48;

test.each(CASES)('$part, on: $on: the buttons stand in the same places', async ({ part, on }) => {
  const screen = await mount({ ...props(part), on });

  screen.container.style.width = '320px';

  const { right } = (screen.container.querySelector('.lane') as Element).getBoundingClientRect();
  const sound = tool(screen.container, `sound-${part}`);
  const box = sound.getBoundingClientRect();

  expect(right - box.right).toBeCloseTo(FROM_RIGHT, 0);
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);

  for (const x of [0.05, 0.5, 0.95])
    for (const y of [0.05, 0.5, 0.95]) expect(hit(box, x, y)?.closest('button')).toBe(sound);

  const larger = screen.container.querySelector(`[data-focus-key="roll-${part}"]`);

  if (on) expect(larger?.getBoundingClientRect().left).toBeCloseTo(box.right, 0);
  else expect(larger).toBeNull();
});
