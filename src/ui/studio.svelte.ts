import type { Part, PitchedPart, SoundCatalogue } from '$core/arrangement';
import {
  explainProgression,
  palette,
  randomProgression,
  resolveChords,
  whereNext,
} from '$core/harmony';
import type { Chord, ChordRef } from '$core/harmony';
import type { Idea } from '$core/ideas';
import { matchPreset } from '$core/presets';
import type { Preset } from '$core/presets';
import type { Random } from '$core/random';
import type { Level, Shape, SoundInfo } from '$core/sound';
import { closeVoicing, voiceProgression } from '$core/voicing';
import type { VoicedNote } from '$core/voicing';
import { sequenceOf, voicingsOf } from '$state/arranged';
import { rollBeat, rollChordPart, rollInventedBeat, rollInvention, rollSeed } from '$state/parts';
import type {
  ArpPartSettings,
  BassPartSettings,
  ChordPartSettings,
  DrumPartSettings,
} from '$state/parts';
import type { LoopContent } from '$state/records';
import * as transitions from '$state/session';
import type { UndoPoint } from '$state/session';
import type { SavedState } from '$state/saved';
import { keyOf } from '$state/settings';

import { rolledBass } from './bass-roll.js';
import { listedPartOf } from './listed-part.js';
import { PartSounds, soundingParts } from './part-sounds.svelte.js';
import { StudioSettings } from './studio-settings.svelte.js';

/** The session and everything worked out of it; each change says whether the saved state changed. */
export class Studio extends StudioSettings {
  readonly settings = $derived(this.session.saved.settings);
  readonly progression = $derived(this.session.saved.progression);
  readonly selected = $derived(this.session.selected);
  /** On their own: a new tempo makes new settings, which must not rebuild the sequence. */
  private readonly meter = $derived(this.settings.meter);
  private readonly swing = $derived(this.settings.swing);
  private readonly tonic = $derived(this.settings.tonic);
  private readonly scale = $derived(this.settings.scale);
  readonly key = $derived(keyOf({ tonic: this.tonic, scale: this.scale }));
  readonly palette = $derived(palette(this.key, this.settings.chordKind));
  readonly chords = $derived(resolveChords(this.key, this.progression));
  readonly parts = $derived(this.session.saved.parts);
  /** Each part's settings on their own: a new level or shape leaves them the same, so nothing is rebuilt. */
  private readonly chordPart = $derived(this.parts.chords);
  private readonly arpPart = $derived(this.parts.arp);
  private readonly bassPart = $derived(this.parts.bass);
  private readonly drumPart = $derived(this.parts.drums);
  private readonly partSettings = $derived({
    chords: this.chordPart,
    arp: this.arpPart,
    bass: this.bassPart,
    drums: this.drumPart,
  });
  readonly partsOn: Readonly<Record<Part, boolean>> = $derived({
    chords: this.chordPart.on,
    arp: this.arpPart.on,
    bass: this.bassPart.on,
    drums: this.drumPart.on,
  });
  /** The part whose notes are outlined and listed: the first that is on of these. */
  readonly listedPart: PitchedPart | null = $derived(listedPartOf(this.partsOn));
  readonly keyboardOpen = $derived(this.session.saved.keyboardOpen);
  private readonly partSounds = new PartSounds(
    () => this.catalogue,
    () => this.parts,
  );
  /** The sound each part plays; each on its own, so a new level rebuilds nothing. */
  readonly chordSound: SoundInfo = $derived(this.partSounds.of.chords);
  readonly arpSound: SoundInfo = $derived(this.partSounds.of.arp);
  readonly bassSound: SoundInfo = $derived(this.partSounds.of.bass);
  private readonly drumSound = $derived(this.partSounds.of.drums);
  /** The same by part, the drums too, for a view of any one part. */
  readonly soundOf: Readonly<Record<Part, SoundInfo>> = $derived({
    chords: this.chordSound,
    arp: this.arpSound,
    bass: this.bassSound,
    drums: this.drumSound,
  });
  /** For each part, the line saying that its saved sound is not in the catalogue, else null. */
  readonly soundNoticeOf = $derived(this.partSounds.noticeOf);
  /** The chords voiced once: the chord part plays them and the arpeggiator is built on them. */
  readonly voicings = $derived(voicingsOf(this.chords, this.chordPart, this.chordSound));
  /** What the parts that are on play: the one sequence the player loops and every view reads. */
  readonly sequence = $derived(
    sequenceOf({
      key: this.key,
      chords: this.chords,
      voicings: this.voicings,
      meter: this.meter,
      swing: this.swing,
      parts: this.partSettings,
      sounds: this.soundOf,
    }),
  );
  /** Whether the part has notes in the loop: false for drums that are on with none left playing. */
  readonly sounding = $derived(soundingParts(this.sequence));
  /** The chord the card talks about: the selected one, else null. */
  readonly explored: Chord | null = $derived(
    this.selected === null ? null : (this.chords[this.selected] ?? null),
  );
  /** Where the explored chord can go next, in the setting's chord kind. */
  readonly next = $derived(
    this.explored === null
      ? { strong: [], smooth: [], twist: [] }
      : whereNext(this.key, this.explored, this.settings.chordKind),
  );
  readonly explanation = $derived(explainProgression(this.key, this.chords));
  /** The preset the progression and scale are exactly, if any. */
  readonly preset: Preset | null = $derived(matchPreset(this.settings.scale, this.progression));
  /** What Undo would bring back, if anything: one object for each change that can be undone. */
  readonly undoPoint: UndoPoint | null = $derived(this.session.undo);
  readonly canUndo = $derived(this.undoPoint !== null);
  /** The name of what the loop started from in this visit, if anything names it. */
  readonly origin = $derived(this.session.origin);
  /** The explored chord in close position, as the tap preview voices a first chord. */
  readonly builtVoicing: readonly VoicedNote[] = $derived(
    this.explored === null ? [] : this.tapVoicing(this.explored),
  );
  readonly catalogue: SoundCatalogue;
  readonly random: Random;

