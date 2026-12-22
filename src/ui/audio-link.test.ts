import { expect, test, vi } from 'vitest';
import { rig as playbackRig } from '$playback/fake-engine';
import { AudioLink } from './audio-link.svelte.js';
import type { AudioRig } from './audio-link.svelte.js';

function playbackRigParts() {
  const { player, engine } = playbackRig();

  return { player, engine };
}

function makeRig() {
  const wake = vi.fn(() => Promise.resolve(true));
  const close = vi.fn();
  let running = true;
  let listener: (running: boolean) => void = () => undefined;
  const rig: AudioRig = {
    ...playbackRigParts(),
    wake,
    close,
    running: () => running,
    onRunningChange: (next) => {
      listener = next;
    },
  };

  return {
    rig,
    wake,
    close,
    setRunning: (next: boolean) => {
      running = next;
      listener(next);
    },
    startRunning: (next: boolean) => {
      running = next;
    },
  };
}

test('get calls connect before it returns', () => {
  const connect = vi.fn(() => new Promise<AudioRig>(() => undefined));
  const link = new AudioLink(connect);

  void link.get();

  expect(connect).toHaveBeenCalledOnce();
  expect(link.status).toBe('starting');
});

test('two gets connect once', async () => {
  const connect = vi.fn(() => Promise.resolve(makeRig().rig));
  const link = new AudioLink(connect);

  await Promise.all([link.get(), link.get()]);

  expect(connect).toHaveBeenCalledOnce();
  expect(link.status).toBe('on');
});

test('a rejecting connect fails the link and resolves null; the next get tries again', async () => {
  const { rig } = makeRig();
  const connect = vi.fn(() => Promise.resolve(rig)).mockRejectedValueOnce(new Error('no audio'));
  const link = new AudioLink(connect);
  const attempts = [link.get(), link.get()];

  await expect(Promise.all(attempts)).resolves.toEqual([null, null]);
  expect(link.status).toBe('failed');
  expect(connect).toHaveBeenCalledOnce();

  const again = link.get();

  expect(link.status).toBe('starting');
  await expect(again).resolves.toBe(rig);
  expect(link.status).toBe('on');
  expect(connect).toHaveBeenCalledTimes(2);
});

test('a throwing connect fails the link too', async () => {
  const link = new AudioLink(() => {
    throw new Error('no AudioContext');
  });

  await expect(link.get()).resolves.toBeNull();
  expect(link.status).toBe('failed');
});

test('once connected, each get wakes the rig once, synchronously', async () => {
  const { rig, wake } = makeRig();
  const link = new AudioLink(() => Promise.resolve(rig));

  await link.get();

  expect(link.rig).toBe(rig);
  expect(wake).not.toHaveBeenCalled();

  const next = link.get();

  expect(wake).toHaveBeenCalledTimes(1);
  await expect(next).resolves.toBe(rig);
  void link.get();
  expect(wake).toHaveBeenCalledTimes(2);
});

test('the status follows the context: on, paused, on again', async () => {
  const { rig, setRunning } = makeRig();
  const link = new AudioLink(() => Promise.resolve(rig));

  await link.get();
  expect(link.status).toBe('on');
  setRunning(false);
  expect(link.status).toBe('paused');
  setRunning(true);
  expect(link.status).toBe('on');
});

test('a context that is not running when the rig resolves stays starting until a report', async () => {
  const { rig, startRunning, setRunning } = makeRig();

  startRunning(false);

  const link = new AudioLink(() => Promise.resolve(rig));

  await link.get();

  expect(link.status).toBe('starting');
  setRunning(false);
  expect(link.status).toBe('paused');
});

test('a context that is not running at first can turn on with the first report', async () => {
  const { rig, startRunning, setRunning } = makeRig();

  startRunning(false);

  const link = new AudioLink(() => Promise.resolve(rig));

  await link.get();
  setRunning(true);

  expect(link.status).toBe('on');
});

function deadWake() {
  let report: (alive: boolean) => void = () => undefined;
  const wake = vi.fn(() => new Promise<boolean>((resolve) => (report = resolve)));

  return {
    wake,
    report: (alive: boolean) => {
      report(alive);
    },
  };
}

