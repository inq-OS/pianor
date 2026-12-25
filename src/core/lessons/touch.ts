/**
 * How a phrase of a lesson was touched (ft_1_39 slice 4): whether the notes under a slur were joined and the hand lifted after
 * it, a dotted note let go early and a plain one held, a line held in full, a fermata held on, an accented note struck harder than
 * the plain ones, a hairpin louder or softer from its first notes to its last, and the pace slower, faster or back again where a word says so.
 * The bands of held share are the touch trainer's (ft_1_60, `trainer/touch.ts`), against the student's own pace, so there is
 * no tempo to keep. Pure: no DOM, no engine. Never saved.
 */
import { wordKind } from '../chart/words';
import { TOUCH_RULES, touchOf } from '../trainer/touch';
import type { LessonItem } from './lesson';
import { hasSign, headOf, isJoined, isLoudness, isPortato, isStrong, type StaffSign } from './phrase';

/** What a note's writing asks of its key: `joined` to the next one, `lifted` before it, `tight`, shorter than a dot, `short`, `apart`, held on but not to the next one, `held` nearly its length, `full`, all of it, or `long` past it. */
export type HoldAsk = 'joined' | 'lifted' | 'tight' | 'short' | 'apart' | 'held' | 'full' | 'long';

/** `AX-3 provisional:` how far past its length a fermata is held, by the pace of the other notes, how much louder than the plain notes' middle an accented one is (of the loudness from 0 to 1), the gap a beginner may leave between joined notes (ms), hardly heard at a slow pace, and how many times as long the last notes of a *rit.* are as the ones before it (an *accel.* as many times shorter). A hairpin's second half is as much louder or softer than its first as an accent is. */
export const LESSON_TOUCH = { fermata: 1.5, louder: 0.08, joinedGapMs: 60, slower: 1.15 };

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
  readonly loudness: number | null;
  readonly loudRight: boolean;
  /** Where its loudness is wrong, whether it was to be louder. */
  readonly louder: boolean;
  /** Its time against the notes' before the first word that changes the pace (1: the same); null where that is not asked, or not to be told. */
  readonly pace: number | null;
  readonly paceRight: boolean;
  /** Where its pace is wrong, whether it was to be slower. */
  readonly slower: boolean;
}

type Written = Pick<LessonItem, 'answer' | 'slurs' | 'signs' | 'path' | 'beats' | 'hairpins' | 'words'>;

/** What the writing asks of the key of each note played. */
export function holdAsks(item: Written): (HoldAsk | null)[] {
  const dotted = item.signs?.some(([, sign]) => sign === 'staccato' || sign === 'staccatissimo') === true;
  return item.answer.map((_, i) => {
    const head = headOf(item, i), last = i === item.answer.length - 1;
    if (hasSign(item, head, 'fermata')) return 'long';
    if (hasSign(item, head, 'staccatissimo')) return 'tight';
    if (isPortato(item, head)) return last ? null : 'apart';
    if (hasSign(item, head, 'staccato')) return 'short';
    if (last) return null;
    if (hasSign(item, head, 'tenuto')) return 'full';
    if (isJoined(item, head)) return 'joined';
    if (item.slurs?.some(([, to]) => to === head)) return 'lifted';
    return dotted ? 'held' : null;
  });
}

/** Whether the phrase is over only when its last key comes up. */
export const waitsForRelease = (item: Written): boolean => {
  const ask = holdAsks(item).at(-1);
  return ask === 'short' || ask === 'tight' || ask === 'long';
};

