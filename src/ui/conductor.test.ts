import { expect, test, vi } from 'vitest';
import { seededRandom } from '$core/random';
import { level } from '$core/sound';
import { noteName, pitchClass } from '$core/theory';
import { bpm } from '$core/time';
import { START_DELAY } from '$playback/player';
import { followMeter } from '$state/progression';
import { DEFAULT_STATE } from '$state/saved';
import {
  BAR,
  TEST_CATALOGUE,
  chordPitches,
  ledPitches,
  playing,
  rigOf,
  settle,
  setup,
} from './app-fixtures';
import { AudioLink } from './audio-link.svelte.js';
import { Conductor } from './conductor.svelte.js';
import { chordOn, stopped } from './conductor-fixtures';
import { Studio } from './studio.svelte.js';

const FOURTH = 4;

/** The palette's chord on the fourth degree: F in C major. */
function fourth(studio: Studio) {
  const found = studio.palette.diatonic.find((c) => c.ref.degree === FOURTH);

  if (found === undefined) throw new Error('no chord');

  return found;
}

test('a tempo change while playing sets the tempo and does not restart', async () => {
  const { s, studio, conductor } = await playing();
  const setTempo = vi.spyOn(s.player, 'setTempo');
  const play = vi.spyOn(s.player, 'play');

  studio.setTempo(bpm(120));
  conductor.tempoChanged();
  expect(setTempo).toHaveBeenCalledWith(120);
  expect(play).not.toHaveBeenCalled();
});

test('a meter change while playing keeps the bar', async () => {
  const { s, studio, conductor } = await playing();

  s.tickThrough(0, START_DELAY + BAR + 0.1);
  conductor.poll();
  expect(conductor.currentBar).toBe(1);
  studio.setMeter('3/4');
  conductor.arrangementChanged(followMeter('4/4', '3/4'));
  s.tickThrough(START_DELAY + BAR + 0.1, START_DELAY + BAR + 0.3);
  conductor.poll();
  expect(conductor.currentBar).toBe(1);
  expect(conductor.playing).toBe(true);
});

test('a key change while playing sounds the new key from the next step', async () => {
  const { s, studio, conductor } = await playing();

  s.tickThrough(0, 0.2);
  studio.setTonic(pitchClass(noteName('D')));
  conductor.arrangementChanged();
  s.tickThrough(0.2, 0.6);

  const after = chordPitches(studio.chords[0]);

  expect(s.player.isPlaying()).toBe(true);
  expect(s.sounding(0.5)).toEqual(after);
});

test('a tap within the step of a tempo change previews at the new tempo', async () => {
  const { s, studio, conductor } = await playing();
  const preview = vi.spyOn(s.player, 'preview');
  const chord = studio.chords[1];

  if (chord === undefined) throw new Error('no chord');

  s.tickThrough(0, 0.1);
  studio.setTempo(bpm(120));
  conductor.tempoChanged();
  conductor.tap(chord);
  await vi.waitFor(() => {
    expect(preview).toHaveBeenCalledWith(expect.anything(), 120, 'natural');
  });
  expect(conductor.playing).toBe(true);
  s.tickThrough(0.1, 0.5);
  expect(s.sounding(0.45)).toEqual(expect.arrayContaining(ledPitches(studio.chords, 2)));
});

test('stopping within the step of a tempo change leaves nothing sounding', async () => {
  const { s, studio, conductor } = await playing();

  s.tickThrough(0, 0.1);
  studio.setTempo(bpm(120));
  conductor.tempoChanged();
  conductor.toggle();
  expect(s.player.isPlaying()).toBe(false);
  expect(conductor.playing).toBe(false);
  expect(conductor.currentBar).toBeNull();
  expect(s.sounding(0.5)).toEqual([]);
});

test('emptying the progression while playing stops', async () => {
  const { s, studio, conductor } = await playing();

  studio.clear();
  conductor.arrangementChanged();
  expect(s.player.isPlaying()).toBe(false);
  expect(conductor.playing).toBe(false);
});

test('a Play whose sound fails to load leaves the player stopped', async () => {
  const s = setup();
  const studio = new Studio(
    { ...DEFAULT_STATE, progression: [{ degree: 1, borrowed: false, seventh: false }] },
    vi.fn(),
    TEST_CATALOGUE,
    seededRandom(1),
  );
  const conductor = new Conductor(new AudioLink(s.connectAudio), studio);
  const play = vi.spyOn(s.player, 'play');

  const load = vi.spyOn(s.engine, 'load').mockRejectedValue(new Error('offline'));

  conductor.toggle();
  await settle();
  expect(load).toHaveBeenCalled();
  expect(play).not.toHaveBeenCalled();
  expect(conductor.playing).toBe(false);
});

