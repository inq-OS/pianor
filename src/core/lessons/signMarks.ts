/**
 * The marks of a lesson's staff that name how a phrase is played and built (ft_1_39 slice 4): a slur's joined notes and the
 * lift after them, a sign on a note, bars played twice and their endings, a motif that comes back, a phrase; and whether the
 * staff's notes are what such a mark says. Pure: no DOM, no engine.
 */
import { noteName, type Spelling } from '../chart/pitch';
import type { Dynamic } from '../chart/dynamics';
import type { StaffWriting } from './parts';
import { beatsInBar, startBars, type StaffSign } from './phrase';

/** Each loudness by its name in a mark. */
export const LOUDNESS_MARKS = { pianissimo: 'pp', piano: 'p', mezzoPiano: 'mp', mezzoForte: 'mf', forte: 'f', fortissimo: 'ff' } as const satisfies Readonly<Record<string, Dynamic>>;
export const SIGN_KINDS = ['legato', 'lift', 'staccato', 'accent', 'fermata', 'pianissimo', 'piano', 'mezzoPiano', 'mezzoForte', 'forte', 'fortissimo', 'twice', 'firstTime', 'secondTime', 'motifAgain', 'phrase'] as const;
export type SignKind = (typeof SIGN_KINDS)[number];
export const isSignMark = (kind: string): kind is SignKind => (SIGN_KINDS as readonly string[]).includes(kind);

/** The sign each mark of a single note names. */
const signNamed = (kind: SignKind): StaffSign | null => (kind === 'staccato' || kind === 'accent' || kind === 'fermata' ? kind : kind in LOUDNESS_MARKS ? LOUDNESS_MARKS[kind as keyof typeof LOUDNESS_MARKS] : null);

/** Whether the notes from `from` to `to` are what the mark says of them. */
export function signMarkRight(kind: SignKind, from: number, to: number, written: readonly Spelling[], staff: StaffWriting): boolean {
  const { slurs = [], signs = [], repeats = [], beats } = staff, sign = signNamed(kind);
  if (sign) return from === to && signs.some(([at, s]) => at === from && s === sign);
  if (kind === 'legato') return slurs.some((slur) => slur[0] === from && slur[1] === to);
  if (kind === 'lift') return from === to && to < written.length - 1 && slurs.some((slur) => slur[1] === to);
  if (kind === 'motifAgain') {
    const count = to - from + 1;
    return from >= count && written.slice(from, to + 1).every((note, i) => noteName(note) === noteName(written[i]!) && beats?.[from + i] === beats?.[i]);
  }
  const lengths = beats ?? written.map(() => 1), longest = Math.max(...lengths.slice(from, to + 1));
  // a phrase comes to rest: its last note is its longest
  if (kind === 'phrase') return to > from && lengths[to] === longest && lengths.slice(from, to).every((length) => length < longest);
  const bars = startBars(lengths, beatsInBar(staff.measure)), whole = (first: number, last: number) => bars.indexOf(first) === from && bars.lastIndexOf(last) === to;
  return repeats.some((r) => (kind === 'twice' ? whole(r.from, r.endings ? r.to - 1 : r.to) : r.endings === true && (kind === 'firstTime' ? whole(r.to, r.to) : whole(r.to + 1, r.to + 1))));
}
