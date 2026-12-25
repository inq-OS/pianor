/**
 * How a phrase of a lesson was touched (ft_1_39 slice 4): whether the notes under a slur were joined and the hand lifted after
 * it, a dotted note let go early and a plain one held, a fermata held on, an accented note struck harder than the plain ones.
 * The bands of held share are the touch trainer's (ft_1_60, `trainer/touch.ts`), against the student's own pace, so there is
 * no tempo to keep. Pure: no DOM, no engine. Never saved.
 */
import { TOUCH_RULES, touchOf } from '../trainer/touch';
import type { LessonItem } from './lesson';
import { hasSign, headOf, isJoined } from './phrase';

/** What a note's writing asks of its key: `joined` to the next one, `lifted` before it, `short`, `held` nearly its length, or `long` past it. */
export type HoldAsk = 'joined' | 'lifted' | 'short' | 'held' | 'long';

/** `AX-3 provisional:` how far past its length a fermata is held, by the pace of the other notes, how much louder than the plain notes' middle an accented one is (of the loudness from 0 to 1), and the gap a beginner may leave between joined notes (ms), hardly heard at a slow pace. */
export const LESSON_TOUCH = { fermata: 1.5, louder: 0.08, joinedGapMs: 60 } as const;

/** A key of the phrase as played: down, up (null while it is down), how loud where the keyboard tells it, and whether a wrong key came after it. */
export interface KeyHeld {
  readonly midi: number;
  readonly onMs: number;
  offMs: number | null;
  readonly loudness?: number;
  slipped: boolean;
}

/** How one note went: `held`, the share of its length its key was down (null: not asked, or not to be told); `loudness`, where accents are asked. */
export interface NoteTouched {
  readonly ask: HoldAsk | null;
  readonly held: number | null;
  readonly heldRight: boolean;
  readonly accent: boolean;
  readonly loudness: number | null;
  readonly loudRight: boolean;
}

type Written = Pick<LessonItem, 'answer' | 'slurs' | 'signs' | 'path' | 'beats'>;

/** What the writing asks of the key of each note played. */
export function holdAsks(item: Written): (HoldAsk | null)[] {
  const dotted = item.signs?.some(([, sign]) => sign === 'staccato') === true;
  return item.answer.map((_, i) => {
    const head = headOf(item, i), last = i === item.answer.length - 1;
    if (hasSign(item, head, 'fermata')) return 'long';
    if (hasSign(item, head, 'staccato')) return 'short';
    if (last) return null;
    if (isJoined(item, head)) return 'joined';
    if (item.slurs?.some(([, to]) => to === head)) return 'lifted';
    return dotted ? 'held' : null;
  });
}

/** Whether the phrase is over only when its last key comes up. */
export const waitsForRelease = (item: Written): boolean => {
  const ask = holdAsks(item).at(-1);
  return ask === 'short' || ask === 'long';
};

/** Whether a key held for `share` of its slot, `gapMs` before the next one, is as it was asked. */
function heldAsAsked(ask: Exclude<HoldAsk, 'long'>, share: number, gapMs: number): boolean {
  if (ask === 'short') return share < TOUCH_RULES.portatoFrom;
  if (ask === 'held') return share >= TOUCH_RULES.portatoFrom;
  const legato = touchOf(share, gapMs) === 'legato';
  return ask === 'joined' ? legato || gapMs <= LESSON_TOUCH.joinedGapMs : !legato;
}

const middle = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b), at = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[at]! : (sorted[at - 1]! + sorted[at]!) / 2;
};

/** The holds of the phrase: nothing is told of a key before a wrong one, a pause to read, two keys at once or the same key again under a slur. */
function holdsOf(item: Written, keys: readonly KeyHeld[]): Pick<NoteTouched, 'ask' | 'held' | 'heldRight'>[] {
  const asks = holdAsks(item), length = (i: number) => item.beats?.[headOf(item, i)] ?? 1;
  // a fermata stretches its own time, so the pace is the other notes'
  const steady = keys.flatMap((key, i) => (asks[i] === 'long' || key.slipped || !keys[i + 1] ? [] : [(keys[i + 1]!.onMs - key.onMs) / length(i)])).filter((ms) => ms > TOUCH_RULES.slipMs);
  const pace = steady.length > 0 ? middle(steady) : null;
  return keys.map((key, i) => {
    const ask = asks[i]!, next = keys[i + 1], free = { ask, held: null, heldRight: true };
    if (ask === null || key.slipped || pace === null) return free;
    const written = pace * length(i), slot = next ? next.onMs - key.onMs : written, until = Math.min(key.offMs ?? Infinity, next?.onMs ?? Infinity);
    if (ask === 'long') return until === Infinity ? free : { ask, held: (until - key.onMs) / written, heldRight: until - key.onMs >= LESSON_TOUCH.fermata * written };
    if (next && (slot <= TOUCH_RULES.slipMs || slot > TOUCH_RULES.pauseFactor * written || (ask === 'joined' && next.midi === key.midi))) return free;
    const share = (until === Infinity ? slot : until - key.onMs) / slot;
    return { ask, held: share, heldRight: heldAsAsked(ask, share, slot * (1 - share)) };
  });
}

/** How a phrase was touched, note by note in the order played, and whether all of it is as written. `told`: the keyboard says when a key comes up. */
export function touchedAs(item: Written, keys: readonly KeyHeld[], told: boolean): { notes: NoteTouched[]; right: boolean } {
  const accents = item.answer.map((_, i) => hasSign(item, headOf(item, i), 'accent')), loud = keys.map((key) => key.loudness ?? null);
  const holds = told ? holdsOf(item, keys) : keys.map(() => ({ ask: null, held: null, heldRight: true }));
  // keys with no touch, or all as loud as each other to the last step, say nothing of an accent; nor does a key before a wrong one
  const louds = (accent: boolean) => loud.filter((_, i) => accents[i] === accent && !keys[i]!.slipped).map(Number), plains = louds(false), accented = louds(true);
  const heard = plains.length > 0 && accented.length > 0 && !loud.includes(null) && new Set(loud).size > 1;
  const from = heard ? middle(plains) + LESSON_TOUCH.louder : 0;
  const softest = Math.min(...accented);
  const notes = holds.map((hold, i): NoteTouched => {
    const asked = heard && !keys[i]!.slipped;
    return { ...hold, accent: accents[i]!, loudness: asked ? loud[i]! : null, loudRight: !asked || (accents[i] ? loud[i]! >= from : loud[i]! < Math.max(softest, from)) };
  });
  return { notes, right: notes.every((note) => note.heldRight && note.loudRight) };
}
