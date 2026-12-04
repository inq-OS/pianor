/*
 * Ported from fsrs-rs (crate `fsrs` 5.2, `src/parameter_initialization.rs`) under its licence:
 *
 * BSD 3-Clause License
 *
 * Copyright (c) 2023, Open Spaced Repetition
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 * 1. Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 *
 * 2. Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the documentation
 *    and/or other materials provided with the distribution.
 *
 * 3. Neither the name of the copyright holder nor the names of its
 *    contributors may be used to endorse or promote products derived from
 *    this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
 * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE
 * FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL
 * DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
 * SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER
 * CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY,
 * OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
 * OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */
/**
 * Fitting the schedule to the player's own review log (core_15 slice 4, rule 2): FSRS's "pretrain" step, the four initial
 * stabilities (w0..w3, a first review's stability for again, hard, good and easy) fitted from how often each first rating's
 * card was recalled at its second review, as fsrs-rs does it before its full optimizer (`parameter_initialization.rs`, crate
 * `fsrs` 5.2: a ternary search of the log loss of the power forgetting curve with an L1 pull to the default, Laplace
 * smoothing toward the average recall, then the ratings ordered and the missing ones filled). The other weights stay FSRS's
 * defaults: fsrs-rs itself keeps them when the log is small, and a player has few cards (one per lesson).
 *
 * The log holds answers only, while a credit down the encompassing links (`credit.ts`) raises a card's stability between two
 * answers; an interval a credit may have stretched is not FSRS's own, so it is left out: a kept evidence record that would
 * credit the card, or a folded summary that would and whose time span meets the interval. Not replayed: a summary keeps no
 * single times. A card whose first review the log no longer holds (capped) is left out too.
 *
 * The fit changes only a card's first review (`nextSchedule`'s `initial`): every card already reviewed keeps its saved
 * stability and due day, a card already due stays due, and a card never reviewed takes the fitted stability at its first
 * answer. Pure: no DOM, no engine; time from the log (ISO strings).
 */
import { z } from 'zod';
import type { Knowledge } from '../knowledge/knowledge';
import type { Encompasses, TopicId } from '../knowledge/topics';
import type { RecallCard } from './cards';
import { creditLinks } from './credit';
import { DEFAULT_INITIAL_STABILITY, FORGETTING_DECAY, INITIAL_STABILITY_RANGE, type InitialStability, type Rating } from './fsrs';
import type { RecallConfig } from './recall';

/** The player's fitted initial stabilities, as the knowledge document keeps them: from how many cards, up to which review. */
export interface RecallFit {
  readonly initialStability: InitialStability;
  /** The cards whose first and second answers the fit read. */
  readonly pairs: number;
  /** The newest review in the log when it was fitted. */
  readonly at: string;
}

const stability = z.number().min(INITIAL_STABILITY_RANGE.min).max(INITIAL_STABILITY_RANGE.max);
export const recallFitSchema = z.object({
  initialStability: z.tuple([stability, stability, stability, stability]),
  pairs: z.int().min(1),
  at: z.string().datetime(),
}).strict();

/** A card's first answer and its second: the first rating, the whole days between them and whether the second was recalled. */
export interface FirstPair {
  readonly rating: Rating;
  readonly days: number;
  readonly recalled: boolean;
}

/** Whether a credit may have moved `card` between two of its answers, at `from` and `to`. */
export type Stretched = (card: RecallCard, from: string, to: string) => boolean;

const DAY_MS = 86_400_000;
/** fsrs-rs leaves out a second answer more than 100 days after the first (365 after an easy one): a long break, not a schedule. */
const longest = (rating: Rating) => (rating === 4 ? 365 : 100);

/** The power forgetting curve FSRS-6 schedules by (`FORGETTING_DECAY`): the recall after `days` at stability `s`; 0.9 at `s`. */
export function recallAfter(days: number, s: number): number {
  const decay = -FORGETTING_DECAY;
  const factor = 0.9 ** (1 / decay) - 1;
  return (1 + (days / s) * factor) ** decay;
}

