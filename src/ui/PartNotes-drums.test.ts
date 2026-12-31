// The drums' panel shows their bar as a grid of drums, not as the other parts' squares.
import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import { position } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import { setSwing } from '$state/session';
import type { Conductor } from './conductor.svelte';
import { partProps } from './part-fixtures';
import PartNotes from './PartNotes.svelte';
import './Theme.svelte';

const DRUMS_ON = { drums: { ...DEFAULT_PARTS.drums, on: true } };

/** A conductor that stands at a step of the loop, or is stopped. */
const at = (step: number | null) =>
  ({
    position: step === null ? null : position(step),
    currentBar: null,
  }) as unknown as Conductor;

test('the drums’ panel shows the grid of their bar, with no hint on squares', async () => {
  const given = { ...partProps('drums', DRUMS_ON), conductor: at(null) };
  const screen = await render(PartNotes, given);
  const figure = screen.getByRole('figure', { name: 'Drums' });

  await expect.element(figure).toBeVisible();
  expect(figure.getByRole('list').getByRole('listitem').elements()).toHaveLength(3);
  expect(screen.container.querySelector('figcaption')).toBeNull();
  expect(screen.container.textContent).not.toMatch(/square/i);
  expect(screen.container.querySelector('[aria-current="step"]')).toBeNull();

  await screen.rerender({ ...given, conductor: at(5) });

  await expect
    .poll(() => screen.container.querySelectorAll('[data-drum] [aria-current="step"]').length)
    .toBe(3);
});

test.each(['arp', 'drums'] as const)(
  'the %s panel gives its grid the loop’s swing',
  async (part) => {
    const given = partProps(part, {
      arp: { ...DEFAULT_PARTS.arp, on: true, rate: '1/16' },
      drums: { ...DEFAULT_PARTS.drums, on: true, beat: 'boom-bap' },
    });

    given.studio.session = setSwing(given.studio.session, 58);

    const screen = await render(PartNotes, { ...given, conductor: at(null) });

    await expect.element(screen.getByText(/^Swing 58%: the even steps play late/)).toBeVisible();
  },
);
