import { describe, expect, it } from 'vitest';

import { cleanName, MAX_NAME_LENGTH, PLAIN_NAME, suggestedName } from './index';

const PIANO = '🎹';
/** Two code points, one grapheme. */
const FLAG = '🇫🇮';
/** Five code points, one grapheme. */
const FAMILY = '👨‍👩‍👧';

const longest = 'a'.repeat(MAX_NAME_LENGTH);

describe('cleanName', () => {
  it('takes the spaces at the ends away', () => {
    expect(cleanName('  Slow ballad \n')).toBe('Slow ballad');
  });

  it.each(['', '   ', '\t\n'])('gives nothing for %o', (text) => {
    expect(cleanName(text)).toBeNull();
  });

  it('takes 60 code points and not 61', () => {
    expect(MAX_NAME_LENGTH).toBe(60);
    expect(cleanName(longest)).toBe(longest);
    expect(cleanName(`${longest}a`)).toBeNull();
  });

  it('counts code points, after the spaces are gone', () => {
    expect(cleanName(` ${PIANO.repeat(MAX_NAME_LENGTH)} `)).toBe(PIANO.repeat(60));
    expect(cleanName(PIANO.repeat(61))).toBeNull();
  });
});

describe('suggestedName', () => {
  it('is what the loop started from', () => {
    expect(suggestedName('Slow ballad', [])).toBe('Slow ballad');
    expect(suggestedName('Slow ballad', ['Loop', 'Slow ballad 2'])).toBe('Slow ballad');
  });

  it('is the plain name for a loop from nothing', () => {
    expect(suggestedName(null, [])).toBe(PLAIN_NAME);
    expect(suggestedName(null, ['Loop'])).toBe('Loop 2');
  });

  it('gets a number when taken', () => {
    expect(suggestedName('Slow ballad', ['Slow ballad'])).toBe('Slow ballad 2');
  });

  it('passes over numbers that are taken', () => {
    const taken = ['Slow ballad', 'Slow ballad 2', 'Slow ballad 3'];

    expect(suggestedName('Slow ballad', taken)).toBe('Slow ballad 4');
  });

  it('counts up from a number the name ends with', () => {
    expect(suggestedName('Slow ballad 5', ['Slow ballad 5'])).toBe('Slow ballad 6');
    expect(suggestedName('Slow ballad 5', ['Slow ballad 5', 'Slow ballad 6'])).toBe(
      'Slow ballad 7',
    );
    expect(suggestedName('Take 999999', ['Take 999999'])).toBe('Take 1000000');
  });

  it.each([
    ['7', '7 2'],
    ['Take5', 'Take5 2'],
    ['Take 1234567', 'Take 1234567 2'],
  ])('keeps the digits of %s', (name, expected) => {
    expect(suggestedName(name, [name])).toBe(expected);
  });

  it('cuts a long name that is not taken', () => {
    expect(suggestedName('a'.repeat(70), [])).toBe(longest);
  });

  it('numbers a long name that is taken once cut', () => {
    expect(suggestedName('a'.repeat(70), [longest])).toBe(`${'a'.repeat(58)} 2`);
  });

  it('makes room for the number', () => {
    const name = PIANO.repeat(MAX_NAME_LENGTH);

    expect(suggestedName(name, [name])).toBe(`${PIANO.repeat(58)} 2`);
  });

  it('makes room for a number that grows', () => {
    const nine = `${'a'.repeat(58)} 9`;

    expect(suggestedName(nine, [nine])).toBe(`${'a'.repeat(57)} 10`);
  });

  it('breaks no flag', () => {
    const name = FLAG.repeat(30);

    expect(suggestedName(name, [name])).toBe(`${FLAG.repeat(29)} 2`);
  });

  it('breaks no joined emoji', () => {
    const name = FAMILY.repeat(13);

    expect(suggestedName(name, [])).toBe(FAMILY.repeat(12));
  });

  it('leaves no space at the end of what it cuts', () => {
    const spaced = `${'a'.repeat(57)} bcd`;

    expect(suggestedName(spaced, [])).toBe(`${'a'.repeat(57)} bc`);
    expect(suggestedName(spaced, [`${'a'.repeat(57)} bc`])).toBe(`${'a'.repeat(57)} 2`);
    expect(suggestedName(`${'a'.repeat(59)} b`, [])).toBe('a'.repeat(59));
  });

  it('is the plain name when not even one letter of the name fits', () => {
    const marked = `e${'\u0301'.repeat(MAX_NAME_LENGTH)}`;

    expect(suggestedName(marked, [])).toBe(PLAIN_NAME);
  });
});