interface AtDays { readonly days: number; readonly recall: number; readonly count: number }

/** Log loss of the curve at stability `s` over one rating's second answers, plus the L1 pull to the default (fsrs-rs: /16). */
function loss(data: readonly AtDays[], s: number, defaultS: number): number {
  let sum = 0;
  for (const d of data) {
    const p = recallAfter(d.days, s);
    sum -= (d.recall * Math.log(p) + (1 - d.recall) * Math.log(1 - p)) * d.count;
  }
  return sum + Math.abs(s - defaultS) / 16;
}

/** The stability that fits one rating's second answers best: a ternary search between FSRS's bounds, as fsrs-rs does. */
export function searchStability(data: readonly AtDays[], averageRecall: number, defaultS: number): number {
  const smoothed = data.map((d) => ({ ...d, recall: (d.recall * d.count + averageRecall) / (d.count + 1) }));
  let low = INITIAL_STABILITY_RANGE.min;
  let high = INITIAL_STABILITY_RANGE.max;
  let best = defaultS;
  for (let i = 0; i < 1000 && high - low > Number.EPSILON; i++) {
    const mid1 = low + (high - low) / 3;
    const mid2 = high - (high - low) / 3;
    if (loss(smoothed, mid1, defaultS) < loss(smoothed, mid2, defaultS)) high = mid2;
    else low = mid1;
    best = (high + low) / 2;
  }
  return best;
}

const W1 = 0.41;
const W2 = 0.54;
type Four = [number, number, number, number];

/** fsrs-rs's fill of two missing ratings from the two fitted, keyed by which are fitted (1 fitted, 0 missing; again first). */
const FILL_TWO: Readonly<Record<string, (r: Four) => void>> = {
  '0011': (r) => {
    r[1] = r[2] ** (1 / (1 - W2)) * r[3] ** (1 - 1 / (1 - W2));
    r[0] = r[1] ** (1 / W1) * r[2] ** (1 - 1 / W1);
  },
  '0101': (r) => {
    r[2] = r[1] ** (1 - W2) * r[3] ** W2;
    r[0] = r[1] ** (1 / W1) * r[2] ** (1 - 1 / W1);
  },
  '0110': (r) => {
    r[3] = r[1] ** (1 - 1 / W2) * r[2] ** (1 / W2);
    r[0] = r[1] ** (1 / W1) * r[2] ** (1 - 1 / W1);
  },
  '1001': (r) => {
    const k = W1 / (W1 + W2 - W1 * W2);
    const m = W2 / (W1 + W2 - W1 * W2);
    r[1] = r[0] ** k * r[3] ** (1 - k);
    r[2] = r[0] ** (1 - m) * r[3] ** m;
  },
  '1010': (r) => {
    r[1] = r[0] ** W1 * r[2] ** (1 - W1);
    r[3] = r[1] ** (1 - 1 / W2) * r[2] ** (1 / W2);
  },
  '1100': (r) => {
    r[2] = r[0] ** (1 - 1 / (1 - W1)) * r[1] ** (1 / (1 - W1));
    r[3] = r[1] ** (1 - 1 / W2) * r[2] ** (1 / W2);
  },
};

/** fsrs-rs's fill of one missing rating from the three fitted. */
const FILL_ONE: Readonly<Record<string, (r: Four) => void>> = {
  '0111': (r) => { r[0] = r[1] ** (1 / W1) * r[2] ** (1 - 1 / W1); },
  '1011': (r) => { r[1] = r[0] ** W1 * r[2] ** (1 - W1); },
  '1101': (r) => { r[2] = r[1] ** (1 - W2) * r[3] ** W2; },
  '1110': (r) => { r[3] = r[1] ** (1 - 1 / W2) * r[2] ** (1 / W2); },
};

