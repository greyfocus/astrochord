/** The notches that mark the ends of a note cut off at a line's end, on the page to print. */

/** How deep the paper bites into the end of a note that goes on over a line's end. */
const NOTCH_DEPTH = 2;
/** A notch takes one of this many parts of a piece at most: a short one with two is seen. */
const NOTCH_PARTS = 3;

/** A note as drawn, and which of its ends are cut. */
export interface Drawn {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly cutStart: boolean;
  readonly cutEnd: boolean;
}

export interface Notch {
  readonly end: 'start' | 'end';
  /** The corners, as a polygon's points. */
  readonly points: string;
}

/**
 * The notches of a note's cut ends: paper in a V from the edge, so that the end looks torn off
 * and not like the end or the start of a note.
 */
export function notchesOf({ x, y, width, height, cutStart, cutEnd }: Drawn): readonly Notch[] {
  const right = x + width;
  const bottom = y + height;
  const depth = Math.min(NOTCH_DEPTH, width / NOTCH_PARTS);

  const from = (end: Notch['end'], edge: number, tip: number): Notch => {
    const corners = [
      [edge, y],
      [tip, (y + bottom) / 2],
      [edge, bottom],
    ];

    return { end, points: corners.join(' ') };
  };

  return [
    ...(cutStart ? [from('start', x, x + depth)] : []),
    ...(cutEnd ? [from('end', right, right - depth)] : []),
  ];
}
