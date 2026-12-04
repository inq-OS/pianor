import type { DayString, PieceId } from '../contracts';
import type { AssignedNode } from '../plans/assignment';
import type { Road } from '../plans/road';
import type { Curriculum } from './curriculum';

/** What the telephone in the room does now (ft_1_34): the piece its call is about, and whether it rings. */
export interface PhoneCall {
  readonly piece: PieceId;
  /** The teacher gave a piece whose learning has not begun: the telephone rings. */
  readonly ringing: boolean;
}

/** What the call needs to know of a piece for this player. */
export interface PhonePieces {
  /** Its whole learning plan is done (`pieceLearned`). */
  learned(piece: PieceId): boolean;
  /** Its learning has begun (a run was played). */
  begun(piece: PieceId): boolean;
  /** The game has the piece. */
  known(piece: PieceId): boolean;
}

/**
 * The telephone's call (ft_1_34): it rings while the teacher's curriculum holds a piece the player has not begun to learn,
 * and the call is about the one due first (the higher priority on the same day). With no new piece, an answered telephone
 * picks up the most urgent piece still being learned, without a ring. Null when no curriculum piece is left to learn. Pure.
 */
export function phoneCall(curriculum: Curriculum, pieces: PhonePieces): PhoneCall | null {
  const open = curriculum.pieces
    .filter((p) => pieces.known(p.piece) && !pieces.learned(p.piece))
    .sort((a, b) => a.deadline.localeCompare(b.deadline) || b.priority - a.priority);
  const fresh = open.find((p) => !pieces.begun(p.piece));
  if (fresh) return { piece: fresh.piece, ringing: true };
  const first = open[0];
  return first ? { piece: first.piece, ringing: false } : null;
}

/** The telephone's call about an assigned lesson (core_16 rule 6): it always rings. */
export interface LessonCall {
  /** The lesson's id (the node's ref). */
  readonly lesson: string;
  readonly plan: string;
  readonly node: string;
  readonly due?: DayString;
  readonly priority?: number;
  readonly ringing: true;
}

/** What the call needs of the assignments: the nodes given to the player (`assignedNodes`) and the road over each plan. */
export interface PhoneLessons {
  readonly assigned: readonly AssignedNode[];
  readonly roads: ReadonlyMap<string, Road>;
}

/**
 * The telephone's call for an assigned lesson (core_16 rule 6, ft_1_34): it rings for an opened assignment's lesson that has
 * no medal yet on its road (neither done nor ahead): a lesson the assignment names, whatever its needs (nothing is locked),
 * or a lesson of a whole assigned plan once its needs are done (ready, suggested or due). The call is about the first in
 * the assigned order: the due day first, then the higher priority. Null when no lesson rings. `AX-3 provisional:` a lesson
 * counts as begun only once it has a medal (a lesson keeps nothing before its end). Pure.
 */
export function lessonCall(lessons: PhoneLessons): LessonCall | null {
  for (const n of lessons.assigned) {
    if (n.kind !== 'lesson' || n.ref === undefined) continue;
    const state = lessons.roads.get(n.plan)?.nodes.find((r) => r.id === n.node)?.state;
    if (state === undefined || state === 'done' || state === 'ahead') continue;
    if (n.wholePlan && state === 'open') continue;
    return {
      lesson: n.ref, plan: n.plan, node: n.node,
      ...(n.due === undefined ? {} : { due: n.due }),
      ...(n.priority === undefined ? {} : { priority: n.priority }),
      ringing: true,
    };
  }
  return null;
}

/** The telephone's call once assignments are read: about a piece (`phoneCall`) or an assigned lesson (`lessonCall`). */
export type TelephoneCall = ({ readonly kind: 'piece' } & PhoneCall) | ({ readonly kind: 'lesson' } & LessonCall);

/**
 * The telephone's call with the assignments read (ft_1_34, core_16 rule 6): a ringing call before a quiet one; of a new
 * piece and a new lesson that both ring, the one due first (a lesson with no due day last), then the higher priority, then
 * the piece. With no lesson ringing, the piece's call as `phoneCall` gives it. `AX-3 provisional:` the order of a piece
 * and a lesson. Pure.
 */
export function telephoneCall(curriculum: Curriculum, pieces: PhonePieces, lessons: PhoneLessons): TelephoneCall | null {
  const piece = phoneCall(curriculum, pieces);
  const lesson = lessonCall(lessons);
  const pieceCall: TelephoneCall | null = piece && { kind: 'piece', ...piece };
  if (lesson === null) return pieceCall;
  const lessonFirst: TelephoneCall = { kind: 'lesson', ...lesson };
  if (piece === null || !piece.ringing) return lessonFirst;
  const set = curriculum.pieces.find((p) => p.piece === piece.piece)!;
  const byDay = (lesson.due ?? '\uffff').localeCompare(set.deadline);
  return byDay < 0 || (byDay === 0 && (lesson.priority ?? 0) > set.priority) ? lessonFirst : pieceCall;
}
