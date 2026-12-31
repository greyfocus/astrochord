/**
 * The session as runes, saved when it changes the saved state, and the changes of the loop's own
 * settings: key, meter, tempo, swing and what else is no part's and no chord's.
 */
import type { Swing } from '$core/swing';
import type { ChordKind, PitchClass, ScaleName } from '$core/theory';
import type { Bpm, Meter } from '$core/time';
import { DEFAULT_STATE } from '$state/saved';
import type { SavedState } from '$state/saved';
import * as transitions from '$state/session';
import type { Session } from '$state/session';

export class StudioSettings {
  session: Session = $state.raw(transitions.sessionFrom(DEFAULT_STATE));
  private readonly save: (state: SavedState) => void;

  constructor(initial: SavedState, save: (state: SavedState) => void) {
    this.session = transitions.sessionFrom(initial);
    this.save = save;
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

  setSwing(swing: Swing): boolean {
    return this.apply(transitions.setSwing(this.session, swing));
  }

  setChordKind(kind: ChordKind): boolean {
    return this.apply(transitions.setChordKind(this.session, kind));
  }

  setKeyboardOpen(open: boolean): boolean {
    return this.apply(transitions.setKeyboardOpen(this.session, open));
  }

  /** Applies the next session and saves it when the saved state changed; says whether it did. */
  protected apply(next: Session): boolean {
    const changed = next.saved !== this.session.saved;

    this.session = next;

    if (changed) this.save(next.saved);

    return changed;
  }
}
