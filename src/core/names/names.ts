/** The name of a loop that nothing else names. */
export const PLAIN_NAME = 'Loop';

/** In code points. */
export const MAX_NAME_LENGTH = 60;

/** A name, a space and the number of a copy, of up to six digits. */
const NUMBERED = /^(.*) (\d{1,6})$/s;

const graphemes = new Intl.Segmenter();

const lengthOf = (text: string) => Array.from(text).length;

/** The name without spaces at its ends; null when nothing is left or it is too long. */
export function cleanName(text: string): string | null {
  const name = text.trim();

  return name !== '' && lengthOf(name) <= MAX_NAME_LENGTH ? name : null;
}

/** As many whole graphemes of the text as have no more code points than this. */
function cut(text: string, room: number): string {
  if (lengthOf(text) <= room) return text;

  let kept = '';

  for (const { segment } of graphemes.segment(text)) {
    if (lengthOf(kept + segment) > room) break;

    kept += segment;
  }

  return kept.trimEnd();
}

/** The name and what follows it, short enough together. */
function fitted(name: string, suffix: string): string {
  // A name of one huge grapheme would leave nothing, and a blank name cannot be read back.
  return (cut(name, MAX_NAME_LENGTH - lengthOf(suffix)) || PLAIN_NAME) + suffix;
}

/** `origin`, or `Loop` for null; with the next free number when taken. */
export function suggestedName(origin: string | null, taken: readonly string[]): string {
  const name = origin ?? PLAIN_NAME;
  const whole = fitted(name, '');

  if (!taken.includes(whole)) return whole;

  const [, stem = name, last = '1'] = NUMBERED.exec(name) ?? [];
  let number = Number(last) + 1;

  while (taken.includes(fitted(stem, ` ${String(number)}`))) number += 1;

  return fitted(stem, ` ${String(number)}`);
}
