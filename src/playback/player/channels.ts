import type { Part } from '$core/arrangement';

/**
 * One player with an instrument of its own in the engine: each part of the
 * loop, and `preview` for what is heard outside it (ADR 0027).
 */
export type Channel = Part | 'preview';
