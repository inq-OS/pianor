/**
 * What is written on and over notes that move (ft_1_02g.AC7, AC8): the slurs, octave lines and wedges that go with them, the
 * marks of a chord they leave or join, and the ties. Nothing written for a note that stays changes, and no line goes without a
 * word: a move that cannot keep one is refused. Pure.
 */
import { lineBetween, lineSpan, onsetsBetween, withOctaves, withWedges, type HandLine } from './handLines';
import { refKey, refOf, withMarks, withSlurs, type EditorHand, type EditorNote, type EditorPiece, type NoteRef, type Refusal, type SlurOnset } from './model';
import { onsetTick, slurProblem } from './slurRules';
import { tieTargetOf } from './ties';

/** A move: the notes that move (`refKey`s), and the first and the last note each is written as after it. */
export interface Move {
  held: ReadonlySet<string>;
  first: (note: EditorNote) => EditorNote;
  last: (note: EditorNote) => EditorNote;
}
type Refused = { ok: false; reason: Refusal; at: NoteRef[] };
type Line = Pick<HandLine, 'hand' | 'from' | 'to'>;
/** A line that moves, before and after, and the onsets it was over. */
interface MovedLine<L extends Line> { was: L; now: L; over: ReadonlySet<number> }
export interface MovedLines {
  slurs: MovedLine<NonNullable<EditorPiece['slurs']>[number]>[];
  octaves: MovedLine<NonNullable<EditorPiece['octaves']>[number]>[];
  wedges: MovedLine<NonNullable<EditorPiece['wedges']>[number]>[];
}

/** The lines that move: whole when all they are over does; else, in a hand that keeps its notes, the end whose notes do. */
export function movedLines(piece: EditorPiece, move: Move): MovedLines {
  const of = <L extends Line>(lines: readonly L[] | undefined): MovedLine<L>[] => (lines ?? []).flatMap((was) => {
    const onsets = onsetsBetween(piece, was.hand, ...lineSpan(piece, was));
    const to = (at: SlurOnset, end: 'first' | 'last'): { hand: EditorHand; at: SlurOnset } | null => {
      const chord = piece.notes.filter((n) => n.hand === was.hand && n.bar === at.bar && n.start === at.start);
      if (chord.length === 0 || !chord.every((n) => move.held.has(refKey(n)))) return null;
      const { hand, bar, start } = move[end](chord[0]!);
      return { hand, at: { bar, start } };
    };
    const whole = onsets.length > 0 && onsets.every((o) => to(o, 'first'));
    const ends = [to(was.from, 'first'), to(was.to, 'last')].map((end) => (end && (whole || end.hand === was.hand) ? end : null));
    if (!ends[0] && !ends[1]) return [];
    const now = { ...was, hand: whole ? ends[0]!.hand : was.hand, from: ends[0]?.at ?? was.from, to: ends[1]?.at ?? was.to };
    // one that starts and ends where it did is left as it is
    if (now.hand === was.hand && lineSpan(piece, now).every((tick, i) => tick === lineSpan(piece, was)[i])) return [];
    return [{ was, now, over: new Set(onsets.map((o) => o.tick)) }];
  });
  return { slurs: of(piece.slurs), octaves: of(piece.octaves), wedges: of(piece.wedges) };
}

/** The piece without the lines that move. */
export function withoutLines(piece: EditorPiece, { slurs, octaves, wedges }: MovedLines): EditorPiece {
  const stay = <L extends Line>(all: readonly L[] | undefined, gone: readonly MovedLine<L>[]) => (all ?? []).filter((l) => !gone.some(({ was }) => was === l));
  let next = piece;
  if (slurs.length > 0) next = withSlurs(next, stay(piece.slurs, slurs));
  if (octaves.length > 0) next = withOctaves(next, stay(piece.octaves, octaves));
  if (wedges.length > 0) next = withWedges(next, stay(piece.wedges, wedges));
  return next;
}

