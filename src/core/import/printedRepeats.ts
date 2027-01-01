/**
 * The repeats a book prints, put back where a number enters the game (ft_1_59 rule 2): the corpus holds every printed bar
 * once and names the repeated ones in the meta (core_08 rule 19). A repeat between bar lines gets its signs back, so the
 * page is as printed and the game plays it twice; where the signs stand inside a bar, the bar is cut in two there (core_09.AC116). Pure.
 */
import { withoutBarSigns } from '../chart/barSigns.ts';
import { roadProblem, upbeatProblem } from '../chart/roadMap.ts';
import type { Chart } from '../chart/schema.ts';
import { partedBars, printedNumbers } from '../chart/shortBars.ts';
import { meterAt, pickupTicks, ticksPerBar } from '../chart/time.ts';

export type PrintedRepeats =
  | { ok: true; chart: Chart }
  | { ok: false; reason: string };

/** One repeat as the meta writes it: printed bars, its second ending, and the bar its first ending starts at. */
interface Span { text: string; from: number; to: number; second?: { from: number; to: number }; first?: number }

const SPAN = /^(\d+)-(\d+)(?:\|(\d+)(?:-(\d+))?)?$/;
/** Both endings written out ("2-7|8-9|10"), as they must be when they are not as long as each other. */
const ENDINGS = /^(\d+)-(\d+)\|(\d+)(?:-(\d+))?(\|\d+(?:-\d+)?)$/;

function readSpans(text: string): Span[] | string {
  const spans: Span[] = [];
  for (const part of text.split(',').map((s) => s.trim())) {
    const both = ENDINGS.exec(part), first = both ? Number(both[3]) : undefined;
    if (both && first !== Number(both[2]) + 1) return `the first ending of "${part}" must stand right after the bars it ends`;
    if (both && (Number(both[2]) < Number(both[1]) || Number(both[4] ?? both[3]) < first!)) return `the repeat "${part}" ends before it starts`;
    const m = SPAN.exec(both ? `${both[1]}-${both[4] ?? both[3]}${both[5]}` : part);
    if (!m) return `"${part}" is not a repeat ("1-8", or "1-8|9" with a second ending)`;
    const from = Number(m[1]), to = Number(m[2]);
    if (to < from) return `the repeat "${part}" ends before it starts`;
    const second = m[3] === undefined ? undefined : { from: Number(m[3]), to: Number(m[4] ?? m[3]) };
    if (second && (second.from !== to + 1 || second.to < second.from)) return `the second ending of "${part}" must stand right after the repeat`;
    // the first ending is as long as the second, and something stands before it
    if (second && first === undefined && second.to - second.from + 1 > to - from) return `the first ending of "${part}" leaves no bar before it`;
    spans.push({ text: part, from, to, ...(second ? { second } : {}), ...(first === undefined ? {} : { first }) });
  }
  return spans;
}

/** `chart` with the repeats `text` names ("1-8,9-16": printed bars, 0 the pick-up; "0-8,8-16": the signs stand inside bar 8, as long before its end as the pick-up). A bar with signs inside is cut in two there, and so is the bar `fine` of a D.C. al Fine beside them. */
export function withPrintedRepeats(chart: Chart, text: string, fine?: number): PrintedRepeats {
  const no = (reason: string): PrintedRepeats => ({ ok: false, reason });
  const spans = readSpans(text);
  if (typeof spans === 'string') return no(spans);
  const numbers = printedNumbers(chart);
  if (isCut(chart)) return signsAtCuts(chart, spans, numbers);
  const pickup = pickupTicks(chart.bars, chart.meterMap), first = pickup > 0 ? 1 : 0, last = chart.bars.length - (pickup > 0 ? 1 : 0);
  for (const [i, s] of spans.entries()) {
    if ((s.second?.to ?? s.to) > last) return no(`the repeat "${s.text}" goes past the end: ${last} bars`);
    if (s.from === 0 && pickup === 0) return no(`the repeat "${s.text}" starts at bar 0, but there is no pick-up`);
    const before = spans[i - 1];
    if (before && (s.from < before.to || (before.second && s.from <= before.second.to))) return no(`the repeats "${before.text}" and "${s.text}" overlap`);
  }
  // a repeat from the pick-up ends as long before a bar line, and so does one that starts in the bar another ends in; the first may follow a part played once
  // the only repeat of a number whose last bar lacks the pick-up starts with that pick-up, inside its bar
  const end = chart.bars.at(-1)!, lacks = pickup > 0 && end.endTick - end.startTick + pickup === ticksPerBar(meterAt(chart.meterMap, end.startTick), chart.ppq);
  const alone = (s: Span) => spans.length === 1 && lacks && s.from > 1 && s.to === last && !s.second;
  const insideBar = (s: Span, i: number) => s.from === 0 || alone(s) || spans[i - 1]?.to === s.from || (i === 0 && spans[1]?.from === s.to);
  if (spans.some(insideBar)) {
    if (pickup === 0) return no(`"${text}" repeats from inside a bar, but there is no pick-up to say where in it`);
    if (!spans.every(insideBar) || spans.some((s) => s.second)) return no(`"${text}" mixes repeats inside a bar with others`);
    if (fine !== undefined && (fine < 1 || fine >= last)) return no(`the Fine at bar ${fine}: there are ${last} bars`);
    return cutAtSigns(chart, spans, pickup, fine);
  }
  const index = (bar: number) => bar - 1 + first;
  const repeats = spans.map(({ from, to, second, first: opens }) => ({
    startBar: index(from), endBar: index(to),
    ...(second ? { endings: { first: { startBar: index(opens ?? to - (second.to - second.from)), endBar: index(to) }, second: { startBar: index(second.from), endBar: index(second.to) } } } : {}),
  }));
  return { ok: true, chart: { ...chart, repeats } };
}

