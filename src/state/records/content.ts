import { chooseSound } from '$core/arrangement';
import type { Part, SoundCatalogue } from '$core/arrangement';
import { normaliseRef } from '$core/harmony';
import { isRecord } from '$state/saved';
import type { SavedState } from '$state/saved';

/** What a loop is, apart from its name: the settings it is played from. */
export type LoopContent = Pick<SavedState, 'settings' | 'progression' | 'parts'>;

/** As it is kept: each sound named as the one that plays, each chord normalised. */
export function contentOf(loop: LoopContent, catalogue: SoundCatalogue): LoopContent {
  const { settings, progression, parts } = loop;
  const playing = <P extends Part>(part: P) => ({
    ...parts[part],
    sound: chooseSound(catalogue, part, parts[part].sound).sound.id,
  });

  return {
    settings,
    progression: progression.map((ref) => normaliseRef(settings.scale, ref)),
    parts: {
      ...parts,
      chords: playing('chords'),
      arp: playing('arp'),
      bass: playing('bass'),
      drums: playing('drums'),
    },
  };
}

/**
 * Whether `kept` holds every value of `value`, records field by field and lists item by item.
 * A field that `kept` does not have passes, since reading it gives the default.
 */
export function agrees(value: unknown, kept: unknown): boolean {
  if (Array.isArray(value)) {
    return (
      Array.isArray(kept) &&
      kept.length === value.length &&
      value.every((item, index) => agrees(item, kept[index]))
    );
  }

  if (!isRecord(value)) return value === kept;

  return (
    isRecord(kept) &&
    Object.entries(value).every(
      ([name, inner]) => !Object.hasOwn(kept, name) || agrees(inner, kept[name]),
    )
  );
}

/**
 * Equal in every value, as given. Two loops from `contentOf` are equal when they are alike with
 * each sound taken as the one that plays; without it, a default sound (null) and the sound it
 * stands for count as different.
 */
export function sameContent(a: LoopContent, b: LoopContent): boolean {
  return agrees(a, b);
}
