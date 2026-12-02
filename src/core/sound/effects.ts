/**
 * Sound effects (ft_1_42): a few short figures on the game's own piano for what happens in the room, the carrier at the
 * door, the prize, the telephone, a cash-in answered. Pure: the figures as data, which changes of the errand book call for
 * one, and how hard they are played.
 */
import type { ErrandBook } from '../errands/errands';
import { carrierCall } from '../errands/visit';
import type { AmbienceVolume } from './ambience';

export type EffectId = 'carrierArrives' | 'prize' | 'phoneRings' | 'cashInPaid' | 'cashInDeclined';

/** One note of a figure: when it starts (s from the figure's start), the key, how hard (0 to 1) and how long it is held (s). */
export interface EffectNote {
  at: number;
  midi: number;
  velocity: number;
  held: number;
}

const trill = (start: number): EffectNote[] => Array.from({ length: 8 }, (_, i) => ({ at: start + i * 0.07, midi: i % 2 ? 79 : 76, velocity: 0.3, held: 0.1 }));

/** The figures the maintainer picked from the first round of previews. AX-3 provisional: the notes and their weights. TODO(architect, R2) in ft_1_42 */
export const EFFECTS: Readonly<Record<EffectId, readonly EffectNote[]>> = {
  // a knock: two taps on G, then the C above
  carrierArrives: [{ at: 0, midi: 67, velocity: 0.4, held: 0.2 }, { at: 0.18, midi: 67, velocity: 0.35, held: 0.2 }, { at: 0.36, midi: 72, velocity: 0.5, held: 1 }],
  // a quick sparkle up a C major arpeggio to the top E, the low C under the last note
  prize: [
    { at: 0, midi: 72, velocity: 0.4, held: 0.3 }, { at: 0.09, midi: 76, velocity: 0.4, held: 0.3 }, { at: 0.18, midi: 79, velocity: 0.45, held: 0.3 },
    { at: 0.27, midi: 84, velocity: 0.5, held: 0.3 }, { at: 0.36, midi: 88, velocity: 0.5, held: 1.5 }, { at: 0.36, midi: 72, velocity: 0.3, held: 1.5 },
  ],
  // an old bell telephone: two short bursts of a trill
  phoneRings: [...trill(0), ...trill(0.9)],
  // a step up that comes to rest
  cashInPaid: [{ at: 0, midi: 67, velocity: 0.45, held: 0.4 }, { at: 0.2, midi: 72, velocity: 0.5, held: 1.2 }, { at: 0.2, midi: 64, velocity: 0.35, held: 1.2 }],
  // a soft fall, no harsher than that (AX-2: no punishment)
  cashInDeclined: [{ at: 0, midi: 67, velocity: 0.35, held: 0.5 }, { at: 0.3, midi: 63, velocity: 0.3, held: 1.2 }],
};

/** How long figure `id` lasts, in seconds, to its last note's end. */
export function effectSeconds(id: EffectId): number {
  return Math.max(...EFFECTS[id].map((n) => n.at + n.held));
}

/** The player's step for the effects: 0 off, then three steps, as the place sounds and the music. */
export type EffectsVolume = AmbienceVolume;
/** AX-3 provisional: the middle step. */
export const DEFAULT_EFFECTS_VOLUME: EffectsVolume = 2;
const VOLUME_SHARE: readonly number[] = [0, 0.5, 0.75, 1];

/** The MIDI velocity (1 to 127) note `note` is played at on the player's step `volume`; 0 when the effects are off. */
export function effectVelocity(note: EffectNote, volume: EffectsVolume): number {
  if (volume === 0) return 0;
  return Math.max(1, Math.min(127, Math.round(note.velocity * VOLUME_SHARE[volume]! * 127)));
}

/**
 * The effects a new read of the errand book calls for, for player `player`: the carrier at the door when one has come
 * since the last read, and each of the player's cash-ins that was asked and now is paid or declined (gone). `before` null
 * (the first read of a visit) calls for none, so entering the room never knocks.
 */
export function errandCues(before: ErrandBook | null, after: ErrandBook, player: string): EffectId[] {
  if (!before) return [];
  const cues: EffectId[] = [];
  if (carrierCall(before, player) === null && carrierCall(after, player) !== null) cues.push('carrierArrives');
  for (const ask of before.cashIns) {
    if (ask.player !== player || ask.state !== 'asked') continue;
    const now = after.cashIns.find((c) => c.id === ask.id);
    if (!now) cues.push('cashInDeclined');
    else if (now.state === 'paid') cues.push('cashInPaid');
  }
  return cues;
}
