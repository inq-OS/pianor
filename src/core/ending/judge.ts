/** What a key played for a missing note of a stopped tune is (ft_1_75 rules 4 and 5). Pure. */
import { keyAlters } from '../chart/key.ts';
import { diatonicIndex, isBlackKey, midiToSpelling, spellingToMidi, type Spelling } from '../chart/pitch.ts';
import { keyNote } from '../variation/index.ts';
import { beforeEnd, fifthsAt, openPlaces, tooOften, type EndingRound } from './round.ts';

/** A right key, as the note it writes; or a wrong one: outside the tune's key, with the sign the key has there (its sharp or flat for a white key, a natural for a black one), or the way and the letters to the nearest right place, or one that would stand a third time running, where any other way is right. */
export type EndingAnswer =
  | { readonly right: true; readonly spelling: Spelling }
  | { readonly right: false; readonly miss: 'outside'; readonly alter: number }
  | { readonly right: false; readonly miss: 'away'; readonly up: boolean; readonly letters: number }
  | { readonly right: false; readonly miss: 'again' };

/** The answer `played` is after the `placed` notes. Of two right places equally near a wrong key, the arrow points to the one nearer the note before. */
export function endingAnswer(round: EndingRound, placed: readonly Spelling[], played: number): EndingAnswer {
  const spelling = keySpelling(fifthsAt(round.written), played);
  if (!spelling) return { right: false, miss: 'outside', alter: isBlackKey(played) ? 0 : keyAlters(fifthsAt(round.written))[midiToSpelling(played).step] };
  const own = diatonicIndex(spelling), places = openPlaces(round, placed);
  if (places.includes(own)) return { right: true, spelling };
  if (tooOften(round, placed, own)) return { right: false, miss: 'again' };
  const before = diatonicIndex(placed.at(-1) ?? beforeEnd(round).spelling);
  const nearest = [...places].sort((a, b) => Math.abs(a - own) - Math.abs(b - own) || Math.abs(a - before) - Math.abs(b - before))[0]!;
  return { right: false, miss: 'away', up: nearest > own, letters: Math.abs(nearest - own) };
}

/** The key's own note on a piano key, or null where it has none there. */
function keySpelling(fifths: number, midi: number): Spelling | null {
  const near = Math.floor((midi / 12 - 1) * 7);
  for (let i = near - 2; i <= near + 2; i++) if (spellingToMidi(keyNote(fifths, i)) === midi) return keyNote(fifths, i);
  return null;
}
