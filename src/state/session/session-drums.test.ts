import { describe, expect, it } from 'vitest';

import type { SoundCatalogue } from '$core/arrangement';
import { RECIPES } from '$core/ideas';
import type { Idea, Recipe } from '$core/ideas';
import { level, soundId } from '$core/sound';
import type { SoundFamily, SoundInfo } from '$core/sound';
import { midi, noteName, pitchClass } from '$core/theory';
import { bpm, seconds } from '$core/time';
import { DEFAULT_PARTS } from '$state/parts';
import { contentOf, readRecord, sameContent } from '$state/records';
import { DEFAULT_STATE, parseState, recordOf } from '$state/saved';

import { applyIdea } from './idea';
import { clearAll } from './clear-all';
import { openLoop } from './open';
import { setDrums } from './part-changes';
import { add, clear, sessionFrom, setLevel, setMeter, undo } from './session';
import type { Session } from './session';

const sound = (id: string, family: SoundFamily = 'keys'): SoundInfo => ({
  id: soundId(id),
  name: id,
  character: 'For tests.',
  family,
  range: { low: midi(36), high: midi(96) },
  envelope: { attack: seconds(0.01), decay: seconds(0.5), sustain: 0.6, release: seconds(0.4) },
  articulations: ['sustain'],
  hasPedal: false,
  downloadBytes: 0,
  credit: null,
});

const catalogue: SoundCatalogue = {
  sounds: [sound('piano'), sound('room-kit', 'acoustic-kit')],
  defaults: {
    chords: soundId('piano'),
    arp: soundId('piano'),
    bass: soundId('piano'),
    drums: soundId('room-kit'),
  },
  fallback: soundId('piano'),
};
const one = { degree: 1, borrowed: false, seventh: false } as const;
const BENT = [{ drum: 'kick', hits: 5, rotate: 0 }] as const;
const start = sessionFrom(DEFAULT_STATE);
const bent = setDrums(start, { on: true, bent: BENT });
const drumsOf = (session: Session) => session.saved.parts.drums;

const IDEA: Idea = {
  recipe: RECIPES[0] as Recipe,
  tonic: pitchClass(noteName('F')),
  scale: 'minor',
  meter: '6/8',
  tempo: bpm(90),
  chordKind: 'triad',
  progression: [one],
  chords: { pattern: 'ballad', voicing: 'spread', voiceLeading: true, sound: null },
  arp: null,
  bass: null,
  drums: { beat: 'rock', seed: 1, bent: [], sound: null },
  swing: 50,
};

describe('setDrums', () => {
  it('changes the drums, with an Undo point left alone', () => {
    const cleared = clear(add(start, one));
    const changed = setDrums(cleared, { on: true, bent: BENT });

    expect(drumsOf(changed)).toEqual({ ...DEFAULT_PARTS.drums, on: true, bent: BENT });
    expect(cleared.undo).not.toBeNull();
    expect(changed.undo).toBe(cleared.undo);
  });

  it.each([
    ['nothing', {}],
    ['the beat already chosen', { beat: 'rock' as const }],
    ['the same bends, in another list', { bent: [{ drum: 'kick' as const, hits: 5, rotate: 0 }] }],
    ['the seed it has', { seed: 1 }],
  ])('returns the same session for %s', (_case, change) => {
    expect(setDrums(bent, change)).toBe(bent);
  });

  it.each([
    ['another beat', { beat: 'funk' as const }],
    ['Invent', { beat: 'invent' as const }],
  ])('clears the bends for %s', (_case, change) => {
    expect(drumsOf(setDrums(bent, change)).bent).toEqual([]);
  });

  it('keeps bends that come with the beat', () => {
    expect(drumsOf(setDrums(bent, { beat: 'funk', bent: BENT })).bent).toEqual(BENT);
  });

  it('clears the bends for a new seed of Invent only', () => {
    const invented = setDrums(setDrums(start, { beat: 'invent' }), { bent: BENT });

    expect(drumsOf(setDrums(invented, { seed: 9 })).bent).toEqual([]);
    expect(drumsOf(setDrums(bent, { seed: 9 })).bent).toEqual(BENT);
  });

  it.each([
    ['the switch', (s: Session) => setDrums(s, { on: false })],
    ['a kit', (s: Session) => setDrums(s, { sound: soundId('dusty-kit') })],
    ['a level', (s: Session) => setLevel(s, 'drums', level(40))],
    ['a meter', (s: Session) => setMeter(s, '3/4')],
  ])('keeps the bends through %s', (_case, change) => {
    expect(drumsOf(change(bent)).bent).toEqual(BENT);
  });
});

describe('Clear all and the drums', () => {
  it('resets them when nothing else changed, and Undo brings them back', () => {
    const reset = clearAll(bent);

    expect(drumsOf(reset)).toEqual(DEFAULT_PARTS.drums);
    expect(drumsOf(undo(reset))).toEqual(drumsOf(bent));
  });

  it('finds nothing to do after a save and a reload, and no bend to take away', () => {
    const reloaded = sessionFrom(parseState(JSON.parse(JSON.stringify(recordOf(start.saved)))));

    expect(clearAll(reloaded)).toBe(reloaded);
    expect(setDrums(reloaded, { bent: [] })).toBe(reloaded);
  });
});

describe('an idea and the drums', () => {
  it('brings its own, unbent and on, keeping the level; Undo gives the old ones back', () => {
    const quiet = setLevel(setDrums(bent, { on: false }), 'drums', level(40));
    const applied = applyIdea(quiet, IDEA, 'idea');

    expect(drumsOf(applied)).toEqual({ ...IDEA.drums, on: true });
    expect(applied.saved.parts.levels.drums).toBe(level(40));
    expect(drumsOf(undo(applied))).toEqual(drumsOf(quiet));
  });

  it('loses its Undo to a change of the drums', () => {
    expect(setDrums(applyIdea(bent, IDEA, 'idea'), { beat: 'funk' }).undo).toBeNull();
  });
});

describe('a kept loop and the drums', () => {
  /** A kept loop as it is written down and read back. */
  const read = (record: object) => {
    const reading = readRecord(JSON.parse(JSON.stringify(record)));

    if (reading.status !== 'read') throw new Error(reading.status);

    return contentOf(reading.content, catalogue);
  };

  it('names the Room kit for the default, and equals the working one', () => {
    const working = add(bent, one).saved;
    const loop = read(recordOf(contentOf(working, catalogue)));

    expect(loop.parts.drums.sound).toBe('room-kit');
    expect(sameContent(loop, contentOf(working, catalogue))).toBe(true);
  });

  it('kept without drums, equals a working loop with the default ones', () => {
    const working = add(start, one).saved;
    const record = recordOf(contentOf(working, catalogue));
    const { drums, ...others } = record.parts as Record<string, unknown>;
    const loop = read({ ...record, parts: others });

    expect(drums).toBeDefined();
    expect(sameContent(loop, contentOf(working, catalogue))).toBe(true);
  });

  it('opens with its drums', () => {
    const content = contentOf(add(bent, one).saved, catalogue);

    expect(openLoop(start, 'Loop', content).saved.parts.drums).toEqual(content.parts.drums);
  });
});
