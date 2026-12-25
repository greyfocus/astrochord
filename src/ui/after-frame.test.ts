import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { afterFrame } from './after-frame.js';

/** Longer than a frame and the task after it. */
const LATER_MS = 100;

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

test('runs the work once, in a task after the frame', () => {
  const work = vi.fn();

  afterFrame(work);
  expect(work).not.toHaveBeenCalled();

  vi.advanceTimersToNextFrame();
  expect(work).not.toHaveBeenCalled();

  vi.advanceTimersByTime(LATER_MS);
  expect(work).toHaveBeenCalledOnce();
});

test('never runs work called off before the frame', () => {
  const work = vi.fn();

  afterFrame(work)();
  vi.advanceTimersByTime(LATER_MS);

  expect(work).not.toHaveBeenCalled();
});

test('never runs work called off between the frame and its task', () => {
  const work = vi.fn();
  const callOff = afterFrame(work);

  vi.advanceTimersToNextFrame();
  callOff();
  vi.advanceTimersByTime(LATER_MS);

  expect(work).not.toHaveBeenCalled();
});
