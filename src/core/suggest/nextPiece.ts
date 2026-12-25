/**
 * What to play next (core_26): one piece for a student whom no teacher's plan leads. A piece is measured against where the
 * student stands: what their levels on the concept ladders hold and what the pieces they know have shown. The suggestion is
 * the smallest step up; nothing is locked by it. Pure: no DOM, no engine.
 */
import { stretch } from '../difficulty';

/**
 * `AX-3 provisional`, held against play as `suggest.taken` and `suggest.step` (core_24): a piece in hand is being worked on
 * while it was taken up or practised within `workDays` days; a piece suggested on `restAfter` days running and not
 * taken rests for `restDays` days; `readShare` is how much a piece the student only reads says of what the hands can do;
 * a ladder never met is brought `waitsEach` levels nearer by every piece known, `waitsMost` at most, and from then on a piece
 * that opens it is `newSkill` nearer than its step, so many easy tunes for one hand do not keep the other away; until the
 * student knows a piece with both hands together, every piece known brings those `togetherEach` nearer, `togetherMost` at most; a piece with
 * nothing new is as far away as a step of `nothingNew`, and `perPointBelow` more for every point it is easier than what the
 * student plays; a study is `studyExtra` further away than a tune, so studies come where the tunes would leap; a piece played
 * whole with `knownShare` of its notes right the first time is known.
 */
export const SUGGEST_RULES = { workDays: 4, restAfter: 3, restDays: 14, readShare: 0.5, waitsEach: 2, waitsMost: 4, newSkill: 2, togetherEach: 1, togetherMost: 8, nothingNew: 8, studyExtra: 6, perPointBelow: 2, knownShare: 0.9 };
export type SuggestRules = typeof SUGGEST_RULES;

/** A piece the library offers: its demand on each ladder (`demandOf`) and its points (d157). */
export interface OfferedPiece {
  readonly id: string;
  readonly demand: Readonly<Record<string, number>>;
  readonly points: number;
  /** A study out of an old teaching book, not a tune (ft_1_59.AC5). */
  readonly study?: boolean | undefined;
  /** Both hands play at the same time somewhere in it. */
  readonly together: boolean;
}

/** Where a student stands: a level on each ladder, the points of music they can play, and how many pieces they know. */
export interface Standing {
  readonly levels: Readonly<Record<string, number>>;
  readonly points: number;
  readonly pieces: number;
  /** They know a piece in which both hands play together. */
  readonly together: boolean;
}

/**
 * Where the student stands from their held `levels` and the pieces they `known`: a known piece shows everything it holds. The
 * ladders in `levelled` are those a piece is read by; of the others (the hands) and of the points, a piece whose every
 * levelled ladder the student reads says `readShare`, beside a level held there, so a reader new to the game does not begin with the
 * first tune. `beside` are pieces they know that are not offered (switched off, a part of a song, their own): they show as much.
 */
export function standingOf(input: { readonly levels: Readonly<Record<string, number>>; readonly levelled: ReadonlySet<string>; readonly offered: readonly OfferedPiece[]; readonly known: ReadonlySet<string>; readonly beside?: readonly OfferedPiece[] | undefined }, rules: SuggestRules = SUGGEST_RULES): Standing {
  const levels: Record<string, number> = { ...input.levels };
  let points = 0;
  const shows = (piece: OfferedPiece, share: number) => {
    for (const [ladder, level] of Object.entries(piece.demand)) levels[ladder] = Math.max(levels[ladder] ?? 0, Math.floor(level * share));
    points = Math.max(points, piece.points * share);
  };
  for (const piece of input.offered) {
    if (input.known.has(piece.id)) shows(piece, 1);
    else if (Object.entries(piece.demand).every(([ladder, level]) => !input.levelled.has(ladder) || level <= (input.levels[ladder] ?? 0))) shows(piece, rules.readShare);
  }
  const beside = input.beside ?? [], known = [...input.offered.filter((p) => input.known.has(p.id)), ...beside];
  for (const piece of beside) shows(piece, 1);
  return { levels, points, pieces: known.length, together: known.some((p) => p.together) };
}

