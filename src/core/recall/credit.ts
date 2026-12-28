/**
 * Credit down the encompassing links (core_15 rule 4, d327; Math Academy's fractional implicit repetition, program-curriculum
 * section 8): evidence on a topic gives each recall card whose topic it encompasses a part of a review, the link's weight
 * times the record's share right, so a student who practises the scale is asked less often for the steps under it. A part
 * of a review moves the card a part of the way from its schedule to the one a good review then would give: the due day
 * pushed back, never forward, the stability raised, never lowered. A card credited long before it was due gets little: the
 * part is scaled by the share of its interval already gone. Pure: no DOM, no engine; time from the records (ISO strings).
 *
 * A play of a piece credits only for the bars it still read (`readCredit`): one played by heart tells nothing of the topics
 * in it, and would keep their cards away for good.
 *
 * `AX-3 provisional:` the credit walks down the chain of links, the weights multiplied, the strongest path kept; a record on
 * a card's own topic credits it by the content's `sameTopic` weight (a played piece gives its own topics review credit,
 * program-curriculum choice 3); a record on several topics credits a card once, by its strongest link; a card never
 * reviewed takes no credit (its first review is asked, so FSRS starts from a real answer); a credit is not a review, so it
 * is not written to the review log (the fitting of slice 4 and the median answer time read answers only, and the day's room
 * for cards is not used up); a full credit counts as a good review (3).
 */
import type { Evidence } from '../knowledge/evidence';
import type { Credit } from '../knowledge/knowledge';
import type { Encompasses, TopicId } from '../knowledge/topics';
import { nextSchedule, type CardSchedule } from './fsrs';
import type { RecallConfig } from './recall';

/** For each topic, the topics it encompasses down the chain and the weight of the strongest path to each. */
export type CreditLinks = ReadonlyMap<TopicId, ReadonlyMap<TopicId, number>>;

/** The links walked down the chain, weights multiplied, the strongest path kept; a weight of 0 carries nothing. */
export function creditLinks(encompasses: readonly Encompasses[]): CreditLinks {
  const direct = new Map<TopicId, Encompasses[]>();
  for (const e of encompasses) direct.set(e.from, [...(direct.get(e.from) ?? []), e]);
  const reached = new Map<TopicId, Map<TopicId, number>>();
  const reach = (from: TopicId): Map<TopicId, number> => {
    const known = reached.get(from);
    if (known) return known;
    const out = new Map<TopicId, number>();
    // set before the walk: the topic graph refuses a loop (core_14.AC1), and one would stop here
    reached.set(from, out);
    const keep = (to: TopicId, weight: number) => {
      if (weight > (out.get(to) ?? 0)) out.set(to, weight);
    };
    for (const link of direct.get(from) ?? []) {
      keep(link.to, link.weight);
      for (const [to, weight] of reach(link.to)) keep(to, link.weight * weight);
    }
    return out;
  };
  const links = new Map<TopicId, ReadonlyMap<TopicId, number>>();
  for (const from of direct.keys()) {
    const out = reach(from);
    if (out.size > 0) links.set(from, out);
  }
  return links;
}

/** The rating a full credit counts as: good. */
const CREDIT_RATING = 3;

/**
 * A card's schedule after `amount` (0..1) of a review at `at`: scaled by the share of its interval gone (to the power
 * `earlyPower`), it moves due day and stability that part of the way to a good review's; never forward, never lower. The
 * schedule itself when nothing moves: a card never reviewed, a time before its last review, or no amount.
 */
export function creditSchedule(s: CardSchedule, amount: number, at: string, retention: number, earlyPower: number): CardSchedule {
  if (!(amount > 0) || s.reps === 0 || !s.last) return s;
  const last = Date.parse(s.last);
  const due = Date.parse(s.due);
  const interval = due - last;
  const gone = interval > 0 ? Math.min(1, Math.max(0, (Date.parse(at) - last) / interval)) : 1;
  const part = Math.min(1, amount) * gone ** earlyPower;
  if (!(part > 0)) return s;
  const full = nextSchedule(s, CREDIT_RATING, at, retention);
  const later = Date.parse(full.due) - due;
  const pushed = later > 0 ? Math.round(due + part * later) : due;
  const stability = full.stability > s.stability ? s.stability + part * (full.stability - s.stability) : s.stability;
  if (pushed === due && stability === s.stability) return s;
  return { ...s, due: new Date(pushed).toISOString(), stability };
}

/**
 * The credit as `addEvidence` runs it (core_15.AC3), from the graph's encompassing links and the content's numbers; none
 * when the content has no `credit` (a recall file from before it). Each record, in order, credits every card but the one it
 * reviewed (a recall record's ref is its card); the document itself when no card moved. Only the cards change (AC5).
 */
export function recallCredit(encompasses: readonly Encompasses[], config: RecallConfig): Credit | undefined {
  const numbers = config.credit;
  if (!numbers) return undefined;
  const links = creditLinks(encompasses);
  const weight = (record: Evidence, topic: TopicId) =>
    Math.max(0, ...record.topics.map((t) => (t === topic ? numbers.sameTopic : (links.get(t)?.get(topic) ?? 0))));
  return (knowledge, records) => {
    let cards = knowledge.cards ?? [];
    let moved = false;
    for (const record of records) {
      if (record.items === 0) continue;
      const share = record.firstTry / record.items;
      cards = cards.map((card) => {
        if (card.id === record.ref) return card;
        const fsrs = creditSchedule(card.fsrs, weight(record, card.topic) * share, record.at, config.retention, numbers.earlyPower);
        if (fsrs === card.fsrs) return card;
        moved = true;
        return { ...card, fsrs };
      });
    }
    return moved ? { ...knowledge, cards } : knowledge;
  };
}

/**
 * The credit of one play whose record is `read` where only its bars still read count (ft_1_51 rule 1; null: it was all by
 * heart): that record's, whatever is kept as evidence.
 */
export const readCredit = (credit: Credit | undefined, read: Evidence | null): Credit | undefined => credit && ((knowledge) => (read ? credit(knowledge, [read]) : knowledge));