/** A lower rating never above a higher one: the one with fewer answers takes the other's value (fsrs-rs's order of pairs). */
function ordered(fitted: ReadonlyMap<Rating, number>, counts: ReadonlyMap<Rating, number>): Map<Rating, number> {
  const s = new Map(fitted);
  for (const [small, big] of [[1, 2], [2, 3], [3, 4], [1, 3], [2, 4], [1, 4]] as const) {
    const a = s.get(small);
    const b = s.get(big);
    if (a === undefined || b === undefined || a <= b) continue;
    if ((counts.get(small) ?? 0) > (counts.get(big) ?? 0)) s.set(big, a);
    else s.set(small, b);
  }
  return s;
}

/**
 * The four stabilities from the ratings fitted (fsrs-rs `smooth_and_fill`): a lower rating never above a higher one (the one
 * with fewer answers moved to the other), a missing rating filled from the fitted ones by FSRS's ratios (one fitted: the
 * defaults scaled to it), all held to FSRS's range. Null when no rating was fitted.
 */
export function smoothAndFill(fitted: ReadonlyMap<Rating, number>, counts: ReadonlyMap<Rating, number>): InitialStability | null {
  const s = ordered(fitted, counts);
  if (s.size === 0) return null;
  let r: Four = [s.get(1) ?? 0, s.get(2) ?? 0, s.get(3) ?? 0, s.get(4) ?? 0];
  if (s.size === 1) {
    const [rating, value] = [...s][0]!;
    const factor = value / DEFAULT_INITIAL_STABILITY[rating - 1]!;
    r = DEFAULT_INITIAL_STABILITY.map((d) => d * factor).sort((x, y) => x - y) as Four;
  } else {
    const key = ([1, 2, 3, 4] as const).map((g) => (s.has(g) ? '1' : '0')).join('');
    (s.size === 2 ? FILL_TWO : FILL_ONE)[key]?.(r);
  }
  const hold = (v: number) => Math.min(INITIAL_STABILITY_RANGE.max, Math.max(INITIAL_STABILITY_RANGE.min, v));
  return [hold(r[0]), hold(r[1]), hold(r[2]), hold(r[3])];
}

/** The initial stabilities that fit the pairs (`averageRecall` the log's share recalled, the smoothing's prior); null without pairs. */
export function fitInitialStability(pairs: readonly FirstPair[], averageRecall: number): InitialStability | null {
  const byRating = new Map<Rating, Map<number, { recalled: number; count: number }>>();
  for (const p of pairs) {
    const byDays = byRating.get(p.rating) ?? new Map<number, { recalled: number; count: number }>();
    byRating.set(p.rating, byDays);
    const at = byDays.get(p.days) ?? { recalled: 0, count: 0 };
    byDays.set(p.days, { recalled: at.recalled + (p.recalled ? 1 : 0), count: at.count + 1 });
  }
  const fitted = new Map<Rating, number>();
  const counts = new Map<Rating, number>();
  for (const [rating, byDays] of byRating) {
    const data = [...byDays].sort(([a], [b]) => a - b).map(([days, d]) => ({ days, recall: d.recalled / d.count, count: d.count }));
    counts.set(rating, data.reduce((n, d) => n + d.count, 0));
    fitted.set(rating, searchStability(data, averageRecall, DEFAULT_INITIAL_STABILITY[rating - 1]!));
  }
  return smoothAndFill(fitted, counts);
}

/**
 * Each card's first two answers, when the log holds the card's whole history (as many reviews as its `reps`): the first
 * rating, the whole days between them (as ts-fsrs counts them) and whether the second was recalled (hard or better). Left
 * out: a second answer on the same day or after more than 100 days (365 after easy), and an interval `stretched` says a
 * credit may have moved.
 */
export function firstPairs(knowledge: Knowledge, stretched: Stretched): FirstPair[] {
  const byCard = new Map<string, { at: string; rating: Rating }[]>();
  for (const r of knowledge.reviews ?? []) byCard.set(r.card, [...(byCard.get(r.card) ?? []), r]);
  const pairs: FirstPair[] = [];
  for (const card of knowledge.cards ?? []) {
    const log = byCard.get(card.id) ?? [];
    if (log.length < 2 || log.length !== card.fsrs.reps) continue;
    const [first, second] = [log[0]!, log[1]!];
    const days = Math.floor((Date.parse(second.at) - Date.parse(first.at)) / DAY_MS);
    if (days <= 0 || days > longest(first.rating) || stretched(card, first.at, second.at)) continue;
    pairs.push({ rating: first.rating, days, recalled: second.rating > 1 });
  }
  return pairs;
}

