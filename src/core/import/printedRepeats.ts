/**
 * The repeats a book prints, put back where a number enters the game (ft_1_59 rule 2): the corpus holds every printed bar
 * once and names the repeated ones in the meta (core_08 rule 19). A repeat between bar lines gets its signs back, so the
 * page is as printed and the game plays it twice; signs inside a bar, which no bar line of the game can carry, are played out. Pure.
 */
import { unrollRepeats } from '../chart/repeats.ts';
import { roadProblem, upbeatProblem } from '../chart/roadMap.ts';
import type { Chart } from '../chart/schema.ts';
import { meterAt, pickupTicks, ticksPerBar } from '../chart/time.ts';

export type PrintedRepeats =
  /** `writtenOut`: the bars are played out one after the other, so there are more of them than in the print. */
  | { ok: true; chart: Chart; writtenOut: boolean }
  | { ok: false; reason: string };

/** One repeat as the meta writes it: printed bars, and the last bar of its second ending. */
interface Span { text: string; from: number; to: number; second?: { from: number; to: number } }

const SPAN = /^(\d+)-(\d+)(?:\|(\d+)(?:-(\d+))?)?$/;

function readSpans(text: string): Span[] | string {
  const spans: Span[] = [];
  for (const part of text.split(',').map((s) => s.trim())) {
    const m = SPAN.exec(part);
    if (!m) return `"${part}" is not a repeat ("1-8", or "1-8|9" with a second ending)`;
    const from = Number(m[1]), to = Number(m[2]);
    if (to < from) return `the repeat "${part}" ends before it starts`;
    const second = m[3] === undefined ? undefined : { from: Number(m[3]), to: Number(m[4] ?? m[3]) };
    if (second && (second.from !== to + 1 || second.to < second.from)) return `the second ending of "${part}" must stand right after the repeat`;
    // the first ending is as long as the second, and something stands before it
    if (second && second.to - second.from + 1 > to - from) return `the first ending of "${part}" leaves no bar before it`;
    spans.push({ text: part, from, to, ...(second ? { second } : {}) });
  }
  return spans;
}

/** `chart` with the repeats `text` names ("1-8,9-16": printed bars, 0 the pick-up; "0-8,8-16": the signs stand inside bar 8, as long before its end as the pick-up; "0-8,9-17": bars 8 and 9 are that bar already cut at the sign). Repeats inside a bar are played out, and so is a D.C. al Fine to bar `fine` beside them. */
export function withPrintedRepeats(chart: Chart, text: string, fine?: number): PrintedRepeats {
  const no = (reason: string): PrintedRepeats => ({ ok: false, reason });
  const spans = readSpans(text);
  if (typeof spans === 'string') return no(spans);
  const pickup = pickupTicks(chart.bars, chart.meterMap), first = pickup > 0 ? 1 : 0, last = chart.bars.length - (pickup > 0 ? 1 : 0);
  for (const [i, s] of spans.entries()) {
    if ((s.second?.to ?? s.to) > last) return no(`the repeat "${s.text}" goes past the end: ${last} bars`);
    if (s.from === 0 && pickup === 0) return no(`the repeat "${s.text}" starts at bar 0, but there is no pick-up`);
    const before = spans[i - 1];
    if (before && (s.from < before.to || (before.second && s.from <= before.second.to))) return no(`the repeats "${before.text}" and "${s.text}" overlap`);
  }
  // a repeat from the pick-up ends as long before a bar line, and so does one that starts in the bar another ends in
  // (also where the number is written with the bar cut at the sign: a short bar, then the beats before the next bar line)
  const short = (bar: number) => { const b = chart.bars[bar]!; return b.endTick - b.startTick < ticksPerBar(meterAt(chart.meterMap, b.startTick), chart.ppq); };
  const insideBar = (s: Span, i: number) => {
    const before = spans[i - 1]?.to;
    return s.from === 0 || before === s.from || (before !== undefined && pickup > 0 && before + 1 === s.from && short(before) && short(s.from));
  };
  if (spans.some(insideBar)) {
    if (pickup === 0) return no(`"${text}" repeats from inside a bar, but there is no pick-up to say where in it`);
    if (!spans.every(insideBar) || spans.some((s) => s.second)) return no(`"${text}" mixes repeats inside a bar with others`);
    if (fine !== undefined && (fine < 1 || fine >= last)) return no(`the Fine at bar ${fine}: there are ${last} bars`);
    return playedOut(chart, spans, pickup, fine);
  }
  const index = (bar: number) => bar - 1 + first;
  const repeats = spans.map(({ from, to, second }) => ({
    startBar: index(from), endBar: index(to),
    ...(second ? { endings: { first: { startBar: index(to - (second.to - second.from)), endBar: index(to) }, second: { startBar: index(second.from), endBar: index(second.to) } } } : {}),
  }));
  return { ok: true, chart: { ...chart, repeats }, writtenOut: false };
}

