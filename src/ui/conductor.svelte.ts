import { PARTS, arrangePair, arrangePreview } from '$core/arrangement';
import type { Part, PositionMap } from '$core/arrangement';
import type { Chord, ChordRef } from '$core/harmony';
import type { Shape, SoundInfo } from '$core/sound';
import { stepsPerBar } from '$core/time';
import type { Position } from '$core/time';
import type { VoicedNote } from '$core/voicing';
import { followInsert } from '$state/progression';

import type { AudioLink, AudioRig } from './audio-link.svelte.js';
import { LoopSwap } from './loop-swap.js';
import { SoundLoader } from './sound-loader.js';
import type { Studio } from './studio.svelte.js';

/** A tapped or inserted chord as it will sound in the loop, with the sound and shape it is struck in. */
interface Preview {
  readonly notes: readonly VoicedNote[];
  readonly sound: SoundInfo;
  readonly shape: Shape;
}

/**
 * Keeps the player in step with the studio: taps and inserts with their previews, pairs
 * heard on their own, play and stop, and every change.
 */
export class Conductor {
  playing = $state(false);
  currentBar: number | null = $state(null);
  /** The loop position sounding now, with its fraction; null unless playing. */
  position: Position | null = $state.raw(null);
  private readonly link: AudioLink;
  private readonly studio: Studio;
  private readonly sounds: SoundLoader;
  /** Each kind of request waits for its sounds; only the latest of each, and none overtaken, goes on. */
  private latestTap = 0;
  private latestPlay = 0;
  private latestPair = 0;
  private readonly loop: LoopSwap;
  /** A pair was handed to the player and may still sound. */
  private pairSounding = false;

  constructor(link: AudioLink, studio: Studio) {
    this.link = link;
    this.studio = studio;
    this.sounds = new SoundLoader(link, () => studio.sequence);
    this.loop = new LoopSwap(studio, this.sounds, {
      handedOver: (rig) => {
        this.refreshPlaying(rig.player.isPlaying());
      },
      failed: (rig) => {
        this.stopPlayer(rig);
      },
    });
  }

  /** Adds a chord to a progression with room for it, and previews it. */
  tap(chord: Chord): void {
    const pending = this.link.get();

    this.studio.add(chord.ref);
    this.previewChange(pending, this.studio.progression.length - 1);
  }

  /** Plays a chord on its own, adding nothing: a tap on a full progression. */
  hearChord(chord: Chord): void {
    const pending = this.link.get();
    const preview = this.asChordPart(this.studio.tapVoicing(chord));

    this.latestTap += 1;
    this.latestPair += 1;

    const ticket = this.latestTap;

    void pending.then(async (rig) => {
      if (rig === null) return;

      const ready = await this.sounds.soundLoaded(rig, preview.sound);

      if (ready && ticket === this.latestTap && rig === this.link.rig) this.preview(rig, preview);
    });
  }

  /** Inserts a chord after the explored one, moves the playhead with its bar and previews it. */
  insert(ref: ChordRef): void {
    // Asked for first: iOS unlocks audio only inside the tap's handler.
    const pending = this.link.get();
    const index = this.studio.insertAfterExplored(ref);

    if (index === null) return;

    this.arrangementChanged(followInsert(index, this.studio.settings.meter));
    this.previewChange(pending, index);
  }

  /**
   * Stops the loop and strikes the explored chord, then `to`, half a bar each. Returns the
   * two voicings handed over (empty when nothing is explored), so what is shown is what plays.
   */
  hearPair(to: Chord): readonly (readonly VoicedNote[])[] {
    const pending = this.link.get();
    const voicings = this.studio.pairVoicings(to);
    const [first, second] = voicings;

    if (first === undefined || second === undefined) return voicings;

    const sound = this.studio.chordSound;
    const shape = this.studio.parts.shapes.chords;
    const pair = arrangePair({ first, second, sound, meter: this.studio.settings.meter });

    // A Play, tap or insert still waiting for its sounds neither starts over the pair nor stops it.
    this.latestPlay += 1;
    this.latestTap += 1;
    this.latestPair += 1;

    const ticket = this.latestPair;

    void pending.then(async (rig) => {
      if (rig === null) return;

      const ready = await this.sounds.soundLoaded(rig, sound);

      if (!ready || ticket !== this.latestPair || rig !== this.link.rig) return;

      this.stopPlayer(rig);
      rig.player.preview(pair, this.studio.settings.tempo, shape);
      this.pairSounding = true;
    });

    return voicings;
  }

  toggle(): void {
    const pending = this.link.get();

    this.latestPlay += 1;

    const ticket = this.latestPlay;
    const playingRig = this.link.rig;

    if (playingRig?.player.isPlaying() === true) {
      this.stopPlayer(playingRig);

      return;
    }

    this.latestPair += 1;
    void pending.then(async (rig) => {
      if (rig === null) return;

      const ready = await this.sounds.loaded(rig);

      // A rig dropped as dead while its sounds loaded must not start playing.
      if (!ready || ticket !== this.latestPlay || rig !== this.link.rig) return;

      this.stopPair(rig);
      // A loop still to be replaced is let go here, not on Stop: only a Play starts the player
      // again, and the replacement's load ending later must not start this one over.
      this.loop.drop();
      // Here, so that a rig connected just now has them before its first note.
      PARTS.forEach((part) => {
        rig.player.setLevel(part, this.studio.parts.levels[part]);
      });
      rig.player.setShapes(this.studio.parts.shapes);
      this.loop.keep();
      const { sequence, settings } = this.studio;

      rig.player.play(sequence, settings.tempo, settings.swing);
      this.refreshPlaying(rig.player.isPlaying());
    });
  }

