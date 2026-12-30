import { isKit } from '$core/sound';
import type { SoundId, SoundInfo } from '$core/sound';

import type { Part } from './parts';

/** The sounds on offer, each part's default and the sound that replaces one the engine lacks (ADR 0022). */
export interface SoundCatalogue {
  readonly sounds: readonly SoundInfo[];
  readonly defaults: Readonly<Record<Part, SoundId>>;
  readonly fallback: SoundId;
}

function find(catalogue: SoundCatalogue, id: SoundId): SoundInfo {
  const found = catalogue.sounds.find((s) => s.id === id);

  if (found === undefined) throw new RangeError(`The catalogue has no sound "${id}"`);

  return found;
}

/** The sounds a part may play: kits for the drums, the others for the rest. */
export function soundsFor(catalogue: SoundCatalogue, part: Part): readonly SoundInfo[] {
  return catalogue.sounds.filter((sound) => isKit(sound) === (part === 'drums'));
}

/**
 * The sound a part plays: the saved one if the part may play it, the part's default when none was
 * saved, otherwise a replacement, flagged as such: the fallback, or for the drums their default.
 */
export function chooseSound(
  catalogue: SoundCatalogue,
  part: Part,
  saved: SoundId | null,
): { readonly sound: SoundInfo; readonly replaced: boolean } {
  const usual = catalogue.defaults[part];

  if (saved === null) return { sound: find(catalogue, usual), replaced: false };

  const known = soundsFor(catalogue, part).find((s) => s.id === saved);

  if (known !== undefined) return { sound: known, replaced: false };

  const instead = part === 'drums' ? usual : catalogue.fallback;

  return { sound: find(catalogue, instead), replaced: true };
}