/** Whether a key held for `share` of its slot, `gapMs` before the next one, is as it was asked. */
function heldAsAsked(ask: Exclude<HoldAsk, 'long'>, share: number, gapMs: number): boolean {
  if (ask === 'short') return share < TOUCH_RULES.portatoFrom;
  if (ask === 'held') return share >= TOUCH_RULES.portatoFrom;
  const touch = touchOf(share, gapMs), legato = touch === 'legato';
  if (ask === 'tight') return touch === 'staccatissimo';
  if (ask === 'apart') return touch === 'portato' || touch === 'tenuto';
  if (ask === 'full') return touch === 'tenuto' || legato;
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

const SOFT: readonly StaffSign[] = ['pp', 'p', 'mp'];
/** How loud the notes were: `right` where one is as asked, `louder` whether it was to be louder where it is not. */
interface Loud { loudness: number | null; loudRight: boolean; louder: boolean }
/** An accented note against the plain ones, and a hairpin's second half against its first. Nothing where the keyboard tells no force, or not of a key before a wrong one. */
function loudOf(item: Written, keys: readonly KeyHeld[]): Loud[] {
  const strong = item.answer.map((_, i) => (item.signs ?? []).some(([at, sign]) => at === headOf(item, i) && isStrong(sign))), loud = keys.map((key) => key.loudness ?? null);
  // keys with no touch are all as loud as each other to the last step
  const felt = !loud.includes(null) && new Set(loud).size > 1;
  const louds = (is: (i: number) => boolean) => loud.filter((_, i) => is(i) && !keys[i]!.slipped).map(Number);
  const plains = louds((i) => !strong[i]), accented = louds((i) => strong[i]!), heard = felt && plains.length > 0 && accented.length > 0;
  const from = heard ? middle(plains) + LESSON_TOUCH.louder : 0, softest = Math.min(...accented);
  // a hairpin is told by its two halves, never step by step; the note in the middle of an odd number is in neither
  const missed = new Map<number, boolean>(), along = new Set<number>();
  for (const [first, last, kind] of felt ? item.hairpins ?? [] : []) {
    const half = Math.floor((last - first + 1) / 2), before = louds((i) => i >= first && i < first + half), after = louds((i) => i > last - half && i <= last), up = kind === 'crescendo';
    for (let i = first; i <= last; i++) along.add(i);
    if (before.length > 0 && after.length > 0 && (middle(after) - middle(before)) * (up ? 1 : -1) < LESSON_TOUCH.louder) for (let i = last - half + 1; i <= last; i++) missed.set(i, up);
  }
  // *fp* is soft after its note: the notes up to the next loudness against those since the last one, where there are any
  const signs = item.signs ?? [], turns = signs.filter(([, sign]) => isLoudness(sign) || sign === 'fp').map(([at]) => at);
  for (const [at] of felt ? signs.filter(([, sign]) => sign === 'fp') : []) {
    const head = (i: number) => headOf(item, i), since = Math.max(0, ...turns.filter((turn) => turn < at)), until = Math.min(Infinity, ...turns.filter((turn) => turn > at));
    const isAfter = (i: number) => !strong[i] && head(i) > at && head(i) < until, before = louds((i) => !strong[i] && head(i) >= since && head(i) < at), after = louds(isAfter);
    // where it was soft already, there is nothing to come down from
    if (signs.some(([turn, sign]) => turn === since && (sign === 'fp' || SOFT.includes(sign)))) continue;
    if (before.length > 0 && after.length > 0 && middle(before) - middle(after) < LESSON_TOUCH.louder) keys.forEach((_, i) => { if (isAfter(i)) missed.set(i, false); });
  }
  return keys.map((key, i) => {
    const accentRight = !heard || key.slipped || (strong[i] ? loud[i]! >= from : loud[i]! < Math.max(softest, from));
    return { loudness: !key.slipped && (heard || along.has(i)) ? loud[i]! : null, loudRight: accentRight && !missed.has(i), louder: accentRight ? missed.get(i) === true : strong[i]! };
  });
}

interface Pace { pace: number | null; paceRight: boolean; slower: boolean }
/** Whether the notes went slower, faster or back to their first pace where a word says so, each by its second half: a change of pace is made on the way. */
function pacesOf(item: Written, keys: readonly KeyHeld[]): Pace[] {
  const { words = [] } = item, asks = holdAsks(item), free = keys.map((): Pace => ({ pace: null, paceRight: true, slower: false }));
  if (words.length === 0) return free;
  const times = keys.map((key, i) => (keys[i + 1] && !key.slipped && asks[i] !== 'long' ? (keys[i + 1]!.onMs - key.onMs) / (item.beats?.[headOf(item, i)] ?? 1) : null));
  const told = (from: number, to: number) => times.slice(from, to).filter((ms): ms is number => ms !== null && ms > TOUCH_RULES.slipMs), before = told(0, words[0]![0]);
  if (before.length === 0) return free;
  const plain = middle(before);
  // a pause to read is no slowing down
  const paces = times.map((ms) => (ms === null || ms <= TOUCH_RULES.slipMs || ms > TOUCH_RULES.pauseFactor * plain ? null : ms / plain));
  const missed = new Map<number, boolean>();
  let left = 1;
  words.forEach(([from, text], w) => {
    const to = words[w + 1]?.[0] ?? keys.length, places = Array.from({ length: to - from }, (_, i) => from + i).filter((i) => paces[i] !== null), end = places.slice(Math.floor(places.length / 2));
    if (places.length < 2) return;
    const kind = wordKind(text), now = middle(end.map((i) => paces[i]!));
    const slower = kind === 'slower' ? now / left < LESSON_TOUCH.slower : kind !== 'faster' && left < 1, far = (pace: number) => Math.abs(Math.log(pace));
    // back again is nearer to the first pace than to the one it was left at; where that was the first one, there is nothing to come back from
    const right = kind === 'slower' ? !slower : kind === 'faster' ? now / left <= 1 / LESSON_TOUCH.slower : left === 1 || far(now) < far(now / left);
    if (!right) end.forEach((i) => missed.set(i, slower));
    left = kind === 'slower' || kind === 'faster' ? (right ? now : 1) : 1;
  });
  return paces.map((pace, i) => ({ pace, paceRight: !missed.has(i), slower: missed.get(i) === true }));
}

/** How a phrase was touched, note by note in the order played, and whether all of it is as written. `told`: the keyboard says when a key comes up. */
export function touchedAs(item: Written, keys: readonly KeyHeld[], told: boolean): { notes: NoteTouched[]; right: boolean } {
  const holds = told ? holdsOf(item, keys) : keys.map(() => ({ ask: null, held: null, heldRight: true })), loud = loudOf(item, keys), paces = pacesOf(item, keys);
  const notes = holds.map((hold, i): NoteTouched => ({ ...hold, ...loud[i]!, ...paces[i]! }));
  return { notes, right: notes.every((note) => note.heldRight && note.loudRight && note.paceRight) };
}
