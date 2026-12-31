import type { ArpMode, ArpSettings } from '$core/arpeggio';
import type { BassPattern, BassRhythm, BassSettings } from '$core/bass';
import type { BeatId, DrumSettings } from '$core/drums';
import type { ChordRef, LoopLength } from '$core/harmony';
import type { PresetStyle } from '$core/presets';
import type { PatternId } from '$core/rhythm';
import type { SoundFamily, SoundId } from '$core/sound';
import type { Swing } from '$core/swing';
import type { ChordKind, PitchClass, ScaleName } from '$core/theory';
import type { Bpm, Meter } from '$core/time';
import type { VoicingStyle } from '$core/voicing';

/** The values of a table cell: one is drawn, or the first taken. */
export type OneOf<T> = readonly [T, ...T[]];

export type RecipeId =
  | 'bright-pop'
  | 'slow-ballad'
  | 'driving-rock'
  | 'slow-six-eight'
  | 'walking-trio'
  | 'jazz-waltz'
  | 'slow-groove'
  | 'warm-pads'
  | 'late-night-keys'
  | 'drifting-notes'
  | 'dance-arpeggio'
  | 'club-stabs';

/** A beat of a recipe, and the swings it comes with: Off alone where no swing would be heard. */
export interface BeatChoice {
  readonly beat: BeatId;
  readonly swings: OneOf<Swing>;
}

/** A small arrangement that works, with a few choices left open. */
export interface Recipe {
  readonly id: RecipeId;
  readonly name: string;
  readonly style: PresetStyle;
  readonly meter: Meter;
  /** Both ends even. */
  readonly tempo: { readonly low: Bpm; readonly high: Bpm };
  readonly scales: OneOf<ScaleName>;
  readonly chordKind: ChordKind;
  readonly lengths: OneOf<LoopLength>;
  readonly chords: {
    readonly patterns: OneOf<PatternId>;
    readonly voicings: OneOf<VoicingStyle>;
    readonly family: SoundFamily;
  };
  /** Null leaves the part off. Settings left out are the defaults. */
  readonly arp: {
    readonly modes: OneOf<ArpMode>;
    readonly settings: Partial<Omit<ArpSettings, 'mode'>>;
    readonly family: SoundFamily;
  } | null;
  readonly bass: {
    readonly patterns: OneOf<BassPattern>;
    readonly rhythms: OneOf<BassRhythm>;
    readonly family: SoundFamily;
  } | null;
  readonly drums: { readonly beats: OneOf<BeatChoice>; readonly family: SoundFamily };
}

/** A recipe with nothing left open. A sound is null for the part's default. */
export interface Idea {
  readonly recipe: Recipe;
  readonly tonic: PitchClass;
  readonly scale: ScaleName;
  readonly meter: Meter;
  readonly tempo: Bpm;
  readonly chordKind: ChordKind;
  readonly progression: readonly ChordRef[];
  readonly chords: {
    readonly pattern: PatternId;
    readonly voicing: VoicingStyle;
    readonly voiceLeading: true;
    readonly sound: SoundId | null;
  };
  /** Null leaves the part off. */
  readonly arp: (ArpSettings & { readonly sound: SoundId | null; readonly seed: number }) | null;
  readonly bass: (BassSettings & { readonly sound: SoundId | null; readonly seed: number }) | null;
  /** Always on, with no drum bent. */
  readonly drums: DrumSettings & { readonly sound: SoundId | null };
  /** The loop's, as the beat drawn has it. */
  readonly swing: Swing;
}

/** What the last idea was, for the next to differ from. */
export type LastIdea = { readonly recipe: RecipeId; readonly pattern: PatternId };
