/**
 * A part's own five keys (ft_1_30 rule 3): a part that lies within five neighbouring white keys is played from one place,
 * one finger to a white key, as method books teach G, D or F position. The level's hand position names only the C keys, so
 * for any other place it would name half the notes by a hand that lies elsewhere. Pure.
 */
import { FINGERS, type Finger, type FingerHand } from './costs.ts';
import { bestFingering } from './search.ts';
import { handSlices, type HandNote } from './slices.ts';

/** A note with the white key it is written on (`diatonicIndex`), so F and F sharp lie under the same finger. */
export interface PlacedNote extends HandNote {
  whiteKey: number;
}

/** The finger that lies over a white key when the thumb lies over `thumb`, or undefined outside the hand's five keys. */
export function fingerAt(hand: FingerHand, thumb: number, whiteKey: number): Finger | undefined {
  return FINGERS[hand === 'RH' ? whiteKey - thumb : thumb - whiteKey];
}

/**
 * The finger each note is preferred on. The level's position (`preferred`) stands when it names every note, when it names
 * none (no table), and when the part is wider than five white keys. Else the five-key place that costs the hand least, and of two that cost
 * the same the one that keeps more of the level's fingers.
 */
export function placedPreferences(hand: FingerHand, notes: readonly PlacedNote[]): (Finger | undefined)[] {
  const level = notes.map((n) => n.preferred);
  if (level.every((f) => f !== undefined) || level.every((f) => f === undefined)) return level;
  const low = Math.min(...notes.map((n) => n.whiteKey));
  const high = Math.max(...notes.map((n) => n.whiteKey));
  const reach = FINGERS.length - 1;
  if (high - low > reach) return level;
  const [from, to] = hand === 'RH' ? [high - reach, low] : [high, low + reach];
  let best: { fingers: (Finger | undefined)[]; cost: number; kept: number } | null = null;
  for (let thumb = from; thumb <= to; thumb++) {
    const fingers = notes.map((n) => fingerAt(hand, thumb, n.whiteKey));
    const { cost } = bestFingering(hand, handSlices(notes.map((n, i) => ({ ...n, preferred: fingers[i] }))).slices);
    const kept = fingers.filter((f, i) => f === level[i]).length;
    if (best === null || cost < best.cost || (cost === best.cost && kept > best.kept)) best = { fingers, cost, kept };
  }
  return best?.fingers ?? level;
}
