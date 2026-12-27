/**
 * How a phrase of a lesson was touched (ft_1_39 slice 4): whether the notes under a slur were joined and the hand lifted after
 * it, a dotted note let go early and a plain one held, a line held in full, a fermata held on, an accented note struck harder than
 * the plain ones, a hairpin louder or softer from its first notes to its last, the pace slower, faster or back again where a word says so, as fast as a metronome mark says,
 * and the keys of an ornament quick, but of a note that leans on the next one not.
 * The bands of held share are the touch trainer's (ft_1_60, `trainer/touch.ts`), against the student's own pace, so there is
 * no tempo to keep. Pure: no DOM, no engine. Never saved.
 */
import { wordKind } from '../chart/words';
import { TOUCH_RULES, touchOf } from '../trainer/touch';
import type { LessonItem } from './lesson';
import { withSimile } from './along';
import { isQuick, ornamentOf } from './ornament';
import { hasSign, headOf, isJoined, isLoudness, isPortato, isStrong, metronomeOf, paceWords, type StaffSign } from './phrase';

/** What a note's writing asks of its key: `joined` to the next one, `lifted` before it, `tight`, shorter than a dot, `short`, `apart`, held on but not to the next one, `held` nearly its length, `full`, all of it, or `long` past it. */
export type HoldAsk = 'joined' | 'lifted' | 'tight' | 'short' | 'apart' | 'held' | 'full' | 'long';

/** `AX-3 provisional:` how far past its length a fermata is held, by the pace of the other notes, how much louder than the plain notes' middle an accented one is (of the loudness from 0 to 1), the gap a beginner may leave between joined notes (ms), hardly heard at a slow pace, and how many times as long the last notes of a *rit.* are as the ones before it (an *accel.* as many times shorter). The quick keys of an ornament follow each other within this share of a quarter, a note that leans on the next lasts this share of its length, and a metronome mark is kept within this factor, either way. A hairpin's second half is as much louder or softer than its first as an accent is. */
export const LESSON_TOUCH = { fermata: 1.5, louder: 0.08, joinedGapMs: 60, slower: 1.15, quick: 0.4, leaning: 0.6, metronome: 1.25 };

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
  /** Its time against the notes' before the first word that changes the pace, or against what the metronome mark says (1: the same), or an ornament's key against a quarter; null where that is not asked, or not to be told. */
  readonly pace: number | null;
  readonly paceRight: boolean;
  /** Where its pace is wrong, whether it was to be slower. */
  readonly slower: boolean;
}

/** How one note of a touched phrase went: its hold or loudness wrong, or only its pace; `graced`: its grace notes tell the pace. */
export function howTouched(note: Pick<NoteTouched, 'heldRight' | 'loudRight' | 'paceRight'>, graced: boolean): 'correct' | 'wrong' | 'offPace' {
  if (!note.heldRight || !note.loudRight) return 'wrong';
  return note.paceRight || graced ? 'correct' : 'offPace';
}

type Written = Pick<LessonItem, 'answer' | 'slurs' | 'signs' | 'path' | 'beats' | 'hairpins' | 'words' | 'lengths' | 'given' | 'measure'>;

/** The phrase with what a *simile* goes on with written in. */
const continued = (item: Written): Written => withSimile(item, 1 + Math.max(...item.answer.map((_, i) => headOf(item, i))));