/**
 * `chart` with the *Fine* its book prints at the end of bar `fine` and the D.C. al Fine at its last bar (ft_1_59 rule 2), so the
 * player goes from the last bar back to the first and stops there. After a pick-up the Fine stands inside its bar, as long before
 * the end as the pick-up (core_09.AC115). Bars are counted as in the print, and the repeats are in the chart already.
 */
export function withPrintedFine(chart: Chart, fine: number): PrintedRepeats {
  const pickup = pickupTicks(chart.bars, chart.meterMap);
  const roadMap: Chart['roadMap'] = [pickup > 0 ? { sign: 'fine', bar: fine, upbeat: pickup } : { sign: 'fine', bar: fine - 1 }, { sign: 'D.C. al Fine', bar: chart.bars.length - 1 }];
  const reason = roadProblem(roadMap, chart.repeats, chart.bars.length) ?? upbeatProblem({ ...chart, roadMap });
  return reason === undefined ? { ok: true, chart: { ...chart, roadMap }, writtenOut: false } : { ok: false, reason: `the Fine at bar ${fine}: ${reason}` };
}

/** The number with its repeats inside a bar played out: each such bar cut at its sign, the stretches played twice, then once more to the *Fine* at bar `fine`, the halves joined again. */
function playedOut(chart: Chart, spans: readonly Span[], pickup: number, fine?: number): PrintedRepeats {
  const full = (tick: number) => ticksPerBar(meterAt(chart.meterMap, tick), chart.ppq);
  // printed bar n is bar n of the chart, as the pick-up is bar 0; a short last bar ends at its sign
  const cuts = new Map([...spans.map(({ to }) => to), ...(fine === undefined ? [] : [fine])].flatMap((to) => {
    const bar = chart.bars[to]!;
    return bar.endTick - bar.startTick === full(bar.startTick) ? [[to, bar.endTick - pickup] as const] : [];
  }));
  for (const [bar, at] of cuts) {
    if (chart.notes.some((n) => n.tick < at && n.tick + n.dur > at)) return { ok: false, reason: `a note sounds over the repeat sign inside bar ${bar}` };
  }
  const at = [...cuts.values()];
  const bars = chart.bars.flatMap(({ startTick, endTick }, i) => {
    const cut = cuts.get(i);
    return cut === undefined ? [{ startTick, endTick }] : [{ startTick, endTick: cut }, { startTick: cut, endTick }];
  }).map((b, index) => ({ index, ...b }));
  const barOf = (all: Chart['bars'], tick: number) => all.findIndex((b) => tick >= b.startTick && tick < b.endTick);
  const rests = chart.rests.flatMap((r) => {
    const cut = at.find((c) => r.tick < c && r.tick + r.dur > c);
    return cut === undefined ? [r] : [{ ...r, dur: cut - r.tick }, { ...r, tick: cut, dur: r.tick + r.dur - cut }];
  });
  const placed = <T extends { tick: number }>(all: Chart['bars'], xs: readonly T[]) => xs.map((x) => ({ ...x, bar: barOf(all, x.tick) }));
  let from = 0;
  const repeats = spans.map(({ to }) => {
    const endTick = cuts.get(to) ?? chart.bars[to]!.endTick, startBar = from, endBar = bars.findIndex((b) => b.endTick === endTick);
    from = endBar + 1;
    return { startBar, endBar };
  });
  const roadMap: Chart['roadMap'] = fine === undefined ? undefined : [{ sign: 'fine', bar: bars.findIndex((b) => b.endTick === cuts.get(fine)) }, { sign: 'D.C. al Fine', bar: bars.length - 1 }];
  const lost = roadProblem(roadMap ?? [], repeats, bars.length);
  if (lost !== undefined) return { ok: false, reason: `the Fine at bar ${fine}: ${lost}` };
  const played = unrollRepeats({ ...chart, bars, notes: placed(bars, chart.notes), rests: placed(bars, rests), phrases: [], repeats, ...(roadMap ? { roadMap } : {}) }).chart;
  const joined: Chart['bars'] = [];
  for (const { startTick, endTick } of played.bars) {
    const before = joined.at(-1), whole = ticksPerBar(meterAt(played.meterMap, startTick), played.ppq);
    const halves = before && before.endTick - before.startTick < whole && endTick - startTick < whole && endTick - before.startTick === whole;
    if (halves) before.endTick = endTick;
    else joined.push({ index: joined.length, startTick, endTick });
  }
  // the keys a chart does without are left out, not undefined, so it compares and writes as any chart
  const out = Object.fromEntries(Object.entries(played).filter(([, v]) => v !== undefined)) as Chart;
  return { ok: true, chart: { ...out, bars: joined, notes: placed(joined, played.notes), rests: placed(joined, played.rests) }, writtenOut: true };
}
