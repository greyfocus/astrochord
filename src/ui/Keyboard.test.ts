import { render } from 'vitest-browser-svelte';
import { expect, test } from 'vitest';
import { loopWithArp } from '$playback/fake-engine';
import type { NoteEvent, Part, Sequence } from '$core/arrangement';
import { soundId, velocity } from '$core/sound';
import { midi, noteName, pitchName } from '$core/theory';
import { duration, position, stepCount } from '$core/time';
import { DEFAULT_ARP } from '$core/arpeggio';
import Keyboard from './Keyboard.svelte';

const keys = (container: Element) => [...container.querySelectorAll('[data-pitch]')];
const keyAt = (container: Element, pitch: number) =>
  container.querySelector(`[data-pitch="${String(pitch)}"]`);

const ALL_ON = { chords: true, arp: true, bass: true };

const sequence = loopWithArp({ degrees: [1], arp: { ...DEFAULT_ARP, mode: 'up' } });

const C2 = 48;
const B4 = 83;
const C3 = 60;
const E3 = 64;
const G3 = 67;
const C4 = 72;
const LENGTH = 16;
const THREE_OCTAVES = 36;

function note(letter: string, pitch: number, part: Part): NoteEvent {
  return {
    start: position(0),
    length: duration(LENGTH),
    pitch: midi(pitch),
    name: pitchName(noteName(letter), midi(pitch)),
    velocity: velocity(1),
    articulation: 'sustain',
    sound: soundId('test'),
    part,
  };
}

/** C3 E3 G3 as chords and C4 as arp, with C2 and B4 stretching the span to three octaves. */
const wide: Sequence = {
  events: [
    note('C', C2, 'chords'),
    note('C', C3, 'chords'),
    note('E', E3, 'chords'),
    note('G', G3, 'chords'),
    note('C', C4, 'arp'),
    note('B', B4, 'arp'),
  ],
  length: stepCount(LENGTH),
};

test('spans whole octaves and labels the C keys', async () => {
  const screen = await render(Keyboard, {
    sequence,
    position: null,
    bar: 0,
    outlined: 'chords',
    meter: '4/4',
    partsOn: ALL_ON,
  });
  const all = keys(screen.container);

  expect(all.length % 12).toBe(0);
  expect(all.length).toBeGreaterThanOrEqual(24);
  expect(keyAt(screen.container, 60)?.textContent).toContain('C3');
  expect(keyAt(screen.container, 61)?.textContent.trim()).toBe('');
});

test('lights the notes sounding, in the colour of their part', async () => {
  const screen = await render(Keyboard, {
    sequence,
    position: position(0.5),
    bar: 0,
    outlined: 'chords',
    meter: '4/4',
    partsOn: ALL_ON,
  });
  const lit = keys(screen.container).filter((k) => k.getAttribute('data-lit') !== null);
  const parts = lit.map((k) => k.getAttribute('data-lit'));

  expect(parts.filter((p) => p === 'chords').length).toBeGreaterThanOrEqual(3);
  expect(parts.some((p) => p?.includes('arp'))).toBe(true);
  await expect
    .element(screen.getByRole('group', { name: `Keyboard, ${String(lit.length)} notes sounding` }))
    .toBeVisible();
  expect(keys(screen.container).some((k) => k.getAttribute('data-outline') !== null)).toBe(false);
});

test('when stopped, outlines the chord notes of the shown bar and lights nothing', async () => {
  const screen = await render(Keyboard, {
    sequence,
    position: null,
    bar: 0,
    outlined: 'chords',
    meter: '4/4',
    partsOn: ALL_ON,
  });
  const outlined = keys(screen.container)
    .filter((k) => k.getAttribute('data-outline') !== null)
    .map((k) => Number(k.getAttribute('data-pitch')));

  expect(outlined).toEqual([60, 64, 67]);
  expect(keys(screen.container).some((k) => k.getAttribute('data-lit') !== null)).toBe(false);
});

test('spans C2 to B4 with 36 keys', async () => {
  const screen = await render(Keyboard, {
    sequence: wide,
    position: null,
    bar: 0,
    outlined: 'chords',
    meter: '4/4',
    partsOn: ALL_ON,
  });
  const pitches = keys(screen.container).map((k) => Number(k.getAttribute('data-pitch')));

  expect(pitches).toHaveLength(THREE_OCTAVES);
  expect(pitches[0]).toBe(C2);
  expect(pitches.at(-1)).toBe(B4);
});

test('lights exactly the sounding keys with their parts', async () => {
  const screen = await render(Keyboard, {
    sequence: wide,
    position: position(0.5),
    bar: 0,
    outlined: 'chords',
    meter: '4/4',
    partsOn: ALL_ON,
  });
  const lit = keys(screen.container)
    .filter((k) => k.getAttribute('data-lit') !== null)
    .map((k) => `${String(k.getAttribute('data-pitch'))}:${String(k.getAttribute('data-lit'))}`);

  expect(lit).toEqual(
    [C2, C3, E3, G3, C4, B4].map((p) => `${String(p)}:${p === C4 || p === B4 ? 'arp' : 'chords'}`),
  );
  await expect
    .element(screen.getByRole('group', { name: 'Keyboard, 6 notes sounding' }))
    .toBeVisible();
});