/** What the writing asks of the key of each note played. */
export function holdAsks(written: Written): (HoldAsk | null)[] {
  const item = continued(written);
  const dotted = item.signs?.some(([, sign]) => sign === 'staccato' || sign === 'staccatissimo') === true;
  return item.answer.map((_, i) => {
    const head = headOf(item, i), last = i === item.answer.length - 1;
    if (ornamentOf(item, i)) return null;
    if (hasSign(item, head, 'leaning')) return 'joined';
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

/** Whether bars over the notes tell how the phrase was touched: how long its keys were held or how loud they were, not its pace alone. */
export const showsBars = (item: Written): boolean =>
  holdAsks(item).some((ask) => ask !== null) || (item.hairpins?.length ?? 0) > 0 || (item.signs ?? []).some(([, sign]) => isStrong(sign) || sign === 'fp');

/** Whether a key held for `share` of its slot, `gapMs` before the next one, is as it was asked. */
function heldAsAsked(ask: Exclude<HoldAsk, 'long'>, share: number, gapMs: number): boolean {
  if (ask === 'short') return share < TOUCH_RULES.portatoFrom;
  if (ask === 'held') return share >= TOUCH_RULES.portatoFrom;
  const touch = touchOf(share, gapMs), legato = touch === 'legato';
  if (ask === 'tight') return touch === 'staccatissimo';
  if (ask === 'apart') return touch === 'portato' || touch === 'tenuto';
  if (ask === 'full') return touch === 'tenuto' || legato;
  // after a long note the hand is lifted by the gap that is heard, however small a share of it that is
  return ask === 'joined' ? legato || gapMs <= LESSON_TOUCH.joinedGapMs : gapMs >= TOUCH_RULES.legatoGapMs;
}

const middle = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b), at = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[at]! : (sorted[at - 1]! + sorted[at]!) / 2;
};

/** The quarters each key played is written for. */
const lengthIn = (item: Written) => (i: number): number => item.lengths?.[i] ?? item.beats?.[headOf(item, i)] ?? 1;

/** The holds of the phrase: nothing is told of a key before a wrong one, a pause to read, two keys at once or the same key again under a slur. */
function holdsOf(item: Written, keys: readonly KeyHeld[]): Pick<NoteTouched, 'ask' | 'held' | 'heldRight'>[] {
  const asks = holdAsks(item), length = lengthIn(item);
  // a fermata stretches its own time, so the pace is the other notes'
  const steady = keys.flatMap((key, i) => (asks[i] === 'long' || ornamentOf(item, i) || key.slipped || !keys[i + 1] ? [] : [(keys[i + 1]!.onMs - key.onMs) / length(i)])).filter((ms) => ms > TOUCH_RULES.slipMs);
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

/** Whether a key tells how loud its note is: of an ornament the main note's own, the first, or the last after grace notes. */
function tellsLoudness(item: Written, at: number): boolean {
  const ornament = ornamentOf(item, at);
  return ornament === null || ornament.sign === 'rolled' || at === (ornament.sign === 'grace' ? ornament.to : ornament.from);
}

const SOFT: readonly StaffSign[] = ['pp', 'p', 'mp'];
/** How loud the notes were: `right` where one is as asked, `louder` whether it was to be louder where it is not. */
interface Loud { loudness: number | null; loudRight: boolean; louder: boolean }
/** An accented note against the plain ones, and a hairpin's second half against its first. Nothing where the keyboard tells no force, or not of a key before a wrong one. */
function loudOf(item: Written, keys: readonly KeyHeld[]): Loud[] {
  const strong = item.answer.map((_, i) => (item.signs ?? []).some(([at, sign]) => at === headOf(item, i) && isStrong(sign))), loud = keys.map((key) => key.loudness ?? null);
  // keys with no touch are all as loud as each other to the last step
  const felt = !loud.includes(null) && new Set(loud).size > 1, untold = keys.map((key, i) => key.slipped || !tellsLoudness(item, i));
  const louds = (is: (i: number) => boolean) => loud.filter((_, i) => is(i) && !untold[i]).map(Number);
  const plains = louds((i) => !strong[i]), accented = louds((i) => strong[i]!), heard = felt && plains.length > 0 && accented.length > 0;
  const from = heard ? middle(plains) + LESSON_TOUCH.louder : 0, softest = Math.min(...accented);
  // a hairpin is told by its two halves, never step by step; the note in the middle of an odd number is in neither
  const missed = new Map<number, boolean>(), along = new Set<number>();
  for (const [first, last, kind] of felt ? item.hairpins ?? [] : []) {
    const at = (i: number) => headOf(item, i), half = Math.floor((last - first + 1) / 2), before = louds((i) => at(i) >= first && at(i) < first + half), after = louds((i) => at(i) > last - half && at(i) <= last), up = kind === 'crescendo';
    keys.forEach((_, i) => { if (at(i) >= first && at(i) <= last) along.add(i); });
    if (before.length > 0 && after.length > 0 && (middle(after) - middle(before)) * (up ? 1 : -1) < LESSON_TOUCH.louder) keys.forEach((_, i) => { if (at(i) > last - half && at(i) <= last) missed.set(i, up); });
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
  return keys.map((_, i) => {
    const accentRight = !heard || untold[i] || (strong[i] ? loud[i]! >= from : loud[i]! < Math.max(softest, from));
    return { loudness: !untold[i] && (heard || along.has(i)) ? loud[i]! : null, loudRight: accentRight && !missed.has(i), louder: accentRight ? missed.get(i) === true : strong[i]! };
  });
}

interface Pace { pace: number | null; paceRight: boolean; slower: boolean }
/** Whether the notes went slower, faster or back to their first pace where a word says so, each by its second half: a change of pace is made on the way. */
function pacesOf(item: Written, keys: readonly KeyHeld[]): Pace[] {
  const words = paceWords(item.words ?? []), asks = holdAsks(item), free = keys.map((): Pace => ({ pace: null, paceRight: true, slower: false }));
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
    const right = kind === 'slower' ? !slower : kind === 'faster' ? now / left <= 1 / LESSON_TOUCH.slower : far(left) < Math.log(LESSON_TOUCH.slower) || far(now) < far(now / left);
    if (!right) end.forEach((i) => missed.set(i, slower));
    left = kind === 'slower' || kind === 'faster' ? (right ? now : 1) : 1;
  });
  return paces.map((pace, i) => ({ pace, paceRight: !missed.has(i), slower: missed.get(i) === true }));
}

/** Whether the keys of an ornament came one after another quickly, and a leaning note took its time, by the pace of the plain notes. */
function ornamentPaces(item: Written, keys: readonly KeyHeld[]): Pace[] {
  const free = keys.map((): Pace => ({ pace: null, paceRight: true, slower: false })), length = lengthIn(item);
  const leans = (i: number) => hasSign(item, headOf(item, i), 'leaning'), time = (i: number) => (keys[i + 1] && !keys[i]!.slipped ? keys[i + 1]!.onMs - keys[i]!.onMs : null);
  const plain = keys.flatMap((_, i) => { const ms = time(i); return ms === null || ms <= TOUCH_RULES.slipMs || ornamentOf(item, i) || leans(i) || (i > 0 && leans(i - 1)) ? [] : [ms / length(i)]; });
  if (plain.length === 0) return free;
  const quarter = middle(plain);
  return free.map((none, i) => {
    const ms = time(i);
    if (ms === null) return none;
    if (isQuick(item, i)) return { pace: ms / quarter, paceRight: ms <= LESSON_TOUCH.quick * quarter, slower: false };
    // one that took its time says so by its hold alone
    return leans(i) && ms < LESSON_TOUCH.leaning * quarter * length(i) ? { pace: ms / quarter / length(i), paceRight: false, slower: true } : none;
  });
}

/** Whether the notes under each metronome mark went as fast as it says, by their middle: nothing of one note alone. */
function metronomePaces(item: Written, keys: readonly KeyHeld[]): Pace[] {
  const words = paceWords(item.words ?? []), length = lengthIn(item);
  return keys.map((_, at): Pace => {
    const w = words.filter(([from]) => from <= at).length - 1, quarter = 60_000 / metronomeOf(words[w]![1])!, to = words[w + 1]?.[0] ?? keys.length;
    const paces = keys.map((key, i) => (i < words[w]![0] || i >= to || !keys[i + 1] || key.slipped ? null : (keys[i + 1]!.onMs - key.onMs) / length(i) / quarter));
    const told = paces.filter((pace): pace is number => pace !== null);
    if (paces[at] === null || told.length === 0) return { pace: null, paceRight: true, slower: false };
    const now = middle(told);
    return { pace: paces[at]!, paceRight: Math.abs(Math.log(now)) <= Math.log(LESSON_TOUCH.metronome), slower: now < 1 };
  });
}

/** How the notes of a staff went by their places on it, for what was judged key by key in the order played: an ornament's keys stand for its one note, by the slowest of them, or by one that went wrong. */
export function onHeads(item: Pick<LessonItem, 'shown'> & Written, notes: readonly NoteTouched[]): readonly NoteTouched[] {
  if (!item.path || !item.lengths) return notes;
  const none: NoteTouched = { ask: null, held: null, heldRight: true, loudness: null, loudRight: true, louder: false, pace: null, paceRight: true, slower: false };
  const heads = item.shown.map(() => none);
  notes.forEach((note, i) => {
    const ornament = ornamentOf(item, i), head = item.path![ornament ? ornament.from : i]!;
    if (!ornament) { heads[head] = note; return; }
    if (i > ornament.from) return;
    const own = notes.slice(ornament.from, ornament.to + 1), timed = own.filter((n) => n.pace !== null).sort((a, b) => Number(a.paceRight) - Number(b.paceRight) || b.pace! - a.pace!)[0];
    // a rolled chord went wrong as a whole, under one line
    for (let k = ornament.from; k <= ornament.to; k++) if (tellsLoudness(item, k)) {
      const { loudness, loudRight, louder } = notes[k]!, at = item.path![k]!;
      heads[at] = { ...none, loudness, loudRight, louder, paceRight: timed?.paceRight ?? true, ...(at === head && timed ? { pace: timed.pace, slower: timed.slower } : {}) };
    }
  });
  return heads;
}

/** How a phrase was touched, note by note in the order played, and whether all of it is as written. `told`: the keyboard says when a key comes up. */
export function touchedAs(written: Written, keys: readonly KeyHeld[], told: boolean): { notes: NoteTouched[]; right: boolean } {
  const item = continued(written);
  const holds = told ? holdsOf(item, keys) : keys.map(() => ({ ask: null, held: null, heldRight: true })), loud = loudOf(item, keys), paces = item.lengths || item.signs?.some(([, sign]) => sign === 'leaning') ? ornamentPaces(item, keys) : item.words?.some(([, text]) => metronomeOf(text) !== null) ? metronomePaces(item, keys) : pacesOf(item, keys);
  const notes = holds.map((hold, i): NoteTouched => ({ ...hold, ...loud[i]!, ...paces[i]! }));
  return { notes, right: notes.every((note) => note.heldRight && note.loudRight && note.paceRight) };
}
