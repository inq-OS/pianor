import { chordInForce } from './chordSymbols.ts';
import { barSignsIn } from './barSigns.ts';
import { clefsIn, withClefs } from './clefs.ts';
import { directionsIn } from './directions.ts';
import { dynamicsBefore } from './dynamics.ts';
import { markLeft } from './loudness.ts';
import { chartSchema, type Chart } from './schema.ts';
import { barLeads, printedBar } from './shortBars.ts';
import { swingPhase } from './swing.ts';

/** Keep the map entries that apply from `offset` to `end`: the one in force at `offset` becomes tick 0, later ones move back. */
function shiftMap<T extends { tick: number }>(map: readonly T[], offset: number, end: number): T[] {
  let current = map[0]!;
  for (const entry of map) if (entry.tick <= offset) current = entry;
  const later = map.filter((entry) => entry.tick > offset && entry.tick < end);
  return [{ ...current, tick: 0 }, ...later.map((entry) => ({ ...entry, tick: entry.tick - offset }))];
}

/**
 * A section of a chart (`firstBar` to `lastBar`, 0-based and inclusive) as a chart of its own, starting at tick 0, so practice,
 * the staff and the judges treat it like any piece. A note tied into the next bar after the section ends with the section.
 * Its id says which bars it is, and it is never the piece itself: the game gives no XP for it (`docs/features/core_03-section-repeat-and-tempo-percent.md`).
 */
export function sliceChart(chart: Chart, firstBar: number, lastBar: number): Chart {
  const known = sections.get(chart) ?? new Map<string, Chart>();
  sections.set(chart, known);
  const key = `${firstBar}-${lastBar}`;
  const found = known.get(key);
  if (found) return found;
  const section = cut(chart, firstBar, lastBar);
  if (known.size >= SECTIONS_KEPT) known.clear();
  known.set(key, section);
  return section;
}

/**
 * The sections cut from each chart, kept while the chart is: a lesson, an exchange and the auto-player ask for the same bars
 * again and again, and cutting and checking them was over half of such a run. A chart is never changed once made. A long
 * piece has thousands of sections, so only so many are kept.
 */
const sections = new WeakMap<Chart, Map<string, Chart>>();
const SECTIONS_KEPT = 64;

