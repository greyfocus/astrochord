import { expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';

import { midi } from '$core/theory';

import { everyStep } from './roll-fixtures';
import RollNotes from './RollNotes.svelte';

test('draws its notes when scrolled past the start, as Safari’s overscroll does', async () => {
  const props = {
    part: 'arp' as const,
    sequence: everyStep(60, 'C'),
    rows: { low: midi(48), high: midi(72) },
    meter: '4/4' as const,
    stepWidth: 20,
    rowHeight: 10,
    position: null,
    firstBar: () => -1,
  };
  const { container } = await render(RollNotes, { props });

  await expect.poll(() => container.querySelectorAll('[data-note]').length).toBe(16);
});
