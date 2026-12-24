/**
 * The teacher's pieces from the phone (ft_Y_18 step 9): the phone page asks for a piece on a player's curriculum (with its
 * deadline and priority) or for one to be taken off; the ask waits in the home book until the game, which keeps the
 * curriculum in the browser's save, applies it and drops it from the book. The game lists in the book the pieces a teacher
 * can give, so the phone can offer them. Pure.
 * AX-3 provisional: an ask is applied whole the next time the game's room reads the book; the last ask for a piece wins.
 */
import { z } from 'zod';
import type { ErrandBook, Step } from './errands.ts';

/** At most this many pieces offered, and asks waiting at once. */
export const MAX_PIECE_CHOICES = 400;
export const MAX_ASKS = 64;

const dayString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);
const pieceId = z.string().min(1).max(120);

/** A piece the game offers the teacher (the same list as the teacher's Add on the laptop). */
export const pieceChoiceSchema = z.strictObject({ id: pieceId, title: z.string().min(1).max(80), /** The piece's bars, so the phone can mark the bars of a helper (ft_1_55). */ bars: z.exactOptional(z.int().min(1).max(999)), /** The piece's own tempo in BPM, so the phone can start a piece to practise at it (ft_Y_17.AC36). */ bpm: z.exactOptional(z.int().min(20).max(300)), /** What the staff prints at the first bar when it is not 1: a pick-up is 0. */ first: z.exactOptional(z.literal(0)) });
export type PieceChoice = z.infer<typeof pieceChoiceSchema>;

/** Why the game did not apply an ask: it lacks the piece, or the curriculum could not be read or saved. */
export const ASK_REFUSALS = ['no-piece', 'failed', 'full'] as const;
export type AskRefusal = (typeof ASK_REFUSALS)[number];

export const lessonAskSchema = z.strictObject({
  /** `a-` and 12 hex digits, made on the phone. */
  id: z.string().regex(/^a-[0-9a-f]{12}$/u),
  player: z.string().min(1).max(64),
  piece: pieceId,
  /** `set`: on the curriculum with this deadline and priority (added, or changed if already there); `remove`: off it. */
  kind: z.enum(['set', 'remove', 'helper', 'again']),
  /** An `again` ask (ft_1_55): the helper that went home, by its node id, to send once more. */
  node: z.exactOptional(z.string().min(1).max(64)),
  /** A helper ask (ft_1_55): the bars (from 1), the hand, the clean plays and the days to do it. */
  from: z.exactOptional(z.int().min(1).max(999)),
  to: z.exactOptional(z.int().min(1).max(999)),
  hand: z.exactOptional(z.enum(['left', 'right'])),
  plays: z.exactOptional(z.int().min(1).max(10)),
  days: z.exactOptional(z.int().min(1).max(14)),
  deadline: z.exactOptional(dayString),
  priority: z.exactOptional(z.int().min(1).max(10)),
  /** When the phone sent it, in milliseconds since 1970 (a number, as the week's `written`). */
  sent: z.int().min(0),
  /** Set by the game when it could not apply the ask; the phone shows it until the teacher drops it. */
  refused: z.exactOptional(z.enum(ASK_REFUSALS)),
}).refine((a) => a.kind !== 'set' || (a.deadline !== undefined && a.priority !== undefined), 'a set ask names its deadline and priority')
  .refine((a) => a.kind !== 'again' || a.node !== undefined, 'an again ask names its helper')
  .refine((a) => a.kind !== 'helper' || (a.from !== undefined && a.to !== undefined && a.plays !== undefined && a.days !== undefined && a.from <= a.to), 'a helper ask names its bars, plays and days');
export type LessonAsk = z.infer<typeof lessonAskSchema>;

export const pieceChoicesSchema = z.array(pieceChoiceSchema).max(MAX_PIECE_CHOICES);
export const lessonAsksSchema = z.array(lessonAskSchema).max(MAX_ASKS);

/** The asks the game has still to apply (not refused). */
export function waitingAsks(book: Pick<ErrandBook, 'asks'>): LessonAsk[] {
  return (book.asks ?? []).filter((a) => a.refused === undefined);
}

/**
 * The phone asks for a piece on a player's curriculum, or for one to be taken off. A newer ask for the same player and piece
 * takes the older one's place (waiting or refused). A set ask names a piece the game offers; a remove ask may name any.
 */
export function askLesson(book: ErrandBook, ask: LessonAsk): Step {
  const parsed = lessonAskSchema.safeParse(ask);
  if (!parsed.success) return { ok: false, why: 'bad-value' };
  if (!book.players.some((p) => p.id === ask.player)) return { ok: false, why: 'no-player' };
  const offered = (book.pieces ?? []).find((p) => p.id === ask.piece);
  if ((ask.kind === 'set' || ask.kind === 'helper') && !offered) return { ok: false, why: 'bad-value' };
  if (ask.kind === 'helper' && offered?.bars !== undefined && ask.to! > offered.bars) return { ok: false, why: 'bad-value' };
  // a helper ask, an again ask (by helper) and a lesson ask for the same piece are separate asks
  const kindOf = (a: LessonAsk) => (a.kind === 'helper' ? 'helper' : a.kind === 'again' ? `again:${a.node}` : 'lesson');
  const others = (book.asks ?? []).filter((a) => !(a.player === ask.player && a.piece === ask.piece && kindOf(a) === kindOf(ask)));
  if (others.length >= MAX_ASKS) return { ok: false, why: 'full' };
  return { ok: true, book: { ...book, asks: [...others, parsed.data] } };
}

