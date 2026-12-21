/**
 * The variation board (core_19 rule 5): for one change and a band of ten levels of the ladder it serves, twenty variations
 * (two a level) of question-and-answer pairs from the shipped pieces, each written plain and changed, for the board-reviewer
 * agent to mark FINE, WEAK or REFUSE (d262). A pair's level is its plain demand on that ladder (core_22 `profileOf`): what a
 * student who plays it already reads. Plain HTML; abcjs draws; the ABC is in the page's JSON for the reviewer.
 */
import type { Chart } from '../../src/core/chart';
import { furthestReading } from '../../src/core/concepts';
import { passageChart, profileOf } from '../../src/core/difficulty';
import { chartToAbc } from '../../src/core/import/toAbc';
import { pairsForPlay } from '../../src/core/phrases';
import { Random } from '../../src/core/random';
import { CHANGE_LADDER, variation, type Change, type ChangeKind, type GateContent } from '../../src/core/variation';
import { ABCJS_SRI, ABCJS_URL, scriptJson } from '../board/board';

/** A board's band of levels and the variations it shows of each (rule 5); the pass line is core_21 rule 13's. */
export const BAND_LEVELS = 10;
export const PER_LEVEL = 2;
export const BOARD_SIZE = BAND_LEVELS * PER_LEVEL;
export const BOARD_MAX_REFUSED = 4;
/** AX-3 provisional (TODO(R2) in core_19): the widenings a board draws when none is asked, the ones a beginner meets first. */
export const BOARD_WIDEN = [3, 4, 5] as const;

export interface VariationEntry {
  readonly id: string;
  readonly piece: string;
  /** The pair's bars as printed (1-based, inclusive). */
  readonly bars: readonly [number, number];
  readonly level: number;
  readonly change: Change;
  readonly plain: string;
  readonly changed: string;
  /** The notes moved, as MIDI from and to, in time order. */
  readonly moved: string;
}

export interface VariationBoard {
  readonly kind: ChangeKind;
  readonly ladder: string;
  readonly band: { readonly low: number; readonly high: number };
  readonly seed: string;
  readonly entries: readonly VariationEntry[];
  /** Why changes were refused while filling the board, most frequent first. */
  readonly refused: readonly { reason: string; count: number }[];
  /** Levels of the band with fewer than `PER_LEVEL` variations. */
  readonly short: readonly number[];
}

/** The pair's bars written as a piece's ABC, without the fields the page does not need. */
function abcOf(chart: Chart, from: number, to: number): string {
  const written = chartToAbc(passageChart(chart, [{ first: from, last: to }]));
  return written.ok ? written.abc.replace(/^[TQX]:.*\n/gm, '') : `% cannot be written: ${written.reason}`;
}

function changeFor(kind: ChangeKind, random: Random, arg?: number): Change {
  if (kind === 'octave') return { kind, arg: arg === -1 || arg === 1 ? arg : random.pick([1, -1] as const) };
  return { kind, arg: arg ?? random.pick(BOARD_WIDEN) };
}

