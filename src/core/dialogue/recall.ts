/**
 * What a character has to say to a student it meets again (ft_1_22.AC14): what it remembers of them, then the moment they
 * meet in. Derived (d092) from the student's own records; the world keeps only when it was last told (`MetRecord.toldAt`). Pure.
 */
import type { CharacterId, DayString } from '../contracts';
import { dayNumber } from '../curriculum/evaluate';
import type { MetRecord } from '../island/worldState';
import type { SkyPhase } from '../sky/skyPhase';
import type { Wind } from '../sky/wind';

/** What the student did, the strongest first: a character opens with the first it has a line for. */
const MEMORIES = ['carried', 'mine', 'learned', 'newTune', 'healed', 'answers', 'unfinished', 'tugWon', 'tugLost', 'away'] as const;
/** Its own tune is on its way (ft_1_95): where the one stands who waits for it, told as long as it waits, before all but the memories. */
const SENT = ['sent'] as const;
/** The tune it was humming as the student came (ft_1_82.AC13), told before the moment: `hummedBook` is one the student's own book holds too, `hummedYours` one it has from the student, `hummedFrom` one another character sent it by the student (ft_1_95). */
const HUMMED = ['hummed', 'hummedBook', 'hummedYours', 'hummedFrom'] as const;
export type Hummed = { readonly title: string; readonly as: (typeof HUMMED)[number]; /** Whose tune it is, for `hummedFrom`. */ readonly name?: string };
/** The moment of the meeting; which of those that hold is said is drawn. */
const MOMENTS = ['waits', 'again', 'storm', 'calm', 'night', 'dawn', 'dusk', 'plain'] as const;
export const RECALL_KINDS = [...MEMORIES, ...SENT, ...HUMMED, ...MOMENTS] as const;
export type RecallKind = (typeof RECALL_KINDS)[number];

/** The placeholders a kind's lines may name. */
export const RECALL_WORDS: Partial<Record<RecallKind, readonly string[]>> = { carried: ['name', 'tune'], sent: ['name', 'place'], hummedFrom: ['name', 'tune'], learned: ['piece'], answers: ['right', 'total'], away: ['days'], waits: ['left'], hummed: ['tune'], hummedBook: ['tune'], hummedYours: ['tune'] };

export interface Recall {
  /** `sees`: another character stands elsewhere on the island now, `of` whom the line is (`Conversation.sees`). */
  readonly kind: RecallKind | 'sees';
  readonly of?: CharacterId;
  /** What fills the line's placeholders. */
  readonly words?: Readonly<Record<string, string | number>>;
}

/** AX-3 provisional: the days since the last meeting from which a character counts them. */
export const AWAY_DAYS = 7;
/** The letters of a title that still fit in a line of one page; a piece with a longer one is told as a new tune, without it. */
export const TITLE_FITS = 29;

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
  /** The student's finished tugs, oldest first (ft_1_21.AC9). */
  readonly tugs: readonly { readonly at: string; readonly characterId: string; readonly won: boolean }[];
  /** The pieces the student has learned, but the character's own, and the ISO time of each. */
  readonly learned: readonly { readonly title: string; readonly at: string }[];
  /** Its tunes the student has taken to others, and the ISO time each was heard (ft_1_95). */
  readonly carried?: readonly { readonly name: string; readonly title: string; readonly at: string }[];
  /** Who waits for its tune now, and the words for where (ft_1_95). */
  readonly sentTo?: { readonly name: string; readonly place: string } | undefined;
  /** The days on which a phrase the character taught became the student's own. */
  readonly mineOn?: readonly DayString[];
  /** The day the student last made the character well (ft_1_73). */
  readonly wellOn?: DayString | undefined;
  /** The pieces still to learn before the character begins to go elsewhere (`tunesAwaited`, ft_1_25.AC9); null when it waits for none. */
  readonly tunesLeft?: number | null;
  /** Who stands in another place now, and the words for where ("at the docks"). */
  readonly elsewhere?: readonly { readonly id: CharacterId; readonly place: string }[];
  /** The title of the tune it hummed just now, not yet told on this visit, and which of its lines tells it; null when none. */
  readonly hummed?: Hummed | null | undefined;
  readonly dayOf: (iso: string) => DayString;
}