/** The phone drops an ask: a refused one it has read, or a waiting one it no longer wants. */
export function dropAsk(book: ErrandBook, id: string): Step {
  const asks = book.asks ?? [];
  if (!asks.some((a) => a.id === id)) return { ok: false, why: 'no-errand' };
  return { ok: true, book: { ...book, asks: asks.filter((a) => a.id !== id) } };
}

/**
 * The part of a curriculum (`Curriculum`, A.12) an ask changes; written out here, as the Vite config imports this module
 * through the home server and its loader reads only this folder's imports.
 */
interface PiecesOf { readonly pieces: readonly { readonly piece: string; readonly deadline: string; readonly priority: number; readonly setAt?: string }[] }

/**
 * When a piece was set for its deadline, saved at `now` (ISO time): a piece new on the curriculum or with another deadline is
 * set now, so an earlier check-up does not count for it (ft_1_27.AC2); one with the same deadline keeps its time.
 */
export function deadlineSetAt(stored: { readonly deadline: string; readonly setAt?: string } | undefined, deadline: string, now: string): string | undefined {
  return stored?.deadline === deadline ? stored.setAt : now;
}

/** The curriculum with the ask applied at `now` (ISO time): a set ask keeps what the teacher set under More on the laptop. */
export function applyAsk<C extends PiecesOf>(curriculum: C, ask: LessonAsk, now: string): C {
  // a helper ask is the game's own to send (`sendHelper`), not a change of the pieces
  if (ask.kind === 'helper' || ask.kind === 'again') return curriculum;
  if (ask.kind === 'remove') return { ...curriculum, pieces: curriculum.pieces.filter((p) => p.piece !== ask.piece) };
  const deadline = ask.deadline!, priority = ask.priority!;
  const at = curriculum.pieces.findIndex((p) => p.piece === ask.piece);
  const setAt = deadlineSetAt(curriculum.pieces[at], deadline, now);
  const set = { deadline, priority, ...(setAt === undefined ? {} : { setAt }) };
  const pieces = at < 0
    ? [...curriculum.pieces, { piece: ask.piece, ...set }]
    : curriculum.pieces.map((p, i) => (i === at ? { ...p, ...set } : p));
  return { ...curriculum, pieces };
}

/** What the game did with each ask it took: applied (it leaves the book) or refused with the reason (it stays, marked). */
export interface Settled { readonly id: string; readonly refused?: AskRefusal }

export function settleAsks<T extends Pick<ErrandBook, 'asks'>>(book: T, settled: readonly Settled[]): T {
  const by = new Map(settled.map((s) => [s.id, s]));
  const asks = (book.asks ?? []).flatMap((a) => {
    const s = by.get(a.id);
    if (!s) return [a];
    return s.refused ? [{ ...a, refused: s.refused }] : [];
  });
  return { ...book, asks };
}

/** The book with the pieces the game offers; the same book when the list is unchanged, so nothing is written for nothing. */
export function withPieceChoices<T extends Pick<ErrandBook, 'pieces'>>(book: T, choices: readonly PieceChoice[]): T {
  const clean = choices.slice(0, MAX_PIECE_CHOICES).flatMap((c) => {
    const id = c.id.slice(0, 120);
    if (!id) return [];
    return [{ id, title: c.title.trim().slice(0, 80) || id.slice(0, 80), ...(c.bars === undefined ? {} : { bars: c.bars }), ...(c.bpm === undefined ? {} : { bpm: c.bpm }), ...(c.first === undefined ? {} : { first: c.first }) }];
  });
  if (JSON.stringify(clean) === JSON.stringify(book.pieces ?? [])) return book;
  return { ...book, pieces: clean };
}

/** One line of a player's curriculum on the phone: as the game last wrote it, with what still waits laid over it. */
export interface CurriculumRow {
  /** None for a line written by an older game. */
  readonly piece?: string;
  readonly title: string;
  readonly deadline: string;
  readonly priority?: number;
  /** Null: not rated yet, or a piece just asked for. */
  readonly level: number | null;
  readonly expected: number | null;
  /** An ask that waits for the game. */
  readonly waiting?: 'set' | 'remove';
}

/**
 * The player's curriculum as the phone shows it: the pieces of the week the game last wrote, most urgent first, each set
 * ask laid over its piece (or added at the end), each remove ask marking its piece. Refused asks are not here.
 */
export function curriculumRows(book: Pick<ErrandBook, 'weeks' | 'asks' | 'pieces'>, player: string): CurriculumRow[] {
  const week = book.weeks?.find((w) => w.player === player);
  const asks = waitingAsks(book).filter((a) => a.player === player && a.kind !== 'helper' && a.kind !== 'again');
  const rows: CurriculumRow[] = (week?.pieces ?? []).map((p) => {
    const ask = p.piece === undefined ? undefined : asks.find((a) => a.piece === p.piece);
    const base: CurriculumRow = {
      ...(p.piece !== undefined ? { piece: p.piece } : {}), title: p.title, deadline: p.deadline,
      ...(p.priority !== undefined ? { priority: p.priority } : {}), level: p.level, expected: p.expected,
    };
    if (!ask) return base;
    if (ask.kind === 'remove') return { ...base, waiting: 'remove' };
    return { ...base, deadline: ask.deadline!, priority: ask.priority!, waiting: 'set' };
  });
  for (const ask of asks) {
    if (ask.kind !== 'set' || rows.some((r) => r.piece === ask.piece)) continue;
    const title = (book.pieces ?? []).find((p) => p.id === ask.piece)?.title ?? ask.piece;
    rows.push({ piece: ask.piece, title, deadline: ask.deadline!, priority: ask.priority!, level: null, expected: null, waiting: 'set' });
  }
  return rows;
}
