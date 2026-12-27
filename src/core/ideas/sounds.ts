import type { SoundFamily, SoundId, SoundInfo } from '$core/sound';

/** The ids of the family's sounds, in the catalogue's order. */
export function familySounds(
  playable: readonly SoundInfo[],
  family: SoundFamily,
): readonly SoundId[] {
  return playable.filter((sound) => sound.family === family).map((sound) => sound.id);
}