/** The board of a change over the band of ten levels from `low`. The same pieces, seed and argument give the same board. */
export function variationBoardData(
  kind: ChangeKind,
  low: number,
  pieces: readonly { id: string; chart: Chart }[],
  content: GateContent,
  options: { seed: string; arg?: number },
): VariationBoard {
  const ladder = CHANGE_LADDER[kind];
  const high = low + BAND_LEVELS - 1;
  const byLevel = new Map<number, { piece: string; chart: Chart; from: number; to: number }[]>();
  for (const { id, chart } of pieces) {
    for (const pair of pairsForPlay(chart, id)) {
      const from = pair.question.bars.from;
      const to = pair.answer.bars.to;
      const { demand } = profileOf(chart, content.ladders, [{ first: from, last: to }]);
      // the reading branches count as one line in teaching order (core_22 rule 19)
      const level = ladder === 'reading' ? (furthestReading(content.ladders, demand)?.place ?? 0) : (demand[ladder] ?? 0);
      if (level >= low && level <= high) byLevel.set(level, [...(byLevel.get(level) ?? []), { piece: id, chart, from, to }]);
    }
  }
  const entries: VariationEntry[] = [];
  const refused = new Map<string, number>();
  const made = new Map<number, number>();
  const used = new Map<string, number>();
  // one variation a level per round, so the board spreads over every level the pieces give, two a level where they can
  const queues = new Map([...byLevel].sort(([a], [b]) => a - b).map(([level, list]) => [level, Random.derive('variation-board', options.seed, kind, level).shuffle(list)]));
  const random = Random.derive('variation-board', options.seed, kind);
  while (entries.length < BOARD_SIZE && [...queues.values()].some((q) => q.length > 0)) {
    for (const [level, queue] of queues) {
      if (entries.length === BOARD_SIZE) break;
      while (queue.length > 0) {
        // the piece the board has shown least goes first, so twenty variations come from as many pieces as the level has
        const next = queue.reduce((best, q, i) => ((used.get(q.piece) ?? 0) < (used.get(queue[best]!.piece) ?? 0) ? i : best), 0);
        const source = queue.splice(next, 1)[0]!;
        const seed = `${options.seed}#${source.piece}#${source.from}`;
        const tryChange = (change: Change) => ({ change, result: variation(change, { chart: source.chart, bars: { from: source.from, to: source.to } }, seed, { content }) });
        let { change, result } = tryChange(changeFor(kind, random, options.arg));
        if (!result.ok) refused.set(result.reason, (refused.get(result.reason) ?? 0) + 1);
        // an octave refused one way is tried the other way, unless the way was asked
        if (!result.ok && change.kind === 'octave' && options.arg === undefined) ({ change, result } = tryChange({ kind: 'octave', arg: change.arg === 1 ? -1 : 1 }));
        if (!result.ok) {
          if (change.kind === 'octave' && options.arg === undefined) refused.set(result.reason, (refused.get(result.reason) ?? 0) + 1);
          continue;
        }
        made.set(level, (made.get(level) ?? 0) + 1);
        used.set(source.piece, (used.get(source.piece) ?? 0) + 1);
        entries.push({
          id: `${kind}-${level}-${made.get(level)!}`,
          piece: source.piece,
          bars: [source.from + 1, source.to + 1],
          level,
          change,
          plain: abcOf(source.chart, source.from, source.to),
          changed: abcOf(result.phrase.chart, source.from, source.to),
          moved: result.derivation.moved.map((m) => `${m.from}->${m.to}`).join(' '),
        });
        break;
      }
    }
  }
  entries.sort((a, b) => a.level - b.level || a.id.localeCompare(b.id));
  const short = Array.from({ length: BAND_LEVELS }, (_, i) => low + i).filter((level) => (made.get(level) ?? 0) < PER_LEVEL);
  return {
    kind, ladder, band: { low, high }, seed: options.seed, entries,
    refused: [...refused].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count),
    short,
  };
}

export function renderVariationBoard(board: VariationBoard, abcjsUrl = ABCJS_URL): string {
  const sri = abcjsUrl === ABCJS_URL ? ` integrity="${ABCJS_SRI}" crossorigin="anonymous"` : '';
  const data = { ...board, maxRefused: BOARD_MAX_REFUSED };
  return BOARD_HTML.replace(/__ABCJS__|__DATA__/g, (name) => (name === '__ABCJS__' ? `<script src="${abcjsUrl.replace(/"/g, '&quot;')}"${sri}></script>` : scriptJson(data)));
}

const BOARD_HTML = String.raw`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Variation board</title>
<meta name="claude:search" content="A board of known question-and-answer pairs from the game's pieces, each written plain and then changed by one rule of the variation engine, for a reviewer to mark.">
<style>
:root{color-scheme:light dark;--bg:light-dark(#f6f3ec,#17160f);--card:light-dark(#fffdf8,#211f18);--ink:light-dark(#1d1b16,#eeeae0);--muted:light-dark(#6b665a,#a59f90);--line:light-dark(#ddd6c6,#3a3628)}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:900px;margin:0 auto;padding:16px}
h1{font-size:1.4rem;margin:.2rem 0}
.sub,.lvl{color:var(--muted);font-size:.92rem}
article{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:12px 0}
.sheet{background:#fff;border-radius:8px;overflow:hidden;margin:.4rem 0}
.sheet svg{display:block;max-width:100%;height:auto}
</style>
__ABCJS__
</head><body><main>
<h1 id="title">Variation board</h1>
<p class="sub" id="sub"></p>
<div id="entries"></div>
</main>
<script type="application/json" id="data">__DATA__</script>
<script>
{
  const data = JSON.parse(document.getElementById('data').textContent);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  document.getElementById('title').textContent = 'Variation board: ' + data.kind + ', ' + data.ladder + ' ' + data.band.low + ' to ' + data.band.high;
  document.getElementById('sub').textContent = data.entries.length + ' variations, each plain then changed; the board passes with at most ' + data.maxRefused + ' refused. Seed ' + data.seed + '.';
  const box = document.getElementById('entries');
  data.entries.forEach((v, i) => {
    const a = el('article');
    a.appendChild(el('div', 'lvl', (i + 1) + '. ' + data.ladder + ' ' + v.level + ' · ' + v.piece + ' bars ' + v.bars[0] + '-' + v.bars[1] + ' · ' + v.change.kind + ' ' + v.change.arg));
    for (const [label, abc] of [['plain', v.plain], ['changed', v.changed]]) {
      a.appendChild(el('div', 'lvl', label));
      const sheet = el('div', 'sheet'); a.appendChild(sheet);
      if (window.ABCJS) ABCJS.renderAbc(sheet, abc, { responsive: 'resize', paddingtop: 0, paddingbottom: 0, staffwidth: 760 });
    }
    box.appendChild(a);
  });
}
</script>
</body></html>
`;