/**
 * `chart` with the *Fine* its book prints at the end of bar `fine` and the D.C. al Fine at its last bar (ft_1_59 rule 2), so the
 * player goes from the last bar back to the first and stops there. With a `segno` the player goes back to that sign (D.S. al Fine), printed at the
 * start of its bar, or inside a bar the chart holds in two: there the sign is always taken to stand at the cut, never at the start. After a pick-up the Fine stands inside its bar, as long before
 * the end as the pick-up (core_09.AC115). Bars are counted as in the print, and the repeats are in the chart already.
 */
export function withPrintedFine(chart: Chart, fine: number, segno?: number): PrintedRepeats {
  const pickup = pickupTicks(chart.bars, chart.meterMap), numbers = printedNumbers(chart);
  if (segno !== undefined && (segno > fine || !numbers.includes(segno))) return { ok: false, reason: `the segno at bar ${segno}: it stands in no bar before the Fine at bar ${fine}` };
  const end: NonNullable<Chart['roadMap']>[number] = isCut(chart) ? { sign: 'fine', bar: numbers.indexOf(fine) } : pickup > 0 ? { sign: 'fine', bar: fine, upbeat: pickup } : { sign: 'fine', bar: fine - 1 };
  const last = chart.bars.length - 1;
  const roadMap: Chart['roadMap'] = segno === undefined ? [end, { sign: 'D.C. al Fine', bar: last }] : [{ sign: 'segno', bar: numbers.lastIndexOf(segno) }, end, { sign: 'D.S. al Fine', bar: last }];
  const reason = roadProblem(roadMap, chart.repeats, chart.bars.length) ?? upbeatProblem({ ...chart, roadMap });
  return reason === undefined ? { ok: true, chart: { ...chart, roadMap } } : { ok: false, reason: `the Fine at bar ${fine}: ${reason}` };
}

/** Whether the corpus holds the bars at the repeat signs short already, as a score file with such signs does: a bar of the print in two, or the end of a part that lacks its pick-up. */
const isCut = (chart: Chart): boolean => partedBars(chart).bars.some((b, i, all) => i > 0 && i < all.length - 1 && b.length < b.whole);

/** A second ending starts right after the first. One bar long it ends there: two endings of half a bar each count as one bar in `numbers`, so its own number may stand at the next part's pick-up. */
const secondAt = (startBar: number, { from, to }: Pick<Span, 'from' | 'to'>, numbers: readonly number[]) => ({ startBar, endBar: to === from ? startBar : numbers.indexOf(to) });