export function recallsOf(input: RecallInput): Recall[] {
  const { met, today } = input;
  if (met === undefined) return [];
  const { hummed, sentTo } = input;
  const tune: Recall[] = hummed ? [{ kind: hummed.as, words: { tune: hummed.title, ...(hummed.name === undefined ? {} : { name: hummed.name }) } }] : [];
  return [...memories(input, met), ...(sentTo ? [{ kind: 'sent' as const, words: { ...sentTo } }] : []), ...tune, ...moments(input, met.lastDay === today)];
}

/** From when a character's memories count: when it last told them, or in a save from before that was kept the start of the last meeting's day. */
export const toldSince = (met: Pick<MetRecord, 'toldAt' | 'lastDay'>): string => met.toldAt ?? `${met.lastDay}T00:00:00`;

/**
 * What happened since the character last told its memories, so none comes twice and none is lost on a day it asked for help
 * first; the talk tells the strongest and the weaker ones lapse with it. What is kept by its day alone is told from the next day on: that day's telling may have been before it or after.
 */
function memories(input: RecallInput, met: MetRecord): Recall[] {
  const { today, dayOf } = input, told = toldSince(met), toldDay = dayOf(told);
  const since = (at: string) => Date.parse(at) > Date.parse(told);
  const sinceDay = (day: DayString | undefined) => day !== undefined && day >= toldDay && day < today;
  const found: Recall[] = [];
  const carried = input.carried?.filter((c) => since(c.at)).at(-1);
  if (carried) found.push({ kind: 'carried', words: { name: carried.name, tune: carried.title } });
  if (input.mineOn?.some(sinceDay)) found.push({ kind: 'mine' });
  const learned = input.learned.filter((p) => since(p.at)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).at(-1);
  if (learned) found.push(learned.title.length > TITLE_FITS ? { kind: 'newTune' } : { kind: 'learned', words: { piece: learned.title } });
  if (sinceDay(input.wellOn)) found.push({ kind: 'healed' });
  const played = input.exchanges.filter((e) => e.visitor === input.character && e.outcome !== 'left' && since(e.at)).at(-1);
  const tug = input.tugs.filter((r) => r.characterId === input.character && since(r.at)).at(-1);
  // both say how it went last time, so only the later of the two is told
  if (tug && (played === undefined || Date.parse(tug.at) > Date.parse(played.at))) found.push({ kind: tug.won ? 'tugWon' : 'tugLost' });
  else if (played?.outcome === 'won') found.push({ kind: 'answers', words: { right: played.turns.filter((t) => t.token === 'student').length, total: played.turns.length } });
  else if (played?.outcome === 'lost') found.push({ kind: 'unfinished' });
  const days = dayNumber(today) - dayNumber(met.lastDay);
  if (days >= AWAY_DAYS) found.push({ kind: 'away', words: { days } });
  return found;
}

function moments({ phase, wind, tunesLeft, elsewhere = [] }: RecallInput, again: boolean): Recall[] {
  const holds: Record<(typeof MOMENTS)[number], boolean> = {
    waits: !!tunesLeft, again, storm: wind === 3, calm: wind === 0, night: phase === 'night', dawn: phase === 'dawn', dusk: phase === 'dusk', plain: true,
  };
  const said: Recall[] = MOMENTS.filter((kind) => holds[kind]).map((kind) => (kind === 'waits' ? { kind, words: { left: tunesLeft! } } : { kind }));
  return [...said, ...elsewhere.map(({ id, place }): Recall => ({ kind: 'sees', of: id, words: { place } }))];
}

/** Whether the talk that opens on the first of `recalls` names the tune just hummed (ft_1_82.AC13); a memory may name a tune too. */
export const tellsHum = (recalls: readonly Recall[] | undefined): boolean => (HUMMED as readonly string[]).includes(recalls?.[0]?.kind ?? '');

/** Whether a kind is of the moment: one of those is drawn, while a memory goes by its rank. */
export const ofTheMoment = (kind: Recall['kind']): boolean => (['sees', ...MOMENTS] as readonly Recall['kind'][]).includes(kind);