test('says one note sounding in the singular', async () => {
  const one: Sequence = { events: [note('C', C3, 'chords')], length: stepCount(LENGTH) };
  const screen = await render(Keyboard, {
    sequence: one,
    position: position(0.5),
    bar: 0,
    outlined: 'chords',
    meter: '4/4',
    partsOn: ALL_ON,
  });

  await expect
    .element(screen.getByRole('group', { name: 'Keyboard, 1 note sounding' }))
    .toBeVisible();
});

test('lights a key held by both parts in both colours', async () => {
  const both: Sequence = {
    events: [note('C', C3, 'chords'), note('C', C3, 'arp')],
    length: stepCount(LENGTH),
  };
  const screen = await render(Keyboard, {
    sequence: both,
    position: position(0.5),
    bar: 0,
    outlined: 'chords',
    meter: '4/4',
    partsOn: ALL_ON,
  });

  expect(keyAt(screen.container, C3)?.getAttribute('data-lit')).toBe('chords arp');
});

test.each([
  ['arp', [C4, B4]],
  [null, []],
] as const)('when stopped with %s outlined, outlines that part’s notes', async (part, pitches) => {
  const screen = await render(Keyboard, {
    sequence: wide,
    position: null,
    bar: 0,
    outlined: part,
    meter: '4/4',
    partsOn: ALL_ON,
  });
  const outlined = keys(screen.container)
    .filter((k) => k.getAttribute('data-outline') !== null)
    .map((k) => Number(k.getAttribute('data-pitch')));

  expect(outlined).toEqual(pitches);
});

test.each([[['chords', 'bass']], [['arp', 'bass']], [['chords', 'arp', 'bass']]] as const)(
  'lights a key that %s play in each colour',
  async (parts) => {
    const shared: Sequence = {
      events: [...parts].reverse().map((part) => note('C', C3, part)),
      length: stepCount(LENGTH),
    };
    const screen = await render(Keyboard, {
      sequence: shared,
      position: position(0.5),
      bar: 0,
      outlined: 'chords',
      meter: '4/4',
      partsOn: ALL_ON,
    });

    expect(keyAt(screen.container, C3)?.getAttribute('data-lit')).toBe(parts.join(' '));
  },
);

const KICK = 36;

/** A kick on C1, two octaves under the chord. */
const chordsAndKick: Sequence = {
  events: [note('C', C3, 'chords'), note('C', KICK, 'drums')],
  length: stepCount(LENGTH),
};

const PLAYING = {
  position: position(0.5),
  bar: 0,
  outlined: 'chords',
  meter: '4/4',
  partsOn: ALL_ON,
} as const;

test('a kick that sounds lights no key and widens no keyboard', async () => {
  const alone = await render(Keyboard, {
    ...PLAYING,
    sequence: { ...chordsAndKick, events: [note('C', C3, 'chords')] },
  });
  const without = keys(alone.container).map((k) => k.getAttribute('data-pitch'));

  await alone.unmount();

  const screen = await render(Keyboard, { ...PLAYING, sequence: chordsAndKick });

  expect(keys(screen.container).map((k) => k.getAttribute('data-pitch'))).toEqual(without);
  expect(keyAt(screen.container, KICK)?.getAttribute('data-lit') ?? null).toBeNull();
  expect(screen.container.querySelectorAll('[data-lit]')).toHaveLength(1);
});

test('drums playing alone light nothing', async () => {
  const kick = { events: [note('C', KICK, 'drums')], length: stepCount(LENGTH) };
  const screen = await render(Keyboard, { ...PLAYING, sequence: kick, outlined: null });

  expect(screen.container.querySelectorAll('[data-lit]')).toHaveLength(0);
});

test('when stopped, the bass is not outlined beside the chords', async () => {
  const under: Sequence = {
    events: [note('C', C2, 'bass'), note('C', C3, 'chords')],
    length: stepCount(LENGTH),
  };
  const screen = await render(Keyboard, {
    sequence: under,
    position: null,
    bar: 0,
    outlined: 'chords',
    meter: '4/4',
    partsOn: ALL_ON,
  });

  expect(keyAt(screen.container, C2)?.getAttribute('data-outline')).toBeNull();
  expect(keyAt(screen.container, C3)?.getAttribute('data-outline')).toBe('chords');
});

test('when stopped, the outline names the part it is for', async () => {
  const screen = await render(Keyboard, {
    sequence: { events: [note('C', C2, 'bass')], length: stepCount(LENGTH) },
    position: null,
    bar: 0,
    outlined: 'bass',
    meter: '4/4',
    partsOn: ALL_ON,
  });

  expect(keyAt(screen.container, C2)?.getAttribute('data-outline')).toBe('bass');
});
