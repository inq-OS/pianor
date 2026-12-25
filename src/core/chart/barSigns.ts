import type { Chart } from './schema.ts';

export type BarRepeat = NonNullable<Chart['barRepeats']>[number];
export type RestRun = NonNullable<Chart['restRuns']>[number];

/** What the student plays and reads in one bar of one hand, counted from the bar's start: two bars with the same text are written alike. */
function barText(chart: Chart, track: string, bar: number): string {
  const { startTick, endTick } = chart.bars[bar]!;
  const at = <T extends { tick: number }>(x: T) => ({ ...x, tick: x.tick - startTick });
  const here = <T extends { track: string; tick: number }>(list: readonly T[] | undefined) => (list ?? []).filter((x) => x.track === track && x.tick >= startTick && x.tick < endTick).map(at);
  const tuplets = (chart.tuplets ?? []).filter((t) => t.track === track && t.startTick >= startTick && t.startTick < endTick).map((t) => ({ ...t, startTick: t.startTick - startTick, endTick: t.endTick - startTick }));
  // a slur that goes past the bar stands elsewhere in the next one, so such a bar is never like it
  const slurs = (chart.slurs ?? []).filter((s) => s.track === track && s.startTick < endTick && s.endTick >= startTick).map((s) => [s.startTick - startTick, s.endTick - startTick, s.voice]);
  // in the order they are read: a quest may keep them in another
  const notes = here(chart.notes).sort((a, b) => a.tick - b.tick || a.midi - b.midi || a.voice - b.voice).map(({ tick, dur, midi, voice, spelling, tieNext, articulations, sudden, rolled, courtesy, leaning, gliss }) => [tick, dur, midi, voice, spelling.step, spelling.alter, spelling.octave, tieNext === true, [...(articulations ?? [])].sort(), sudden, rolled, courtesy, leaning, gliss]);
  return JSON.stringify([endTick - startTick, notes, here(chart.rests).map(({ tick, dur, voice }) => [tick, dur, voice]), here(chart.graces), here(chart.ornaments), tuplets, slurs]);
}

/** Whether a bar writes a finger number that the same note of the bar before does not have. */
function fingeredAnew(chart: Chart, track: string, bar: number): boolean {
  const at = (index: number) => new Map(chart.notes.filter((n) => n.track === track && n.bar === index).map((n) => [`${n.tick - chart.bars[index]!.startTick} ${n.midi}`, n.finger]));
  const before = at(bar - 1);
  return [...at(bar)].some(([note, finger]) => finger !== undefined && finger !== before.get(note));
}

/** The bars a jump leads to, where the bar before on the paper is not always the one before in the music. */
const enteredByJump = ({ repeats, roadMap }: Pick<Chart, 'repeats' | 'roadMap'>, bar: number): boolean =>
  (repeats ?? []).some((r) => r.startBar === bar || r.endings?.second.startBar === bar) || (roadMap ?? []).some((s) => s.bar === bar && (s.sign === 'segno' || s.sign === 'coda'));

/** What is wrong with a bar repeat sign (core_09.AC93), or undefined when the bar can be written with it. */
export function barRepeatProblem(chart: Chart, { track, bar }: BarRepeat): string | undefined {
  const span = chart.bars[bar], before = chart.bars[bar - 1];
  if (!span || !before) return 'a bar repeat sign needs a bar before it';
  if (enteredByJump(chart, bar)) return 'a bar repeat sign cannot stand where a repeat, an ending, a segno or a coda starts';
  const mine = chart.notes.filter((n) => n.track === track);
  const over = (line: number) => mine.some((n) => n.tieNext === true && n.tick < line && n.tick + n.dur === line);
  if (!mine.some((n) => n.bar === bar)) return 'a bar repeat sign needs notes to repeat';
  if (over(before.startTick) || over(span.startTick) || over(span.endTick)) return 'a tie cannot go into or out of a bar repeat sign';
  if (mine.some((n) => n.bar === bar && n.dynamic !== undefined)) return 'a loudness mark cannot stand in a bar repeat sign: write the bar out';
  if ([...chart.keyMap, ...chart.meterMap].some((m) => m.tick === span.startTick)) return 'a bar repeat sign cannot stand where the key or the meter changes';
  if (fingeredAnew(chart, track, bar)) return 'a bar repeat sign cannot have other finger numbers than the bar before it';
  if ((chart.clefChanges ?? []).some((c) => c.track === track && c.tick >= span.startTick && c.tick < span.endTick)) return 'a clef cannot change in a bar repeat sign';
  return barText(chart, track, bar) === barText(chart, track, bar - 1) ? undefined : 'a bar repeat sign must hold the same notes as the bar before it';
}

