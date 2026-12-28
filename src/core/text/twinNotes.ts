/**
 * What tells pieces of one title apart in a list that names each piece (ft_1_80 rule 10): the drawers of all pieces and the
 * teacher's lists. Pure.
 */
import { complexityOf } from '../properties/complexity';
import { clipToWidth } from './clip';
import { t } from './strings';

export interface Titled {
  readonly id: string;
  /** The title as shown. */
  readonly title: string;
  /** Difficulty in points, null when not known. */
  readonly points: number | null;
  readonly bars: number;
  readonly notes: number;
}

/**
 * A note for each piece whose title another one has: the first of its bars, its grade and its notes that differs for
 * all of them, else its number in the list. The bars come first as they take the least room beside a title.
 */
export function twinNotes(pieces: readonly Titled[]): Map<string, string> {
  const titles = new Map<string, Titled[]>();
  for (const piece of pieces) {
    const same = titles.get(piece.title);
    if (same) same.push(piece);
    else titles.set(piece.title, [piece]);
  }
  const notes = new Map<string, string>();
  for (const twins of titles.values()) {
    if (twins.length < 2) continue;
    const ways = [
      twins.map((p) => t('practice.versionBars', { n: p.bars })),
      twins.map((p) => (p.points === null ? '' : t(`grade.${complexityOf(p.points).grade}`))),
      twins.map((p) => t('practice.versionNotes', { n: p.notes })),
      twins.map((_, i) => String(i + 1)),
    ];
    const told = ways.find((way) => new Set(way).size === twins.length && !way.includes(''))!;
    twins.forEach((p, i) => notes.set(p.id, told[i]!));
  }
  return notes;
}

/** The title and its note in `room`: the title is cut first, as the note, or with none the number the title ends in, is what tells the piece from its like. */
export function titleWithNote(title: string, note: string | undefined, room: number, measure: (text: string) => number): string {
  if (note === undefined) {
    // two studies of one book differ in the number at the end alone: it stays, the words before it are cut
    const number = measure(title) > room ? /^(.+?),? ((?:No\. ?)?\d+[a-z]?)$/.exec(title) : null;
    const head = number ? clipToWidth(number[1]!, room - measure(` ${number[2]!}`), measure) : '';
    return head === '' ? clipToWidth(title, room, measure) : `${head} ${number![2]!}`;
  }
  const tail = `, ${note}`;
  if (measure(title + tail) <= room) return title + tail;
  return `${clipToWidth(title, room - measure(` ${note}`), measure)} ${note}`.trimStart();
}