function cut(chart: Chart, firstBar: number, lastBar: number): Chart {
  if (!Number.isInteger(firstBar) || !Number.isInteger(lastBar) || firstBar < 0 || lastBar >= chart.bars.length || firstBar > lastBar) {
    throw new Error(`a section is bars ${firstBar} to ${lastBar} of 0 to ${chart.bars.length - 1}`);
  }
  const offset = chart.bars[firstBar]!.startTick;
  const end = chart.bars[lastBar]!.endTick;
  const inside = (bar: number) => bar >= firstBar && bar <= lastBar;

  const notes = chart.notes.filter((n) => inside(n.bar)).map((n) => {
    const { tieNext, ...rest } = n;
    const tiedOut = tieNext === true && n.tick + n.dur >= end; // its continuation is not in the section
    return { ...rest, tick: n.tick - offset, bar: n.bar - firstBar, ...(tieNext && !tiedOut ? { tieNext } : {}) };
  });
  const before = dynamicsBefore(chart.notes.map((n) => ({ ...n, dynamic: markLeft(n) })), offset, chart.dynamicsBefore);
  const midis = notes.map((n) => n.midi);
  const phrases = chart.phrases
    .filter((p) => p.endBar >= firstBar && p.startBar <= lastBar)
    .map((p) => ({ name: p.name, startBar: Math.max(p.startBar, firstBar) - firstBar, endBar: Math.min(p.endBar, lastBar) - firstBar }));

  const section = chartSchema.parse({
    ...chart,
    id: `${chart.id}#bars-${firstBar + 1}-${lastBar + 1}`,
    // the id keeps its index-based name (it is a key); the title numbers bars as printed, a pick-up 0 (core_09.AC25)
    title: sectionTitle(chart, firstBar, lastBar),
    tempoMap: shiftMap(chart.tempoMap, offset, end),
    meterMap: shiftMap(chart.meterMap, offset, end),
    keyMap: shiftMap(chart.keyMap, offset, end),
    // the written chords (ft_1_81 rule 7) name the whole piece's bars
    chords: undefined,
    leadBefore: undefined,
    swingFrom: undefined,
    dynamicsBefore: before.length > 0 ? before : undefined,
    // the section starts in the clef its staff is in there (core_09.AC90)
    ...(chart.clefChanges ? { clefChanges: undefined, ...withClefs(chart.tracks, clefsIn(chart, offset, end, -offset)) } : {}),
    notes,
    rests: chart.rests.filter((r) => inside(r.bar)).map((r) => ({ ...r, tick: r.tick - offset, bar: r.bar - firstBar })),
    bars: chart.bars.slice(firstBar, lastBar + 1).map((b, i) => ({ index: i, startTick: b.startTick - offset, endTick: b.endTick - offset })),
    phrases,
    // a repeat the section holds whole, its endings too, stays; one it cuts is played once (core_09.AC20, core_09.AC48)
    repeats: chart.repeats?.filter((r) => r.startBar >= firstBar && (r.endings?.second.endBar ?? r.endBar) <= lastBar).map((r) => {
      const span = (b: { startBar: number; endBar: number }) => ({ startBar: b.startBar - firstBar, endBar: b.endBar - firstBar });
      return { ...span(r), ...(r.endings ? { endings: { first: span(r.endings.first), second: span(r.endings.second) } } : {}) };
    }),
    // the signs of the road hold for the whole piece: a section is played straight through (core_09.AC92)
    ...(chart.roadMap && (firstBar > 0 || lastBar < chart.bars.length - 1) ? { roadMap: undefined } : {}),
    ...(chart.barRepeats || chart.restRuns ? { barRepeats: undefined, restRuns: undefined, ...barSignsIn(chart, firstBar, lastBar, -firstBar) } : {}),
    // a slur the section holds whole is kept and moved; one it cuts is left out, as its ends must be notes (core_09.AC26)
    ...(chart.slurs ? { slurs: chart.slurs.filter((s) => s.startTick >= offset && s.endTick < end).map((s) => ({ ...s, startTick: s.startTick - offset, endTick: s.endTick - offset })) } : {}),
    // a grace goes with its main note: kept and moved when that note is in the section (core_09.AC32)
    ...(chart.graces ? { graces: chart.graces.filter((g) => g.tick >= offset && g.tick < end).map((g) => ({ ...g, tick: g.tick - offset })) } : {}),
    // an ornament goes with its note, as a grace does (core_09.AC60)
    ...(chart.ornaments ? { ornaments: chart.ornaments.filter((o) => o.tick >= offset && o.tick < end).map((o) => ({ ...o, tick: o.tick - offset })) } : {}),
    // a tuplet lies inside one bar (core_09.AC49): kept and moved when its bar is in the section
    ...(chart.tuplets ? { tuplets: chart.tuplets.filter((t) => t.startTick >= offset && t.endTick < end).map((t) => ({ ...t, startTick: t.startTick - offset, endTick: t.endTick - offset })) } : {}),
    ...(chart.directions ? { directions: directionsIn([...chordInForce(chart.directions, offset), ...chart.directions], offset, end, -offset) } : {}),
    range: midis.length > 0 ? { low: Math.min(...midis), high: Math.max(...midis) } : chart.range,
  });
  // the bars of a section cannot tell a pick-up from the first half of a cut bar (core_09.AC116)
  const lead = barLeads(chart)[firstBar]!;
  // it swings on the beats of the whole piece (core_09.AC80)
  const beat = (((swingPhase(chart) - offset) % chart.ppq) + chart.ppq) % chart.ppq;
  const led = lead === barLeads(section)[0] ? section : { ...section, leadBefore: lead };
  return !chart.swing || beat === swingPhase(section) ? led : { ...led, swingFrom: beat };
}

/** A section's title: the piece's with the bars it holds; the piece's alone when it holds them all. */
function sectionTitle(chart: Chart, firstBar: number, lastBar: number): string {
  if (firstBar === 0 && lastBar === chart.bars.length - 1) return chart.title;
  const first = printedBar(chart, firstBar), last = printedBar(chart, lastBar);
  return firstBar === lastBar ? `${chart.title} (bar ${first})` : `${chart.title} (bars ${first} to ${last})`;
}

/** True for the chart `sliceChart` made. */
export const isSection = (chart: Chart): boolean => chart.id.includes('#bars-');

/**
 * True when bars `firstBar` to `lastBar` hold at least one note the player presses (a note of a play track). A section without
 * one would never finish, so the practice screen refuses it: rests only, or only the accompaniment.
 */
export function sectionHasNotes(chart: Chart, firstBar: number, lastBar: number): boolean {
  const played = new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
  return chart.notes.some((n) => played.has(n.track) && n.bar >= firstBar && n.bar <= lastBar);
}
