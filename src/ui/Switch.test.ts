import { render } from 'vitest-browser-svelte';
import { expect, test, vi } from 'vitest';
import Switch from './Switch.svelte';
import Theme from './Theme.svelte';

async function mount(on: boolean) {
  await render(Theme);

  const ontoggle = vi.fn();
  const screen = await render(Switch, { label: 'Arpeggiator', on, ontoggle });
  const control = screen.getByRole('switch', { name: 'Arpeggiator' });
  const part = (name: string) =>
    (control.element().querySelector(name) as Element).getBoundingClientRect();

  return { screen, control, part, ontoggle };
}

test.each([
  [false, 'false'],
  [true, 'true'],
])('says whether it is on (%s), and toggles when tapped', async (on, checked) => {
  const { control, ontoggle } = await mount(on);

  await expect.element(control).toHaveAttribute('aria-checked', checked);
  await control.click();
  expect(ontoggle).toHaveBeenCalledOnce();
});

test.each([false, true])('has its label left of a track, as wide as both (on: %s)', async (on) => {
  const { control, part } = await mount(on);
  const box = control.element().getBoundingClientRect();
  const track = part('.track');

  expect(track.width).toBeGreaterThan(track.height);
  expect(box.right - track.right).toBeLessThan(track.width);
  expect(track.left - box.left).toBeGreaterThan(track.width);
  expect(box.width).toBeLessThan(window.innerWidth / 2 + track.width);
  expect(box.height).toBeGreaterThanOrEqual(44);
});

test('the thumb is left while off and right while on, in another colour', async () => {
  const off = await mount(false);
  const offGap = off.part('.thumb').left - off.part('.track').left;
  const offFill = getComputedStyle(off.control.element().querySelector('.track') as Element);

  const before = offFill.backgroundColor;

  await off.screen.unmount();

  const on = await mount(true);
  const track = on.control.element().querySelector('.track') as Element;

  expect(on.part('.thumb').left - on.part('.track').left).toBeGreaterThan(offGap);
  expect(getComputedStyle(track).backgroundColor).not.toBe(before);
});
