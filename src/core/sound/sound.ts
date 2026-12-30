import type { Brand } from '$core/brand';
import type { MidiRange } from '$core/theory';

import type { Envelope } from './shape';

/** A sound's identifier: lowercase words joined by hyphens. */
export type SoundId = Brand<string, 'SoundId'>;

/** How hard a note is played: 0 (silent) to 1 (full). */
export type Velocity = Brand<number, 'Velocity'>;

/** Ways to play a note (ADR 0022: a closed union). */
export type Articulation = 'sustain';

/** The families of kits, which only the drums play, and they play nothing else (ADR 0038). */
export const KIT_FAMILIES = ['acoustic-kit', 'electronic-kit', 'lofi-kit'] as const;

/** What a sound is good at; only a kit's restricts which part may play it (ADR 0030, 0038). */
export type SoundFamily = 'keys' | 'pad' | 'pluck' | 'bass' | (typeof KIT_FAMILIES)[number];

/** Who made a sound and under what terms it may be used. */
export interface Credit {
  readonly author: string;
  readonly source: string;
  /** An SPDX licence identifier, such as CC-BY-4.0. */
  readonly licence: string;
}

/** What the app shows and checks about a sound: its character, family, range, articulations, size and credit. */
export interface SoundInfo {
  readonly id: SoundId;
  readonly name: string;
  /** How it feels and what it suits, as one sentence (ADR 0025). */
  readonly character: string;
  readonly family: SoundFamily;
  readonly range: MidiRange;
  /** How the sound was made to start and fade (ADR 0032). */
  readonly envelope: Envelope;
  readonly articulations: readonly Articulation[];
  readonly hasPedal: boolean;
  /** Bytes to download before it can play: 0 for a synthesised sound. */
  readonly downloadBytes: number;
  /** Null when nobody needs crediting, as for a synthesised sound. */
  readonly credit: Credit | null;
}

export function isKit({ family }: Pick<SoundInfo, 'family'>): boolean {
  return (KIT_FAMILIES as readonly SoundFamily[]).includes(family);
}

export function soundId(text: string): SoundId {
  if (!/^[a-z][a-z0-9-]*$/.test(text)) {
    throw new RangeError(`Not a sound id: "${text}"`);
  }

  return text as SoundId;
}

export function velocity(n: number): Velocity {
  if (!Number.isFinite(n) || n < 0 || n > 1) {
    throw new RangeError(`Not a velocity (0 to 1): ${String(n)}`);
  }

  return n as Velocity;
}
