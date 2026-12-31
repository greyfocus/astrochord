export {
  ManualClock,
  ManualTicker,
  TEST_BASS,
  TEST_KIT,
  TEST_SOUND,
  TEST_SOUND_2,
} from './doubles';
export { FakeSoundEngine } from './fake-engine';
export type { StruckNote } from './fake-engine';
export type { PartsLoop } from './fixtures';
export {
  Am,
  C,
  EIGHTHS,
  FIRST_STEP_AT,
  G,
  handLoop,
  loop,
  loopIn,
  loopWithArp,
  pitchesOf,
  rig,
  SLOW_ARP,
  started,
  STEP,
  t,
  tap,
  THIRD_SOUND,
  tripletLoop,
} from './fixtures';
export { doubles, loopRows, mixOf, playing, rows, struckAt, struckFrom } from './struck';
export { Oracle } from './oracle';
export {
  chordsAt,
  DOWN,
  LATE,
  playingAt,
  SLOW,
  SLOW_STEP,
  spans,
  swung,
  UP,
  waiting,
} from './swing-rig';
export type { SwingRig } from './swing-rig';
export { TempoMap } from './tempo-map';
export { arranged, randomSong, redrawn } from './random-song';
export type { RandomSong } from './random-song';