async function linkWithDeadRig() {
  const first = makeRig();
  const second = makeRig();
  const rigs = [first.rig, second.rig];
  const connect = vi.fn(() => Promise.resolve(rigs[connect.mock.calls.length - 1] ?? second.rig));
  const link = new AudioLink(connect);

  await link.get();

  return { link, connect, first, second };
}

test('a wake that reports dead drops the rig and the next get connects again', async () => {
  const { link, connect, first, second } = await linkWithDeadRig();
  const dead = deadWake();
  const stop = vi.spyOn(first.rig.player, 'stop');
  const dispose = vi.spyOn(first.rig.engine, 'dispose');

  first.rig.wake = dead.wake;
  void link.get();
  dead.report(false);
  await Promise.resolve();
  await Promise.resolve();

  expect(stop).toHaveBeenCalled();
  expect(dispose).toHaveBeenCalledOnce();
  expect(first.close).toHaveBeenCalledOnce();
  expect(link.rig).toBeNull();
  expect(link.status).toBe('paused');

  await expect(link.get()).resolves.toBe(second.rig);
  expect(connect).toHaveBeenCalledTimes(2);
  expect(link.rig).toBe(second.rig);
  expect(link.status).toBe('on');
});

test('a wake that reports alive keeps the rig', async () => {
  const { link, connect, first } = await linkWithDeadRig();
  const dead = deadWake();

  first.rig.wake = dead.wake;
  void link.get();
  dead.report(true);
  await Promise.resolve();
  await Promise.resolve();

  expect(link.rig).toBe(first.rig);
  expect(first.close).not.toHaveBeenCalled();
  expect(link.status).toBe('on');
  expect(connect).toHaveBeenCalledOnce();
});

test('a stale dead report from a dropped rig changes nothing', async () => {
  const { link, connect, first, second } = await linkWithDeadRig();
  const stale = deadWake();
  const current = deadWake();

  first.rig.wake = stale.wake;
  void link.get();
  first.rig.wake = current.wake;
  void link.get();
  current.report(false);
  await Promise.resolve();
  await Promise.resolve();
  await expect(link.get()).resolves.toBe(second.rig);

  stale.report(false);
  await Promise.resolve();
  await Promise.resolve();

  expect(link.rig).toBe(second.rig);
  expect(second.close).not.toHaveBeenCalled();
  expect(first.close).toHaveBeenCalledOnce();
  expect(connect).toHaveBeenCalledTimes(2);
});

test('a rig that fails to release still lets the next get connect again', async () => {
  const { link, connect, first, second } = await linkWithDeadRig();
  const dead = deadWake();

  vi.spyOn(first.rig.engine, 'dispose').mockImplementation(() => {
    throw new Error('bad context');
  });
  first.rig.wake = dead.wake;
  void link.get();
  dead.report(false);
  await Promise.resolve();
  await Promise.resolve();

  expect(link.rig).toBeNull();
  expect(link.status).toBe('paused');
  expect(first.close).toHaveBeenCalledOnce();
  await expect(link.get()).resolves.toBe(second.rig);
  expect(connect).toHaveBeenCalledTimes(2);
});

test('a wake that rejects leaves the rig as it is', async () => {
  const { link, first } = await linkWithDeadRig();

  first.rig.wake = vi.fn(() => Promise.reject(new Error('gone')));
  void link.get();
  await Promise.resolve();
  await Promise.resolve();

  expect(link.rig).toBe(first.rig);
});

test('a late statechange from a dropped rig does not change the status', async () => {
  const { link, first, second } = await linkWithDeadRig();
  const dead = deadWake();

  first.rig.wake = dead.wake;
  void link.get();
  dead.report(false);
  await Promise.resolve();
  await Promise.resolve();
  await link.get();
  second.setRunning(false);
  expect(link.status).toBe('paused');
  second.setRunning(true);
  expect(link.status).toBe('on');

  first.setRunning(false);

  expect(link.status).toBe('on');
});