/**
 * How big a step up `piece` is for the student: the levels it is above them on every ladder together (`stretch`) and the
 * points it is above them. A ladder the student has not met at all (the left hand's notes, say) comes nearer with
 * every piece they know, so no skill waits until the others run out. 0: nothing in it is new.
 */
export function stepTo(piece: OfferedPiece, standing: Standing, rules: SuggestRules = SUGGEST_RULES): number {
  const waited = Math.min(rules.waitsMost, rules.waitsEach * standing.pieces);
  const levels = stretch(piece.demand, standing.levels).reduce((sum, { ladder, by }) => sum + ((standing.levels[ladder] ?? 0) === 0 ? Math.max(1, by - waited) : by), 0);
  return levels + Math.max(0, piece.points - standing.points);
}

/** Whether a piece asks something of a ladder the student has not met at all, once such a ladder has waited its most. */
const opensSkill = (piece: OfferedPiece, standing: Standing, rules: SuggestRules) => rules.waitsEach * standing.pieces >= rules.waitsMost && stretch(piece.demand, standing.levels).some(({ ladder }) => (standing.levels[ladder] ?? 0) === 0);

/** How far a piece is from the next step: the step up itself, `newSkill` nearer when it opens a new skill, the first with both hands together nearer with every piece known, or for a piece with nothing new `nothingNew` and more the easier it is, so one at the student's level comes before a leap. */
export function distanceTo(piece: OfferedPiece, standing: Standing, rules: SuggestRules = SUGGEST_RULES): number {
  const together = piece.together && !standing.together ? Math.min(rules.togetherMost, rules.togetherEach * standing.pieces) : 0;
  const extra = (piece.study ? rules.studyExtra : 0) - (opensSkill(piece, standing, rules) ? rules.newSkill : 0) - together;
  return extra + (stepTo(piece, standing, rules) || rules.nothingNew + rules.perPointBelow * (standing.points - piece.points));
}

export interface Choice {
  readonly piece: string;
  /** `stepTo`, rounded to a tenth, for the log. */
  readonly step: number;
  /** Nothing new is left: a known piece with stages still to win. */
  readonly again?: true;
}

const byId = (a: OfferedPiece, b: OfferedPiece) => (a.id < b.id ? -1 : 1);

/** `stepTo` as the log keeps it, rounded to a tenth. */
export const roundedStep = (piece: OfferedPiece, standing: Standing, rules: SuggestRules = SUGGEST_RULES): number => Math.round(stepTo(piece, standing, rules) * 10) / 10;

/**
 * The piece to play next: of the pieces not known the nearest (`distanceTo`); with every piece known, the easiest whose stages
 * are not all won. Null when nothing is left. The piece in hand is passed over, and those `resting` while anything else is left.
 */
export function choosePiece(input: { readonly offered: readonly OfferedPiece[]; readonly standing: Standing; readonly known: ReadonlySet<string>; readonly won: ReadonlySet<string>; readonly inHand?: string | undefined; readonly resting: ReadonlySet<string> }, rules: SuggestRules = SUGGEST_RULES): Choice | null {
  const { standing, known, won, resting } = input;
  const open = input.offered.filter((p) => p.id !== input.inHand && !won.has(p.id));
  const fresh = open.filter((p) => !known.has(p.id)).sort((a, b) => distanceTo(a, standing, rules) - distanceTo(b, standing, rules) || a.points - b.points || byId(a, b));
  const again = open.filter((p) => known.has(p.id)).sort((a, b) => a.points - b.points || byId(a, b));
  const awake = (p: OfferedPiece) => !resting.has(p.id);
  const piece = fresh.find(awake) ?? again.find(awake) ?? fresh[0] ?? again[0];
  if (piece === undefined) return null;
  return { piece: piece.id, step: roundedStep(piece, standing, rules), ...(known.has(piece.id) ? { again: true as const } : {}) };
}

/**
 * Whether a piece may be suggested at all (core_26 rule 2): not a part of a song, which is learned through its song, not a
 * phrase a character on Keri teaches, and not one written on this device, which its writer knows.
 */
export function suggestable(piece: { readonly tags?: readonly string[] | undefined; readonly own?: boolean | undefined }): boolean {
  return piece.own !== true && !(piece.tags ?? []).some((tag) => tag === 'song-part' || tag === 'phrase');
}