  constructor(
    initial: SavedState,
    save: (state: SavedState) => void,
    catalogue: SoundCatalogue,
    random: Random,
  ) {
    super(initial, save);
    this.catalogue = catalogue;
    this.random = random;
  }

  /** A chord as How it's built voices it: close position, in the chord part's range. */
  tapVoicing(chord: Chord): readonly VoicedNote[] {
    return closeVoicing(chord, this.chordSound.range);
  }

  /** The sounds a part can play. */
  get sounds(): readonly SoundInfo[] {
    return this.catalogue.sounds;
  }

  /** Changing any setting of a part saves its replacement sound, if it has one, in the lost one's place. */
  setChordPart(change: Partial<ChordPartSettings>): boolean {
    const kept = this.partSounds.kept('chords');

    return this.apply(transitions.setChordPart(this.session, { ...kept, ...change }));
  }

  setArp(change: Partial<ArpPartSettings>): boolean {
    const kept = this.partSounds.kept('arp');

    return this.apply(transitions.setArp(this.session, { ...kept, ...change }));
  }

  setBass(change: Partial<BassPartSettings>): boolean {
    const kept = this.partSounds.kept('bass');

    return this.apply(transitions.setBass(this.session, { ...kept, ...change }));
  }

  setDrums(change: Partial<DrumPartSettings>): boolean {
    const kept = this.partSounds.kept('drums');

    return this.apply(transitions.setDrums(this.session, { ...kept, ...change }));
  }

  setLevel(part: Part, level: Level): boolean {
    return this.apply(transitions.setLevel(this.session, part, level));
  }

  setShape(part: PitchedPart, shape: Shape): boolean {
    return this.apply(transitions.setShape(this.session, part, shape));
  }

  add(ref: ChordRef): boolean {
    return this.apply(transitions.add(this.session, ref));
  }

  remove(index: number): boolean {
    return this.apply(transitions.remove(this.session, index));
  }

  move(from: number, to: number): boolean {
    return this.apply(transitions.move(this.session, from, to));
  }

  clear(): boolean {
    return this.apply(transitions.clear(this.session));
  }

  startAgain(): boolean {
    return this.apply(transitions.startAgain(this.session));
  }

  select(index: number | null): boolean {
    return this.apply(transitions.select(this.session, index));
  }

  /** Inserts a chord straight after the explored one; the inserted index, or null when none was. */
  insertAfterExplored(ref: ChordRef): number | null {
    if (this.selected === null) return null;

    const index = this.selected + 1;

    return this.apply(transitions.insert(this.session, index, ref)) ? index : null;
  }

  /** The explored chord, then `to`, voice-led in close position; empty when nothing is explored. */
  pairVoicings(to: Chord): readonly (readonly VoicedNote[])[] {
    if (this.explored === null) return [];

    return voiceProgression([this.explored, to], {
      style: 'close',
      voiceLeading: true,
      range: this.chordSound.range,
    });
  }

  loadPreset(preset: Preset): boolean {
    const to = { scale: preset.scale, origin: preset.name };

    return this.apply(transitions.replaceProgression(this.session, preset.chords, to));
  }

  rollProgression(): boolean {
    const rolled = randomProgression(this.key, this.settings.chordKind, this.random);

    return this.apply(transitions.replaceProgression(this.session, rolled, null));
  }

  rollChordPart(): boolean {
    return this.setChordPart(rollChordPart(this.parts.chords, this.random, this.meter));
  }

  inventChords(): boolean {
    return this.setChordPart(rollInvention(this.parts.chords, this.random, this.meter));
  }

  rollArpSeed(): boolean {
    return this.setArp({ seed: rollSeed(this.parts.arp.seed, this.random) });
  }

  rollBass(): boolean {
    const line = {
      key: this.key,
      chords: this.chords,
      meter: this.settings.meter,
      settings: this.parts.bass,
      range: this.bassSound.range,
    };

    return this.setBass(rolledBass(line, this.random));
  }

  rollBeat(): boolean {
    return this.setDrums(rollBeat(this.parts.drums, this.random, this.meter));
  }

  inventBeat(): boolean {
    return this.setDrums(rollInventedBeat(this.parts.drums, this.random, this.meter));
  }

  /** `origin` is the preset's name when the idea is a preset's. */
  applyIdea(idea: Idea, origin = idea.recipe.name): boolean {
    return this.apply(transitions.applyIdea(this.session, idea, origin));
  }

  openLoop(name: string, content: LoopContent): boolean {
    return this.apply(transitions.openLoop(this.session, name, content));
  }

  undo(): boolean {
    return this.apply(transitions.undo(this.session));
  }
}