/**
 * Whether a credit may have moved a card between two answers (`recallCredit`'s rule read back from the evidence): a kept
 * record after the first answer and up to the second, not the card's own, with a first try, on a topic that credits the
 * card's; or a folded summary of such a topic with a first try whose span meets that interval. Nothing, when the content has
 * no `credit` (then none flows).
 */
export function creditStretched(knowledge: Knowledge, encompasses: readonly Encompasses[], config: RecallConfig): Stretched {
  const numbers = config.credit;
  if (!numbers) return () => false;
  const links = creditLinks(encompasses);
  const credits = (from: TopicId, to: TopicId) => (from === to ? numbers.sameTopic : (links.get(from)?.get(to) ?? 0)) > 0;
  return (card, from, to) => {
    const start = Date.parse(from);
    const end = Date.parse(to);
    const within = (t: number) => t > start && t <= end;
    for (const r of knowledge.evidence) {
      if (r.ref === card.id || r.firstTry === 0 || !within(Date.parse(r.at))) continue;
      if (r.topics.some((t) => credits(t, card.topic))) return true;
    }
    for (const [topic, sources] of Object.entries(knowledge.summaries)) {
      if (!credits(topic, card.topic)) continue;
      for (const s of Object.values(sources)) {
        if (s && s.firstTry > 0 && Date.parse(s.from) <= end && Date.parse(s.to) > start) return true;
      }
    }
    return false;
  };
}

/** The share of the log's later answers (each card's after its first) recalled: the smoothing's prior; 0.9 before any. */
function averageRecall(knowledge: Knowledge): number {
  const seen = new Set<string>();
  let later = 0;
  let recalled = 0;
  for (const r of knowledge.reviews ?? []) {
    if (!seen.has(r.card)) {
      seen.add(r.card);
      continue;
    }
    later++;
    if (r.rating > 1) recalled++;
  }
  return later === 0 ? 0.9 : recalled / later;
}

/**
 * The knowledge document with the player's initial stabilities fitted from the log (`recallFit`), when the content asks for
 * a fit (`fit`) and the log holds at least `fit.minReviews` reviews; the document itself otherwise, or when no card has a
 * usable first and second answer. Only `recallFit` changes: no card's schedule moves.
 */
export function fitRecall(knowledge: Knowledge, encompasses: readonly Encompasses[], config: RecallConfig): Knowledge {
  const reviews = knowledge.reviews ?? [];
  if (!config.fit || reviews.length < config.fit.minReviews) return knowledge;
  const pairs = firstPairs(knowledge, creditStretched(knowledge, encompasses, config));
  const initialStability = fitInitialStability(pairs, averageRecall(knowledge));
  if (!initialStability) return knowledge;
  return { ...knowledge, recallFit: { initialStability, pairs: pairs.length, at: reviews.at(-1)!.at } };
}

/** `AX-3 provisional:` the fit runs again after this many reviews since the last one (TODO(architect, R3) in core_15). */
export const REFIT_EVERY = 100;

/**
 * Whether the fit is due (core_15's wiring): once the log holds the content's `fit.minReviews` reviews, and again after each
 * further `REFIT_EVERY` reviews since the one the last fit ended on (`recallFit.at`).
 */
export function fitDue(knowledge: Knowledge, config: RecallConfig): boolean {
  const reviews = knowledge.reviews ?? [];
  if (!config.fit || reviews.length < config.fit.minReviews) return false;
  const last = knowledge.recallFit?.at;
  if (last === undefined) return true;
  return reviews.filter((r) => r.at > last).length >= REFIT_EVERY;
}