/** The repeats of a number whose bars are cut already: one that starts at a cut bar starts with its second half, one that ends there, or a second ending, with its first. */
function signsAtCuts(chart: Chart, spans: readonly Span[], numbers: readonly number[]): PrintedRepeats {
  const range = ({ from, to }: Pick<Span, 'from' | 'to'>) => ({ startBar: numbers.lastIndexOf(from), endBar: numbers.indexOf(to) });
  const repeats: NonNullable<Chart['repeats']> = [];
  for (const s of spans) {
    const span = range(s), second = s.second && secondAt(span.endBar + 1, s.second, numbers), before = repeats.at(-1);
    if (span.startBar < 0 || span.endBar < span.startBar || (second && (second.endBar < second.startBar || second.endBar >= numbers.length))) return { ok: false, reason: `the repeat "${s.text}" does not fit bars ${numbers[0]!} to ${numbers.at(-1)!}` };
    if (before && span.startBar <= (before.endings?.second.endBar ?? before.endBar)) return { ok: false, reason: `the repeat "${s.text}" overlaps the one before it` };
    repeats.push({ ...span, ...(second ? { endings: { first: { startBar: s.first === undefined ? span.endBar - (second.endBar - second.startBar) : numbers.indexOf(s.first), endBar: span.endBar }, second } } : {}) });
  }
  return { ok: true, chart: { ...chart, repeats } };
}

/** The number with its repeats inside a bar: each such bar cut in two at its sign, the second half the pick-up of the next part, and so the bar of the *Fine*. */
function cutAtSigns(chart: Chart, spans: readonly Span[], pickup: number, fine?: number): PrintedRepeats {
  const full = (tick: number) => ticksPerBar(meterAt(chart.meterMap, tick), chart.ppq);
  // printed bar n is bar n of the chart, as the pick-up is bar 0; a short last bar ends at its sign
  const lead = spans[0]!.from;
  const cuts = new Map([...(lead > 0 ? [lead] : []), ...spans.map(({ to }) => to), ...(fine === undefined ? [] : [fine])].flatMap((to) => {
    const bar = chart.bars[to]!;
    return bar.endTick - bar.startTick === full(bar.startTick) ? [[to, bar.endTick - pickup] as const] : [];
  }));
  for (const [bar, at] of cuts) {
    if (chart.notes.some((n) => n.tick < at && (n.tick + n.dur > at || (n.tick + n.dur === at && n.tieNext)))) return { ok: false, reason: `a note sounds over the repeat sign inside bar ${bar}` };
  }
  const at = [...cuts.values()];
  const bars = chart.bars.flatMap(({ startTick, endTick }, i) => {
    const cut = cuts.get(i);
    return cut === undefined ? [{ startTick, endTick }] : [{ startTick, endTick: cut }, { startTick: cut, endTick }];
  }).map((b, index) => ({ index, ...b }));
  const placed = <T extends { tick: number }>(xs: readonly T[]) => xs.map((x) => ({ ...x, bar: bars.findIndex((b) => x.tick >= b.startTick && x.tick < b.endTick) }));
  const rests = chart.rests.flatMap((r) => {
    const cut = at.find((c) => r.tick < c && r.tick + r.dur > c);
    return cut === undefined ? [r] : [{ ...r, dur: cut - r.tick }, { ...r, tick: cut, dur: r.tick + r.dur - cut }];
  });
  let from = lead > 0 ? bars.findIndex((b) => b.startTick === cuts.get(lead)) : 0;
  const repeats = spans.map(({ to }) => {
    const endTick = cuts.get(to) ?? chart.bars[to]!.endTick, startBar = from, endBar = bars.findIndex((b) => b.endTick === endTick);
    from = endBar + 1;
    return { startBar, endBar };
  });
  const roadMap: Chart['roadMap'] = fine === undefined ? undefined : [{ sign: 'fine', bar: bars.findIndex((b) => b.endTick === cuts.get(fine)) }, { sign: 'D.C. al Fine', bar: bars.length - 1 }];
  const lost = roadProblem(roadMap ?? [], repeats, bars.length);
  if (lost !== undefined) return { ok: false, reason: `the Fine at bar ${fine}: ${lost}` };
  // a phrase is named by printed bars, so its own ends say on which side of a cut they lie
  const toBar = (bar: number, end: boolean) => bars.findIndex((b) => (end ? b.endTick === (cuts.get(bar) ?? chart.bars[bar]!.endTick) : b.startTick === (cuts.get(bar - 1) ?? chart.bars[bar]!.startTick)));
  const phrases = chart.phrases.map((p) => ({ ...p, startBar: toBar(p.startBar, false), endBar: toBar(p.endBar, true) }));
  // a slur over the sign cannot be played into the repeat: it goes
  const slurs = chart.slurs?.filter((x) => !at.some((c) => x.startTick < c && x.endTick >= c));
  return { ok: true, chart: { ...withoutBarSigns(chart), bars, notes: placed(chart.notes), rests: placed(rests), phrases, repeats, ...(slurs ? { slurs } : {}), ...(roadMap ? { roadMap } : {}) } };
}
