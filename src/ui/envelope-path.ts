/** Draws an envelope: how loud a note is, from its start to where it has faded. */
import type { Envelope } from '$core/sound';

import { shareOf } from './shape-scale.js';

/** The drawing's size, and the space left empty at its sides. */
export interface PathBox {
  readonly width: number;
  readonly height: number;
  readonly padX: number;
  readonly padY: number;
}

/** The shares of the width that the parts of an envelope take. */
export interface Proportions {
  /** At its longest. */
  readonly attack: number;
  /** At its shortest, and what its longest adds. */
  readonly decay: { readonly least: number; readonly more: number };
  /** From the held level to the note's end. */
  readonly held: number;
  readonly release: { readonly least: number; readonly more: number };
  /** Above 1, short times are drawn shorter still, so that a small drawing tells sounds apart. */
  readonly attackBend: number;
  readonly tailBend: number;
}

/** The large curve, where every step of a slider moves its point as far as the last one did. */
export const CURVE: Proportions = {
  attack: 0.24,
  decay: { least: 0.03, more: 0.27 },
  held: 0.16,
  release: { least: 0.02, more: 0.28 },
  attackBend: 1,
  tailBend: 1,
};

export const GLYPH: Proportions = {
  attack: 0.26,
  decay: { least: 0.05, more: 0.36 },
  held: 0.1,
  release: { least: 0.02, more: 0.21 },
  attackBend: 1.6,
  tailBend: 1.8,
};

export interface EnvelopePoints {
  readonly startX: number;
  readonly attackX: number;
  readonly decayX: number;
  /** Where the note ends and its release begins. */
  readonly endX: number;
  readonly releaseX: number;
  readonly topY: number;
  readonly sustainY: number;
  readonly baseY: number;
}

export function envelopePoints(
  envelope: Envelope,
  { width, height, padX, padY }: PathBox,
  proportions: Proportions,
): EnvelopePoints {
  const { attack, decay, held, release, attackBend, tailBend } = proportions;
  const inner = width - 2 * padX;
  const tail = ({ least, more }: Proportions['decay'], share: number) =>
    inner * (least + more * share ** tailBend);
  const attackX = padX + inner * attack * shareOf('attack', envelope.attack) ** attackBend;
  const decayX = attackX + tail(decay, shareOf('decay', envelope.decay));
  const endX = decayX + inner * held;
  const baseY = height - padY;

  return {
    startX: padX,
    attackX,
    decayX,
    endX,
    releaseX: endX + tail(release, shareOf('release', envelope.release)),
    topY: padY,
    sustainY: baseY - (baseY - padY) * envelope.sustain,
    baseY,
  };
}

/** How far along a fall its curve's two handles are: it drops fast, then levels out. */
const BEND = { firstX: 0.2, firstY: 0.7, secondX: 0.5 };

const DECIMALS = 1;

const pair = (x: number, y: number): string => `${x.toFixed(DECIMALS)} ${y.toFixed(DECIMALS)}`;

function fall(fromX: number, fromY: number, toX: number, toY: number): string {
  const across = toX - fromX;

  return `C${[
    pair(fromX + BEND.firstX * across, fromY + BEND.firstY * (toY - fromY)),
    pair(fromX + BEND.secondX * across, toY),
    pair(toX, toY),
  ].join(' ')}`;
}

/** The curve as an SVG path, open along its base. */
export function envelopePath(points: EnvelopePoints): string {
  const { startX, attackX, decayX, endX, releaseX, topY, sustainY, baseY } = points;

  return [
    `M${pair(startX, baseY)}`,
    `L${pair(attackX, topY)}`,
    fall(attackX, topY, decayX, sustainY),
    `L${pair(endX, sustainY)}`,
    fall(endX, sustainY, releaseX, baseY),
  ].join('');
}