  /** The chords or the key changed: swap the loop, and let a Play still waiting go. */
  arrangementChanged(follow?: PositionMap): void {
    if (this.studio.progression.length === 0) this.latestPlay += 1;

    const rig = this.link.rig;

    if (rig === null) return;

    this.loop.swap(rig, follow);
    this.refreshPlaying(rig.player.isPlaying());
  }

  /** The whole loop was replaced, tempo and all: it starts from its first bar once its sounds are ready. */
  loopReplaced(): void {
    // A tapped chord or a pair still waiting for its sound neither strikes nor stops the new loop.
    this.latestTap += 1;
    this.latestPair += 1;

    if (this.studio.progression.length === 0) this.latestPlay += 1;

    const rig = this.link.rig;

    if (rig === null) return;

    this.loop.replace(rig);
    this.refreshPlaying(rig.player.isPlaying());
  }

  /** A part's settings changed: load what it now needs, then swap the loop where it stands. */
  partsChanged(): void {
    const rig = this.link.rig;

    if (rig === null) return;

    this.loop.swap(rig);
  }

  /** A level needs no new sequence: it goes to the part's channel, sounding notes included. */
  levelChanged(part: Part): void {
    this.link.rig?.player.setLevel(part, this.studio.parts.levels[part]);
  }

  /** A shape needs no new sequence: the part's next notes have it. */
  shapesChanged(): void {
    // A waiting loop brings its shapes with it; the old one keeps its own until then.
    if (this.loop.pending) return;

    this.link.rig?.player.setShapes(this.studio.parts.shapes);
  }

  tempoChanged(): void {
    // A waiting loop brings its tempo with it; the old one keeps its own until then.
    if (this.loop.pending) return;

    this.link.rig?.player.setTempo(this.studio.settings.tempo);
  }

  /** Reads the playhead; called every frame while playing. */
  poll(): void {
    const player = this.link.rig?.player;
    // The views already show a waiting loop, so the old one's place is not theirs.
    const position = this.loop.pending ? null : (player?.currentPosition() ?? null);

    // One clock read, so the bar and the position cannot fall either side of a bar line.
    this.currentBar =
      position === null ? null : Math.floor(position / stepsPerBar(this.studio.settings.meter));
    this.position = position;
    this.refreshPlaying(player?.isPlaying() ?? false);
  }

  /** Keeps `playing`, `currentBar` and `position` together: none is shown once playing ends. */
  private refreshPlaying(playing: boolean): void {
    this.playing = playing;

    if (!playing) {
      this.currentBar = null;
      this.position = null;
    }
  }

  /**
   * The progression changed by a tap or an insert: once the sounds load, swap the loop,
   * then, unless a later request took over, preview chord `index` as the loop voices it.
   */
  private previewChange(pending: Promise<AudioRig | null>, index: number): void {
    this.latestTap += 1;
    this.latestPair += 1;

    const ticket = this.latestTap;
    // Read now: the progression may change while the sounds load.
    const preview = this.previewOf(index);

    void pending.then(async (rig) => {
      if (rig === null) return;

      let ready = await this.sounds.loaded(rig, preview?.sound);

      // A tap something overtook no longer needs its own sound: the loop's sounds decide.
      if (!ready && ticket !== this.latestTap) ready = await this.sounds.loaded(rig);

      if (rig !== this.link.rig) return;

      if (!ready) {
        this.stopPlayer(rig);

        return;
      }

      // setSequence cancels notes not yet started, so it comes before the preview.
      this.loop.swap(rig);

      if (ticket === this.latestTap && preview !== null) this.preview(rig, preview);

      this.refreshPlaying(rig.player.isPlaying());
    });
  }

  /** Chord `index` of the progression, as the loop voices it. */
  private previewOf(index: number): Preview | null {
    const notes = this.studio.voicings[index];

    return notes === undefined ? null : this.asChordPart(notes);
  }

  /** These notes as the chord part sounds them now. */
  private asChordPart(notes: readonly VoicedNote[]): Preview {
    return { notes, sound: this.studio.chordSound, shape: this.studio.parts.shapes.chords };
  }

  private preview(rig: AudioRig, { notes, sound, shape }: Preview): void {
    const { meter, tempo } = this.studio.settings;

    // A pair's second chord must not land over the preview.
    this.stopPair(rig);
    rig.player.preview(arrangePreview({ notes, sound, meter }), tempo, shape);
  }

  /** Silences a pair that may still sound; a running loop was started after it, which already did. */
  private stopPair(rig: AudioRig): void {
    if (!this.pairSounding) return;

    this.pairSounding = false;

    if (!rig.player.isPlaying()) rig.player.stop();
  }

  /**
   * Stops and releases whatever sounds, a loop or a pair alike: before a pair is heard
   * alone, and when a load failed, since the loop could no longer show what it plays.
   */
  private stopPlayer(rig: AudioRig): void {
    rig.player.stop();
    this.pairSounding = false;
    this.refreshPlaying(rig.player.isPlaying());
  }
}
