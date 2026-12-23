/**
 * What a character has to say to a student it meets again (ft_1_22.AC14): what it remembers of them, then the moment they
 * meet in. Derived, not stored (d092): the last meeting is in the world, what was played in the student's own records. Pure.
 */
import type { CharacterId, DayString } from '../contracts';
import { dayNumber } from '../curriculum/evaluate';
import type { MetRecord } from '../island/worldState';
import type { SkyPhase } from '../sky/skyPhase';
import type { Wind } from '../sky/wind';

/** What the student did, the strongest first: a character opens with the first it has a line for. */
const MEMORIES = ['mine', 'learned', 'healed', 'answers', 'unfinished', 'away'] as const;
/** The moment of the meeting; which of those that hold is said is drawn. */
const MOMENTS = ['again', 'storm', 'calm', 'night', 'dawn', 'dusk', 'plain'] as const;
export const RECALL_KINDS = [...MEMORIES, ...MOMENTS] as const;
export type RecallKind = (typeof RECALL_KINDS)[number];

/** The placeholders a kind's lines may name. */
export const RECALL_WORDS: Partial<Record<RecallKind, readonly string[]>> = { learned: ['piece'], answers: ['right', 'total'], away: ['days'] };

export interface Recall {
  readonly kind: RecallKind;
  /** What fills the line's placeholders. */
  readonly words?: Readonly<Record<string, string | number>>;
}

/** AX-3 provisional: the days since the last meeting from which a character counts them. */
export const AWAY_DAYS = 7;

export interface RecallInput {
  readonly character: CharacterId;
  /** The meeting before this one; undefined at the first. */
  readonly met: MetRecord | undefined;
  readonly today: DayString;
  /** The hour and the wind of the picture the student sees. */
  readonly phase: SkyPhase;
  readonly wind: Wind;
  /** The student's finished exchanges, oldest first. */
  readonly exchanges: readonly { readonly at: string; readonly visitor: string; readonly outcome: 'won' | 'lost' | 'left'; readonly turns: readonly { readonly token: 'student' | 'visitor' }[] }[];
  /** The pieces the student has learned, but the character's own, and the day of each. */
  readonly learned: readonly { readonly title: string; readonly day: DayString }[];
  /** The days on which a phrase the character taught became the student's own. */
  readonly mineOn?: readonly DayString[];
  /** The day the student last made the character well (ft_1_73). */
  readonly wellOn?: DayString | undefined;
  readonly dayOf: (iso: string) => DayString;
}

export function recallsOf(input: RecallInput): Recall[] {
  const { met, today } = input;
  if (met === undefined) return [];
  return [...memories(input, met.lastDay), ...moments(input, met.lastDay === today)];
}

/** What happened at the last meeting or since. Met today already, it has been told. */
function memories(input: RecallInput, lastDay: DayString): Recall[] {
  if (input.today <= lastDay) return [];
  const since = (day: DayString | undefined) => day !== undefined && day >= lastDay;
  const found: Recall[] = [];
  if (input.mineOn?.some(since)) found.push({ kind: 'mine' });
  const learned = input.learned.filter((p) => since(p.day)).sort((a, b) => a.day.localeCompare(b.day)).at(-1);
  if (learned) found.push({ kind: 'learned', words: { piece: learned.title } });
  if (since(input.wellOn)) found.push({ kind: 'healed' });
  const played = input.exchanges.filter((e) => e.visitor === input.character && since(input.dayOf(e.at))).at(-1);
  if (played?.outcome === 'won') found.push({ kind: 'answers', words: { right: played.turns.filter((t) => t.token === 'student').length, total: played.turns.length } });
  if (played?.outcome === 'lost') found.push({ kind: 'unfinished' });
  const days = dayNumber(input.today) - dayNumber(lastDay);
  if (days >= AWAY_DAYS) found.push({ kind: 'away', words: { days } });
  return found;
}

function moments({ phase, wind }: RecallInput, again: boolean): Recall[] {
  const holds: Record<(typeof MOMENTS)[number], boolean> = {
    again, storm: wind === 3, calm: wind === 0, night: phase === 'night', dawn: phase === 'dawn', dusk: phase === 'dusk', plain: true,
  };
  return MOMENTS.filter((kind) => holds[kind]).map((kind) => ({ kind }));
}

/** Whether a kind is of the moment: one of those is drawn, while a memory goes by its rank. */
export const ofTheMoment = (kind: RecallKind): boolean => (MOMENTS as readonly RecallKind[]).includes(kind);
