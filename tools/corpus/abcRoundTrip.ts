/**
 * The measure of the game's note writer (ft_Y_04 slice 2): a chart is written as the game's ABC (`chartToAbc`), compiled
 * back (`compilePiece`) and its notes compared with the chart's own. A piece passes when every played note comes back
 * with its hand, pitch, start and length. Run over the open corpus files after each change to the writer
 * (`abc-roundtrip-cli.ts`). Pure.
 */
import type { Chart, ChartNote, PieceMeta } from '../../src/core/chart/index.ts';
import { chartToAbc } from '../../src/core/import/toAbc.ts';
import { compilePiece } from '../../src/core/piece/compile.ts';

export type RoundTrip =
  | { kind: 'same'; warnings: string[] }
  | { kind: 'refused'; reasons: string[] }
  | { kind: 'not-compiled'; errors: string[] }
  | { kind: 'changed'; missing: number; extra: number; first: string };

/**
 * The keys a chart has the student play, as `hand bar at midi dur`: `at` counted from the bar's first onset, so a bar
 * written with rests in front still matches. As on a piano, one key struck twice at once is one note held for the longer
 * one, and a held key struck again is let go when it is struck.
 */
export function playedKeys(chart: Chart): string[] {
  const hand = new Map(chart.tracks.map((t) => [t.id, t.hand]));
  const tied = chart.notes.filter((n) => hand.get(n.track) === 'RH' || hand.get(n.track) === 'LH');
  // a tie chain is one key held: one note as long as the chain
  const continued = new Set<ChartNote>();
  const notes = tied.flatMap((n) => {
    if (continued.has(n)) return [];
    let dur = n.dur;
    for (let at = n; at.tieNext; ) {
      const next = tied.find((x) => x.track === at.track && x.midi === at.midi && x.tick === at.tick + at.dur && !continued.has(x));
      if (!next) break;
      continued.add(next);
      dur += next.dur;
      at = next;
    }
    return [{ ...n, dur }];
  });
  const held = new Map<string, { tick: number; dur: number; bar: number }>();
  for (const n of notes) {
    const key = `${hand.get(n.track)} ${n.tick} ${n.midi}`;
    const had = held.get(key);
    if (!had || n.dur > had.dur) held.set(key, { tick: n.tick, dur: n.dur, bar: n.bar });
  }
  const list = [...held.entries()].map(([key, v]) => ({ h: key.split(' ')[0]!, midi: Number(key.split(' ')[2]), ...v }));
  for (const a of list) {
    const again = list.filter((b) => b.h === a.h && b.midi === a.midi && b.tick > a.tick && b.tick < a.tick + a.dur).sort((x, y) => x.tick - y.tick)[0];
    if (again) a.dur = again.tick - a.tick;
  }
  const firstInBar = new Map<number, number>();
  for (const a of list) firstInBar.set(a.bar, Math.min(firstInBar.get(a.bar) ?? Infinity, a.tick));
  return list.map((a) => `${a.h} ${a.bar} ${a.tick - firstInBar.get(a.bar)!} ${a.midi} ${a.dur}`).sort();
}

/** What the subset refuses, in short, so a run can count the causes (the words after the place). */
export function reasonOf(what: string): string {
  return what.replace(/\s*\(.*$/, '').replace(/^bar \d+ is/, 'a bar is').replace(/inside bar \d+.*$/, 'inside a bar');
}

/** One chart written as ABC and compiled back. */
export function roundTrip(chart: Chart, meta: PieceMeta): RoundTrip {
  const written = chartToAbc(chart);
  if (!written.ok) {
    const reasons = written.problems.length > 0 ? [...new Set(written.problems.map((p) => reasonOf(p.what)))] : [reasonOf(written.reason)];
    return { kind: 'refused', reasons };
  }
  const back = compilePiece({ abc: written.abc, meta: JSON.stringify(meta) });
  if (!back.chart) return { kind: 'not-compiled', errors: back.diagnostics.filter((d) => d.severity === 'error').map((d) => `${d.line ?? ''} ${d.message}`) };
  const before = playedKeys(chart);
  const after = playedKeys(back.chart);
  const afterSet = new Set(after);
  const beforeSet = new Set(before);
  const missing = before.filter((k) => !afterSet.has(k));
  const extra = after.filter((k) => !beforeSet.has(k));
  if (missing.length === 0 && extra.length === 0) return { kind: 'same', warnings: written.warnings };
  return { kind: 'changed', missing: missing.length, extra: extra.length, first: `missing ${missing[0] ?? '-'}, extra ${extra[0] ?? '-'}` };
}
