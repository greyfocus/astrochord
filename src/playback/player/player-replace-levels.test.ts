/** A replacement's levels change at the step where its loop starts. */
import { describe, expect, it } from 'vitest';

import { FULL_LEVEL, level } from '$core/sound';
import { NO_SWING } from '$core/swing';
import { DEFAULT_TEMPO, seconds } from '$core/time';
import { C, EIGHTHS, G, loopWithArp, playing, t } from '$playback/fake-engine';

import { levelGain } from './channels';
import type { Mix } from './levels';
import { NATURAL_SHAPES } from './shapes';

const mix = (chords: number, arp: number, bass: number): Mix => ({
  levels: { chords: level(chords), arp: level(arp), bass: level(bass), drums: FULL_LEVEL },
  shapes: NATURAL_SHAPES,
});

const OLD = mix(100, 50, 0);
const NEW = mix(20, 80, 60);
const OTHER = mix(70, 30, 90);
const LOOP = loopWithArp({ degrees: [C, G], arp: EIGHTHS });
/** Just before the fifth step, where a replacement in the fourth takes over. */
const BEFORE = t(4) - 0.001;
const AFTER = t(4) + 0.001;

/** `LOOP` playing at the levels of `OLD`, in the middle of its fourth step. */
function atStep() {
  const parts = playing(LOOP, 3);

  (['chords', 'arp', 'bass'] as const).forEach((part) => {
    parts.player.setLevel(part, OLD.levels[part]);
  });
  parts.at(t(3.4));

  return parts;
}

type Rig = ReturnType<typeof atStep>;

const gainsAt = ({ engine }: Rig, time: number) =>
  (['chords', 'arp', 'bass'] as const).map((part) => engine.gainAt(part, seconds(time)));

const gainsOf = ({ levels }: Mix) =>
  [levels.chords, levels.arp, levels.bass].map((value) => levelGain(value));

describe('the levels of a replacement', () => {
  it('change at the step where the new loop starts', () => {
    const parts = atStep();

    parts.player.replace(LOOP, DEFAULT_TEMPO, NO_SWING, NEW);

    expect(gainsAt(parts, BEFORE)).toEqual(gainsOf(OLD));
    expect(gainsAt(parts, AFTER)).toEqual(gainsOf(NEW));
  });

  it('are the last given when replaced again before that step', () => {
    const parts = atStep();

    parts.player.replace(LOOP, DEFAULT_TEMPO, NO_SWING, NEW);
    parts.player.replace(LOOP, DEFAULT_TEMPO, NO_SWING, OTHER);

    expect(gainsAt(parts, BEFORE)).toEqual(gainsOf(OLD));
    expect(gainsAt(parts, AFTER)).toEqual(gainsOf(OTHER));
  });

  it('give way to a level set while the step is still ahead', () => {
    const parts = atStep();

    parts.player.replace(LOOP, DEFAULT_TEMPO, NO_SWING, NEW);
    parts.player.setLevel('arp', level(10));

    expect(parts.engine.gainAt('arp', seconds(AFTER))).toBe(levelGain(level(10)));
    expect(parts.engine.gainAt('chords', seconds(AFTER))).toBe(levelGain(NEW.levels.chords));
  });

  it('are not set when stopped', () => {
    const parts = atStep();

    parts.player.stop();
    parts.player.replace(LOOP, DEFAULT_TEMPO, NO_SWING, NEW);

    expect(gainsAt(parts, AFTER)).toEqual(gainsOf(OLD));
  });
});

describe('Stop between a replacement and its step', () => {
  it('leaves no change to come', () => {
    const parts = atStep();

    parts.player.replace(LOOP, DEFAULT_TEMPO, NO_SWING, NEW);
    parts.at(t(3.6));
    parts.player.stop();

    expect(gainsAt(parts, AFTER)).toEqual(gainsOf(OLD));
  });

  it('keeps a level set since the replacement', () => {
    const parts = atStep();

    parts.player.replace(LOOP, DEFAULT_TEMPO, NO_SWING, NEW);
    parts.player.setLevel('arp', level(10));
    parts.player.stop();

    expect(parts.engine.gainAt('arp', seconds(AFTER))).toBe(levelGain(level(10)));
    expect(parts.engine.gainAt('bass', seconds(AFTER))).toBe(levelGain(OLD.levels.bass));
  });

  it('goes back to the levels that had taken over before', () => {
    const parts = atStep();

    parts.player.replace(LOOP, DEFAULT_TEMPO, NO_SWING, NEW);
    parts.tickThrough(t(3.4) + 0.01, t(6));
    parts.player.replace(LOOP, DEFAULT_TEMPO, NO_SWING, OTHER);
    parts.player.stop();

    expect(gainsAt(parts, t(20))).toEqual(gainsOf(NEW));
  });

  it('after that step changes nothing', () => {
    const parts = atStep();

    parts.player.replace(LOOP, DEFAULT_TEMPO, NO_SWING, NEW);
    parts.tickThrough(t(3.4) + 0.01, t(6));
    parts.player.stop();

    expect(gainsAt(parts, t(20))).toEqual(gainsOf(NEW));
  });
});
