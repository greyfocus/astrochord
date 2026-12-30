import { chooseSound } from '$core/arrangement';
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
import type { ChordKind, PitchClass, ScaleName } from '$core/theory';
import type { Level, Shape, SoundId, SoundInfo } from '$core/sound';
import type { Bpm, Meter } from '$core/time';
import { closeVoicing, voiceProgression } from '$core/voicing';
import type { VoicedNote } from '$core/voicing';
import { sequenceOf, voicingsOf } from '$state/arranged';
import { rollChordPart, rollInvention, rollSeed } from '$state/parts';
import type {
  ArpPartSettings,
  BassPartSettings,
  ChordPartSettings,
  DrumPartSettings,
} from '$state/parts';
import type { LoopContent } from '$state/records';
import * as transitions from '$state/session';
import type { Session, UndoPoint } from '$state/session';
import { DEFAULT_STATE } from '$state/saved';
import type { SavedState } from '$state/saved';
import { keyOf } from '$state/settings';

import { rolledBass } from './bass-roll.js';
import { listedPartOf } from './listed-part.js';
import { soundNotice } from './part-copy.js';

/** The session as runes: every change is applied, and saved when it changes the saved state;
 * each says whether the saved state changed. */
export class Studio {
  session: Session = $state.raw(transitions.sessionFrom(DEFAULT_STATE));
  readonly settings = $derived(this.session.saved.settings);
  readonly progression = $derived(this.session.saved.progression);
  readonly selected = $derived(this.session.selected);
  /** On their own: a new tempo makes new settings, which must not rebuild the sequence. */
  private readonly meter = $derived(this.settings.meter);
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
  private readonly chosenChords = $derived(this.choose('chords', this.chordPart.sound));
  private readonly chosenArp = $derived(this.choose('arp', this.arpPart.sound));
  private readonly chosenBass = $derived(this.choose('bass', this.bassPart.sound));
  private readonly chosenDrums = $derived(this.choose('drums', this.drumPart.sound));
  /** The sound each part plays: the saved one, or its replacement. */
  readonly chordSound: SoundInfo = $derived(this.chosenChords.sound);
  readonly arpSound: SoundInfo = $derived(this.chosenArp.sound);
  readonly bassSound: SoundInfo = $derived(this.chosenBass.sound);
  /** The same by part, the drums too, for a view of any one part; the arrangement reads them apart. */
  readonly soundOf: Readonly<Record<Part, SoundInfo>> = $derived({
    chords: this.chordSound,
    arp: this.arpSound,
    bass: this.bassSound,
    drums: this.chosenDrums.sound,
  });
  /** For each part, the line saying that its saved sound is not in the catalogue, else null. */
  readonly soundNoticeOf: Readonly<Record<Part, string | null>> = $derived({
    chords: this.chosenChords.replaced ? soundNotice(this.chordSound.name) : null,
    arp: this.chosenArp.replaced ? soundNotice(this.arpSound.name) : null,
    bass: this.chosenBass.replaced ? soundNotice(this.bassSound.name) : null,
    drums: this.chosenDrums.replaced ? soundNotice(this.chosenDrums.sound.name) : null,
  });
  /** The chords voiced once: the chord part plays them and the arpeggiator is built on them. */
  readonly voicings = $derived(voicingsOf(this.chords, this.chordPart, this.chordSound));
  /** What the parts that are on play: the one sequence the player loops and every view reads. */
  readonly sequence = $derived(this.arrange());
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
  private readonly save: (state: SavedState) => void;
  readonly catalogue: SoundCatalogue;
  readonly random: Random;

  constructor(
    initial: SavedState,
    save: (state: SavedState) => void,
    catalogue: SoundCatalogue,
    random: Random,
  ) {
    this.catalogue = catalogue;
    this.session = transitions.sessionFrom(initial);
    this.save = save;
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
    const keep = this.chosenChords.replaced ? { sound: this.chordSound.id } : {};

    return this.apply(transitions.setChordPart(this.session, { ...keep, ...change }));
  }

  setArp(change: Partial<ArpPartSettings>): boolean {
    const keep = this.chosenArp.replaced ? { sound: this.arpSound.id } : {};

    return this.apply(transitions.setArp(this.session, { ...keep, ...change }));
  }

  setBass(change: Partial<BassPartSettings>): boolean {
    const keep = this.chosenBass.replaced ? { sound: this.bassSound.id } : {};

    return this.apply(transitions.setBass(this.session, { ...keep, ...change }));
  }

  setDrums(change: Partial<DrumPartSettings>): boolean {
    const keep = this.chosenDrums.replaced ? { sound: this.chosenDrums.sound.id } : {};

    return this.apply(transitions.setDrums(this.session, { ...keep, ...change }));
  }

  setLevel(part: Part, level: Level): boolean {
    return this.apply(transitions.setLevel(this.session, part, level));
  }

  setShape(part: PitchedPart, shape: Shape): boolean {
    return this.apply(transitions.setShape(this.session, part, shape));
  }

  setTonic(tonic: PitchClass): boolean {
    return this.apply(transitions.setTonic(this.session, tonic));
  }

  setScale(scale: ScaleName): boolean {
    return this.apply(transitions.setScale(this.session, scale));
  }

  setMeter(meter: Meter): boolean {
    return this.apply(transitions.setMeter(this.session, meter));
  }

  setTempo(tempo: Bpm): boolean {
    return this.apply(transitions.setTempo(this.session, tempo));
  }

  setChordKind(kind: ChordKind): boolean {
    return this.apply(transitions.setChordKind(this.session, kind));
  }

  setKeyboardOpen(open: boolean): boolean {
    return this.apply(transitions.setKeyboardOpen(this.session, open));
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

  private choose(part: Part, saved: SoundId | null) {
    return chooseSound(this.catalogue, part, saved);
  }

  private arrange() {
    return sequenceOf({
      key: this.key,
      chords: this.chords,
      voicings: this.voicings,
      meter: this.meter,
      parts: this.partSettings,
      sounds: this.soundOf,
    });
  }

  /** Applies the next session and saves it when the saved state changed; says whether it did. */
  private apply(next: Session): boolean {
    const changed = next.saved !== this.session.saved;

    this.session = next;

    if (changed) this.save(next.saved);

    return changed;
  }
}