test('a tap previews the chord as the loop voices it: after C, F is [60, 65, 69]', async () => {
  const { s, studio, conductor } = await playing();
  const preview = vi.spyOn(s.player, 'preview');
  const f = fourth(studio);

  s.tickThrough(0, 0.1);
  studio.remove(1);
  conductor.arrangementChanged();
  conductor.tap(f);
  await vi.waitFor(() => {
    expect(preview).toHaveBeenCalledOnce();
  });

  const [events] = preview.mock.calls[0] ?? [];

  expect(events?.events.map((e) => e.pitch).sort((a, b) => a - b)).toEqual([60, 65, 69]);
});

test('the preview is the tapped chord even if the progression changes while the sound loads', async () => {
  const s = setup();
  const studio = new Studio(
    { ...DEFAULT_STATE, progression: [{ degree: 1, borrowed: false, seventh: false }] },
    vi.fn(),
    TEST_CATALOGUE,
    seededRandom(1),
  );
  const conductor = new Conductor(new AudioLink(s.connectAudio), studio);
  const preview = vi.spyOn(s.player, 'preview');
  let release: () => void = () => undefined;

  const load = vi
    .spyOn(s.engine, 'load')
    .mockImplementation(() => new Promise<void>((resolve) => (release = resolve)));

  conductor.tap(fourth(studio));
  await vi.waitFor(() => {
    expect(load).toHaveBeenCalled();
  });
  studio.clear();
  conductor.arrangementChanged();
  release();
  await vi.waitFor(() => {
    expect(preview).toHaveBeenCalledOnce();
  });
  expect(preview.mock.calls[0]?.[0].events.map((e) => e.pitch).sort((a, b) => a - b)).toEqual([
    60, 65, 69,
  ]);
});

test.each(['tap', 'toggle'] as const)(
  'after audio failed to start, the next %s connects again and is heard',
  async (first) => {
    const { s, studio, link, conductor } = stopped();

    const act = () => {
      if (first === 'tap') conductor.tap(chordOn(studio, 1));
      else conductor.toggle();
    };

    const preview = vi.spyOn(s.player, 'preview');
    const play = vi.spyOn(s.player, 'play');

    s.connectAudio.mockRejectedValueOnce(new Error('no audio'));
    act();
    await settle();
    expect(link.status).toBe('failed');
    act();
    await vi.waitFor(() => {
      expect(first === 'tap' ? preview : play).toHaveBeenCalledOnce();
    });
    expect(link.status).toBe('on');
  },
);

test('Play sets every level before the first note', async () => {
  const { s, actions } = stopped();
  const play = vi.spyOn(s.player, 'play').mockImplementation(() => {
    atPlay = [s.engine.gainOf('chords'), s.engine.gainOf('arp')];

    return 'started';
  });
  let atPlay: number[] = [];

  actions.changeLevel('chords', level(50));
  actions.changeLevel('arp', level(0));
  actions.toggle();
  await vi.waitFor(() => {
    expect(play).toHaveBeenCalled();
  });
  expect(atPlay).toEqual([0.25, 0]);
});

test('a rig connected after one was dropped gets the levels', async () => {
  const { studio } = stopped();
  const first = setup();
  const second = setup();
  const firstRig = rigOf(first);
  const rigs = [firstRig, rigOf(second)];
  const connect = vi.fn(() => Promise.resolve(rigs[connect.mock.calls.length - 1] ?? firstRig));
  const link = new AudioLink(connect);
  const conductor = new Conductor(link, studio);

  studio.setLevel('arp', level(50));
  conductor.toggle();
  await vi.waitFor(() => {
    expect(first.player.isPlaying()).toBe(true);
  });
  firstRig.wake = () => Promise.resolve(false);
  void link.get();
  await settle();
  expect(link.rig).toBeNull();
  conductor.toggle();
  await vi.waitFor(() => {
    expect(second.player.isPlaying()).toBe(true);
  });
  expect(second.engine.gainOf('arp')).toBe(0.25);
});

test('a level changed while playing reaches the engine at once, without a new sequence', async () => {
  const { s, studio, conductor } = await playing();
  const setSequence = vi.spyOn(s.player, 'setSequence');

  studio.setLevel('chords', level(50));
  conductor.levelChanged('chords');
  expect(s.engine.gainOf('chords')).toBe(0.25);
  expect(setSequence).not.toHaveBeenCalled();
});