/** The lines that moved put over `after`; refused where one would go over a note that stays and was not under it, or over another line. */
export function putLines(before: EditorPiece, after: EditorPiece, moved: ReadonlySet<string>, lines: MovedLines): EditorPiece | Refused {
  const under = (piece: EditorPiece, line: Line): NoteRef[] => {
    const [from, to] = lineSpan(piece, line);
    return piece.notes.filter((n) => n.hand === line.hand && onsetTick(piece, n) >= from && onsetTick(piece, n) <= to).map(refOf);
  };
  // a note that stays is under the line as before: none comes under it, none is left out
  const covers = ({ was, now, over }: MovedLine<Line>) => {
    const held = new Set(under(after, now).map(refKey));
    return under(after, now).some((n) => !moved.has(refKey(n)) && !over.has(onsetTick(after, n))) || under(after, was).some((n) => !moved.has(refKey(n)) && !held.has(refKey(n)));
  };
  const refuse = (reason: Refusal, was: Line): Refused => ({ ok: false, reason, at: under(before, was) });
  let next = after;
  for (const line of lines.slurs) {
    // a slur that was not written before is not looked after now
    const others = (before.slurs ?? []).filter((s) => s !== line.was);
    const written = !slurProblem({ ...before, slurs: others }, line.was);
    const problem = slurProblem(next, line.now);
    if (problem && written) return refuse(problem === 'slur-overlap' ? 'line-way' : problem, line.was);
    if (covers(line)) return refuse('line-over', line.was);
    if (!problem) next = withSlurs(next, [...(next.slurs ?? []), line.now]);
  }
  for (const kind of ['octaves', 'wedges'] as const) {
    for (const line of lines[kind]) {
      const [from, to] = lineSpan(next, line.now);
      if (from > to || covers(line)) return refuse('line-over', line.was);
      if (lineBetween(next, next[kind] ?? [], line.now.hand, from, to)) return refuse('line-way', line.was);
      next = kind === 'octaves' ? withOctaves(next, [...(next.octaves ?? []), line.now as MovedLines['octaves'][number]['now']]) : withWedges(next, [...(next.wedges ?? []), line.now as MovedLines['wedges'][number]['now']]);
    }
  }
  return next;
}

/** The note without the loudness or the word that is another's now. */
function withoutSigns<T extends Pick<EditorNote, 'dynamic' | 'word'>>(note: T, signs: { dynamic: boolean; word: boolean }): T {
  const own = { ...note };
  if (signs.dynamic) delete own.dynamic;
  if (signs.word) delete own.word;
  return own;
}

/**
 * The chords a move breaks or makes. The loudness and the word written on a chord stay with the notes that stay; notes that join
 * a chord take its loudness, its word, if it has one, and its marks; a note with a grace note or an ornament joins none, as a chord takes neither.
 */
export function settledChords(before: EditorPiece, after: EditorPiece, moved: ReadonlySet<string>, move: Move): EditorPiece | Refused {
  const place = (n: Pick<EditorNote, 'hand' | 'bar' | 'start'>) => `${n.hand}:${n.bar}:${n.start}`;
  const signed = (n: EditorNote) => n.grace !== undefined || n.ornament !== undefined;
  // the loudness and the word each note leaves to those that stay of its chord
  const left = new Map<string, Pick<EditorNote, 'dynamic' | 'word'>>(), gives = new Map<string, EditorNote>();
  const staying = new Set(before.notes.filter((n) => !move.held.has(refKey(n))).map(place));
  for (const n of before.notes) {
    if ((!n.dynamic && !n.word) || !move.held.has(refKey(n)) || !staying.has(place(n))) continue;
    left.set(place(n), { ...left.get(place(n)), ...(n.dynamic ? { dynamic: n.dynamic } : {}), ...(n.word ? { word: n.word } : {}) });
    gives.set(refKey(move.first(n)), n);
  }
  const residents = new Map<string, EditorNote[]>();
  for (const n of after.notes) if (!moved.has(refKey(n))) residents.set(place(n), [...(residents.get(place(n)) ?? []), n]);
  const notes: EditorNote[] = [];
  for (const n of after.notes) {
    const chord = residents.get(place(n));
    if (moved.has(refKey(n))) {
      if (chord && (signed(n) || (chord.length === 1 && signed(chord[0]!)))) {
        return { ok: false, reason: [n, ...chord].some((x) => x.grace) ? 'grace-chord' : 'ornament-chord', at: chord.map(refOf) };
      }
      const own = chord ? withMarks(n, chord.find((x) => x.marks)?.marks ?? []) : n, given = gives.get(refKey(n));
      notes.push(withoutSigns(own, { dynamic: !!chord || !!given?.dynamic, word: !!chord?.some((x) => x.word) || !!given?.word }));
    } else {
      // what the chord has of its own goes before what the notes that left it leave
      const given = chord![0] === n ? left.get(place(n)) : undefined;
      notes.push(given ? { ...n, ...withoutSigns(given, { dynamic: chord!.some((x) => x.dynamic), word: chord!.some((x) => x.word) }) } : n);
    }
  }
  return { ...after, notes };
}

/** The ties after a move: one whose two notes still follow each other stays, any other goes, and none begins, so no note is held on by surprise. `own` are the notes tied to the next part of the same note. */
export function settledTies(before: EditorPiece, after: EditorPiece, move: Move, own: ReadonlySet<string>): EditorPiece {
  const now = (n: EditorNote, end: 'first' | 'last') => refKey(move.held.has(refKey(n)) ? move[end](n) : n);
  const wanted = new Map(before.notes.filter((n) => n.tieNext).map((n) => {
    const target = tieTargetOf(before, n);
    return [now(n, 'last'), target ? now(target, 'first') : null];
  }));
  return { ...after, notes: after.notes.map((n) => {
    if (!n.tieNext || own.has(refKey(n))) return n;
    const next = tieTargetOf(after, n);
    if ((next ? refKey(next) : null) === wanted.get(refKey(n))) return n;
    const free = { ...n };
    delete free.tieNext;
    return free;
  }) };
}
