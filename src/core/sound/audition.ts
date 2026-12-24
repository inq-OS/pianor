/**
 * What a character plays when a grown-up turns its dials (ft_1_82 rule 3): alone, the same few chords of one tune with the
 * same luck every time, so what is heard differs by the dials and by little else. Pure.
 */
import type { Dials } from '../character/nature';
import { mulberry32 } from '../random';
import type { Tune } from './music';
import { phraseSeconds, planVoices, startVoices, type Hum, type SceneVoice, type VoiceTurn } from './sceneVoices';

/**
 * `AX-3 provisional:` how many phrases are heard, over which tune and with what luck: one where every dial turned from end to
 * end does what it says and most steps of a dial change a note, for every character who hums; a new one may need another (the
 * test says so). A step that changes none (`soundsAlike`) is said on the page: a phrase of a tune takes a dial's next value
 * only here and there.
 */
export const AUDITION = { phrases: 3, tune: 'easy-afternoon', seed: 10 } as const;

export interface AuditionPlan {
  /** The tune for the piano, begun at the chord the first phrase is played over. */
  readonly tune: Tune;
  readonly turns: readonly VoiceTurn[];
  /** How long each chord lasts, and the whole, in seconds. */
  readonly chordSeconds: number;
  readonly seconds: number;
}

/** The phrases of `voice` by `dials` over `tune`, the first beginning with the chord at 0 s. */
export function planAudition(tune: Tune, voice: SceneVoice, dials: Dials, hum: Hum): AuditionPlan {
  const state = startVoices();
  const chordSeconds = phraseSeconds(tune);
  // a tune's first chord is the piano's alone, so the phrases begin with the second
  const turns = Array.from({ length: AUDITION.phrases }, (_, i) =>
    // each phrase has luck of its own: one that needs more tries does not change the next
    planVoices(tune, i + 1, i * chordSeconds, [voice.character], [voice], state, mulberry32(AUDITION.seed + i * 100), { hum, dials }).turn);
  const [first, ...rest] = tune.chords;
  return { tune: { ...tune, chords: [...rest, first!] }, turns: turns.filter((turn) => turn !== null), chordSeconds, seconds: AUDITION.phrases * chordSeconds };
}

/** Whether nothing at all is heard to change between two settings of the dials. */
export function soundsAlike(tune: Tune, voice: SceneVoice, a: Dials, b: Dials, hum: Hum): boolean {
  const heard = (dials: Dials) => JSON.stringify(planAudition(tune, voice, dials, hum).turns.map((turn) => turn.notes));
  return heard(a) === heard(b);
}
