import { PARTS, arrangePair, arrangePreview } from '$core/arrangement';
import type { Part, PositionMap } from '$core/arrangement';
import type { Chord, ChordRef } from '$core/harmony';
import type { SoundInfo } from '$core/sound';
import { stepsPerBar } from '$core/time';
import type { Position } from '$core/time';
import type { VoicedNote } from '$core/voicing';
import { followInsert } from '$state/progression';

import type { AudioLink, AudioRig } from './audio-link.svelte.js';
import { SoundLoader } from './sound-loader.js';
import type { Studio } from './studio.svelte.js';

/** A tapped or inserted chord as it will sound in the loop, with the sound it is struck in. */
interface Preview {
  readonly notes: readonly VoicedNote[];
  readonly sound: SoundInfo;
}

/** Applies `first`, then `second`; a step either one drops stays dropped (the player then keeps its position, modulo the new length). */
function composeFollow(first?: PositionMap, second?: PositionMap): PositionMap | undefined {
  if (first === undefined || second === undefined) return first ?? second;

  return (step) => {
    const moved = first(step);

    return moved === null ? null : second(moved);
  };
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
  private swapTicket = 0;
  private queuedFollow: PositionMap | undefined;
  /** A pair was handed to the player and may still sound. */
  private pairSounding = false;

  constructor(link: AudioLink, studio: Studio) {
    this.link = link;
    this.studio = studio;
    this.sounds = new SoundLoader(link, () => studio.sequence);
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
    const preview = { notes: this.studio.tapVoicing(chord), sound: this.studio.chordSound };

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
      rig.player.preview(pair, this.studio.settings.tempo);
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
      // Here, so that a rig connected just now has them before its first note.
      PARTS.forEach((part) => {
        rig.player.setLevel(part, this.studio.parts.levels[part]);
      });
      rig.player.play(this.studio.sequence, this.studio.settings.tempo);
      this.refreshPlaying(rig.player.isPlaying());
    });
  }

  /** The chords or the key changed: swap the loop, and let a Play still waiting go. */
  arrangementChanged(follow?: PositionMap): void {
    if (this.studio.progression.length === 0) this.latestPlay += 1;

    const rig = this.link.rig;

    if (rig === null) return;

    this.swap(rig, follow);
    this.refreshPlaying(rig.player.isPlaying());
  }

  /** A part's settings changed: load what it now needs, then swap the loop where it stands. */
  partsChanged(): void {
    const rig = this.link.rig;

    if (rig === null) return;

    this.swap(rig);
  }

  /** A level needs no new sequence: it goes to the part's channel, sounding notes included. */
  levelChanged(part: Part): void {
    this.link.rig?.player.setLevel(part, this.studio.parts.levels[part]);
  }

  tempoChanged(): void {
    this.link.rig?.player.setTempo(this.studio.settings.tempo);
  }

  /** Reads the playhead; called every frame while playing. */
  poll(): void {
    const player = this.link.rig?.player;
    const position = player?.currentPosition() ?? null;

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

      const ready = await this.sounds.loaded(rig, preview?.sound);

      if (rig !== this.link.rig) return;

      if (!ready) {
        this.stopPlayer(rig);

        return;
      }

      // setSequence cancels notes not yet started, so it comes before the preview.
      this.swap(rig);

      if (ticket === this.latestTap && preview !== null) this.preview(rig, preview);

      this.refreshPlaying(rig.player.isPlaying());
    });
  }

  /** Chord `index` of the progression, as the loop voices it. */
  private previewOf(index: number): Preview | null {
    const notes = this.studio.voicings[index];

    return notes === undefined ? null : { notes, sound: this.studio.chordSound };
  }

  private preview(rig: AudioRig, { notes, sound }: Preview): void {
    const { meter, tempo } = this.studio.settings;

    // A pair's second chord must not land over the preview.
    this.stopPair(rig);
    rig.player.preview(arrangePreview({ notes, sound, meter }), tempo);
  }

  /** Silences a pair that may still sound; a running loop was started after it, which already did. */
  private stopPair(rig: AudioRig): void {
    if (!this.pairSounding) return;

    this.pairSounding = false;

    if (!rig.player.isPlaying()) rig.player.stop();
  }

  /**
   * Hands a playing loop the studio's sequence. A sound still loading makes it wait
   * (the player would stop on it): one swap stays pending, the latest call finishes it,
   * and the `follow` maps queued meanwhile are composed. A failed load stops the player,
   * so nothing plays that the views do not show.
   */
  private swap(rig: AudioRig, follow?: PositionMap): void {
    this.swapTicket += 1;

    const ticket = this.swapTicket;
    const queued = composeFollow(this.queuedFollow, follow);

    this.queuedFollow = undefined;

    if (!rig.player.isPlaying()) return;

    if (this.sounds.ready(rig)) {
      rig.player.setSequence(this.studio.sequence, queued);

      return;
    }

    this.queuedFollow = queued;
    void this.sounds.loaded(rig).then((ready) => {
      if (ticket !== this.swapTicket) return;

      this.queuedFollow = undefined;
      this.finishSwap(rig, ready, queued);
    });
  }

  private finishSwap(rig: AudioRig, ready: boolean, follow: PositionMap | undefined): void {
    if (!rig.player.isPlaying()) return;

    if (ready) {
      rig.player.setSequence(this.studio.sequence, follow);
      this.refreshPlaying(rig.player.isPlaying());
    } else this.stopPlayer(rig);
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
