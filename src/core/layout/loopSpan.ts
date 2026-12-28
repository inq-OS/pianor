/**
 * Where a missed note's loop stands on the staff (ft_1_32 rule 24): its notes in full ink inside one frame a line, the rest of
 * their bars faint like the bars outside a learning run. Pure: spans in layout pixels for the view to frame and to veil.
 */
import type { Chart } from '../chart';
import type { CoverSpan } from './sightCover';
import type { StaffLayout } from './staffTypes';

/** Room left clear beside the loop's outer heads, for an accidental or a dot: in staff spaces. AX-3 provisional. */
const LOOP_CLEAR = 1.4;

/** The loop's stretch of a line, with the highest and lowest ink of its heads: a frame round it holds notes on ledger lines too. */
export interface LoopStretch extends CoverSpan {
  top: number;
  bottom: number;
}

export interface LoopSpans {
  inside: LoopStretch[];
  outside: CoverSpan[];
}

/** The loop from tick `from` to tick `to` of the chart drawn: `inside` its notes, `outside` what is left of their bars, by line. */
export function loopSpans(layout: StaffLayout, chart: Chart, loop: { from: number; to: number }): LoopSpans {
  const inside: LoopStretch[] = [];
  const outside: CoverSpan[] = [];
  const room = LOOP_CLEAR * layout.staffSpace;
  for (const { index: system } of layout.systems) {
    const heads = layout.notes.filter((n) => n.system === system && chart.notes[n.index]!.tick >= loop.from && chart.notes[n.index]!.tick <= loop.to);
    if (heads.length === 0) continue;
    const held = new Set(heads.map((n) => n.bar));
    const bars = layout.bars.filter((b) => b.system === system && b.index >= Math.min(...held) && b.index <= Math.max(...held));
    const start = Math.min(...bars.map((b) => b.x)), end = Math.max(...bars.map((b) => b.x + b.width));
    // a note standing just outside the loop is never half in the frame
    const others = layout.notes.filter((n) => n.system === system && !heads.includes(n)).map((n) => n.x);
    const first = Math.min(...heads.map((n) => n.x)), last = Math.max(...heads.map((n) => n.x));
    const before = Math.max(start, ...others.filter((x) => x < first).map((x) => (x + first) / 2));
    const after = Math.min(end, ...others.filter((x) => x > last).map((x) => (x + last) / 2));
    const left = Math.max(before, first - room);
    // the last note of its bar is held to the bar line, so its beats are never cut off (ft_1_32.AC28)
    const right = others.some((x) => x > last && x < end) ? Math.min(after, last + room) : end;
    inside.push({ system, left, right, top: Math.min(...heads.map((n) => n.y - n.headRy)), bottom: Math.max(...heads.map((n) => n.y + n.headRy)) });
    if (left > start) outside.push(...clearOfKey(layout, { system, left: start, right: left }, Math.min(...heads.map((n) => n.bar))));
    if (right < end) outside.push({ system, left: right, right: end });
  }
  return { inside, outside };
}

/** Half the width of a key sign, and the paper kept clear after the last one: in staff spaces. */
const KEY_SIGN_HALF = 0.9;

/**
 * `span` without the key change that the notes of `bar`, on the same line, are read by: the last one drawn inside the line
 * at that bar or before it, with its bar line, so it stands in ink between two faint stretches.
 */
function clearOfKey(layout: StaffLayout, span: CoverSpan, bar: number): CoverSpan[] {
  const S = layout.staffSpace;
  const changes = layout.keySignature.filter((k) => k.system === span.system && k.bar !== undefined && k.bar <= bar);
  if (changes.length === 0) return [span];
  const changed = Math.max(...changes.map((k) => k.bar!));
  const from = layout.bars.find((b) => b.index === changed)!.x - 0.2 * S;
  const to = Math.max(...changes.filter((k) => k.bar === changed).map((k) => k.x)) + KEY_SIGN_HALF * S;
  if (to <= span.left || from >= span.right) return [span];
  return [{ ...span, right: from }, { ...span, left: to }].filter((s) => s.right > s.left);
}

/**
 * The stretches of each line drawn faint for the bars `ranges` (inclusive; ft_1_32 rule 20): the bar lines that bound the bars
 * played stay in ink, a line that ends faint is faint to its end, and one that is faint throughout from its clef. The clef and
 * the key signature of a line with a bar played on it stay in ink, for its notes are read by them;
 * so does a key change inside the line that the bars played after it are read by.
 */
export function faintSpans(layout: StaffLayout, ranges: readonly { from: number; to: number }[]): CoverSpan[] {
  const S = layout.staffSpace;
  const faint = (bar: number) => ranges.some((r) => bar >= r.from && bar <= r.to);
  return layout.systems.flatMap(({ index: system }) => {
    const bars = layout.bars.filter((b) => b.system === system);
    const lineRight = Math.max(...layout.staffLines.filter((l) => l.system === system).map((l) => l.x2)) + 0.3 * S;
    const spans: CoverSpan[] = [];
    for (let k = 0; k < bars.length; k++) {
      if (!faint(bars[k]!.index)) continue;
      let end = k;
      while (end + 1 < bars.length && faint(bars[end + 1]!.index)) end++;
      const whole = k === 0 && end === bars.length - 1;
      const span = { system, left: whole ? -0.2 * S : bars[k]!.x + 0.2 * S, right: end === bars.length - 1 ? lineRight : bars[end]!.x + bars[end]!.width - 0.2 * S };
      const next = bars[end + 1];
      spans.push(...(next ? clearOfKey(layout, span, next.index) : [span]));
      k = end;
    }
    return spans;
  });
}