/**
 * The bars the staff draws as a bar repeat sign: a chart made from another (notes softened, moved or mixed) may keep the
 * marks, and a bar that is no longer the one before is written out.
 */
export const repeatedBars = (chart: Chart): readonly BarRepeat[] => (chart.barRepeats ?? []).filter((r) => barRepeatProblem(chart, r) === undefined);

/** What is wrong with a rest of many bars (core_09.AC94), or undefined. */
export function restRunProblem(chart: Pick<Chart, 'bars' | 'notes' | 'meterMap' | 'keyMap' | 'clefChanges' | 'repeats' | 'roadMap'>, { startBar, endBar }: RestRun): string | undefined {
  const first = chart.bars[startBar], last = chart.bars[endBar];
  if (!first || !last || endBar <= startBar) return 'a rest of many bars needs two bars or more, inside the piece';
  if (chart.notes.some((n) => n.tick < last.endTick && n.tick + n.dur > first.startTick)) return 'every hand rests in a rest of many bars';
  const inside = (bar: number) => bar > startBar && bar <= endBar;
  const changes = [...chart.meterMap, ...chart.keyMap, ...(chart.clefChanges ?? [])].some((m) => m.tick > first.startTick && m.tick < last.endTick);
  const signs = (chart.repeats ?? []).some((r) => [r.startBar, r.endBar + 1, ...(r.endings ? [r.endings.first.startBar, r.endings.second.endBar + 1] : [])].some(inside))
    || (chart.roadMap ?? []).some((s) => inside(s.sign === 'segno' || s.sign === 'coda' ? s.bar : s.bar + 1));
  return changes || signs ? 'a rest of many bars has no other sign inside it' : undefined;
}

/** The rests of many bars the staff draws as one. */
export const drawnRestRuns = (chart: Chart): readonly RestRun[] => (chart.restRuns ?? []).filter((r) => restRunProblem(chart, r) === undefined);

/** The bar signs of bars `from` to `to`, moved by `shift` bars; a sign whose bar before is left out is not kept, and a rest is cut to its part. */
export function barSignsIn({ barRepeats, restRuns }: Pick<Chart, 'barRepeats' | 'restRuns'>, from: number, to: number, shift: number): Pick<Chart, 'barRepeats' | 'restRuns'> {
  const repeats = (barRepeats ?? []).filter((r) => r.bar > from && r.bar <= to).map((r) => ({ ...r, bar: r.bar + shift }));
  const runs = (restRuns ?? []).map((r) => ({ startBar: Math.max(r.startBar, from), endBar: Math.min(r.endBar, to) })).filter((r) => r.endBar > r.startBar).map((r) => ({ startBar: r.startBar + shift, endBar: r.endBar + shift }));
  return { ...(repeats.length > 0 ? { barRepeats: repeats } : {}), ...(runs.length > 0 ? { restRuns: runs } : {}) };
}

/** The bar signs of charts joined into one, each already moved to its place (`barSignsIn`). */
export const joinBarSigns = (parts: readonly Pick<Chart, 'barRepeats' | 'restRuns'>[]): Pick<Chart, 'barRepeats' | 'restRuns'> =>
  barSignsIn({ barRepeats: parts.flatMap((p) => p.barRepeats ?? []), restRuns: parts.flatMap((p) => p.restRuns ?? []) }, 0, Infinity, 0);

/** `chart` without its bar signs, every bar written out. */
export function withoutBarSigns(chart: Chart): Chart {
  const plain = { ...chart };
  delete plain.barRepeats;
  delete plain.restRuns;
  return plain;
}
