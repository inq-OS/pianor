/**
 * The pair sheet (core_18 rule 7, AC7): every question-and-answer pair the rules find in a piece, each phrase on the staff
 * with its letter, the bars as printed, why its cut falls there, whether it ends on the home note, and the pair's
 * confidence, for the maintainer or the teacher to look over (AC8). Plain HTML; abcjs draws the staves on the page.
 */
import { ABCJS_SRI, ABCJS_URL, scriptJson } from '../board/board';
import { printedBar, withoutBarSigns, type Chart } from '../../src/core/chart';
import { chartToAbc } from '../../src/core/import/toAbc';
import { pairsOf, phrasesOf, type BarSpan, type Phrase } from '../../src/core/phrases';

/** Bars `span.from` to `span.to` of a chart as a chart of their own, starting at tick 0 and bar 0. */
export function spanChart(chart: Chart, span: BarSpan): Chart {
  const start = chart.bars[span.from]!.startTick;
  const end = chart.bars[span.to]!.endTick;
  const inside = (tick: number) => tick >= start && tick < end;
  const at = <T extends { tick: number }>(map: readonly T[]) => ({ ...(map.filter((m) => m.tick <= start).at(-1) ?? map[0]!), tick: 0 });
  const shift = <T extends { tick: number; bar: number }>(x: T) => ({ ...x, tick: x.tick - start, bar: x.bar - span.from });
  return {
    ...withoutBarSigns(chart),
    tempoMap: [at(chart.tempoMap)],
    meterMap: [at(chart.meterMap)],
    keyMap: [at(chart.keyMap)],
    bars: chart.bars.slice(span.from, span.to + 1).map((b, i) => ({ index: i, startTick: b.startTick - start, endTick: b.endTick - start })),
    notes: chart.notes.filter((n) => inside(n.tick)).map((n) => {
      const note = shift(n);
      if (n.tick + n.dur >= end) delete note.tieNext; // a tie out of the span has nowhere to go
      return note;
    }),
    rests: chart.rests.filter((r) => inside(r.tick)).map(shift),
    phrases: [],
    repeats: undefined,
    ...(chart.roadMap ? { roadMap: undefined } : {}),
    slurs: chart.slurs?.filter((s) => inside(s.startTick) && inside(s.endTick)).map((s) => ({ ...s, startTick: s.startTick - start, endTick: s.endTick - start })),
    tuplets: chart.tuplets?.filter((t) => inside(t.startTick) && inside(t.endTick)).map((t) => ({ ...t, startTick: t.startTick - start, endTick: t.endTick - start })),
    graces: chart.graces?.filter((g) => inside(g.tick)).map((g) => ({ ...g, tick: g.tick - start })),
    ornaments: chart.ornaments?.filter((o) => inside(o.tick)).map((o) => ({ ...o, tick: o.tick - start })),
  };
}

export interface SheetPhrase {
  letter: string;
  /** The bars as printed, "3-4". */
  bars: string;
  cut: string;
  endsHome: boolean;
  abc: string;
}

export interface SheetPiece {
  id: string;
  title: string;
  /** How many phrases the piece was cut into, paired or not. */
  phrases: number;
  pairs: { confidence: string; kind: string; question: SheetPhrase; answer: SheetPhrase }[];
}

function sheetPhrase(chart: Chart, phrase: Phrase): SheetPhrase {
  const written = chartToAbc(spanChart(chart, phrase.bars), { title: phrase.letter });
  return {
    letter: phrase.letter,
    bars: `${printedBar(chart, phrase.bars.from)}-${printedBar(chart, phrase.bars.to)}`,
    cut: phrase.cut.reason,
    endsHome: phrase.endsHome,
    abc: written.ok ? written.abc : `% not drawn: ${written.reason}`,
  };
}

/** What the page shows, as data: the page's own script draws it. */
export function pairSheetData(pieces: readonly { id: string; title: string; chart: Chart }[]): SheetPiece[] {
  return pieces.map(({ id, title, chart }) => ({
    id,
    title,
    phrases: phrasesOf(chart, id).length,
    pairs: pairsOf(chart, id).map((p) => ({ confidence: p.confidence, kind: p.kind, question: sheetPhrase(chart, p.question), answer: sheetPhrase(chart, p.answer) })),
  }));
}

export function renderPairSheet(pieces: readonly SheetPiece[], abcjsUrl = ABCJS_URL): string {
  const sri = abcjsUrl === ABCJS_URL ? ` integrity="${ABCJS_SRI}" crossorigin="anonymous"` : '';
  return SHEET_HTML.replace(/__ABCJS__|__DATA__/g, (name) => (name === '__ABCJS__' ? `<script src="${abcjsUrl.replace(/"/g, '&quot;')}"${sri}></script>` : scriptJson(pieces)));
}

const SHEET_HTML = String.raw`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Question-and-answer pairs</title>
<meta name="claude:search" content="Every question-and-answer pair the game finds in its pieces, each phrase on the staff with its letter, the reason of its cut and the pair's confidence, to check the cuts by eye.">
<style>
:root{--bg:#f6f3ec;--card:#fffdf8;--ink:#1d1b16;--muted:#6b665a;--line:#ddd6c6;--warn:#8a5a00;--warnbg:#fff3dc}
@media (prefers-color-scheme:dark){:root{--bg:#17160f;--card:#211f18;--ink:#eeeae0;--muted:#a59f90;--line:#3a3628;--warn:#e0a940;--warnbg:#2e2612;color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:900px;margin:0 auto;padding:16px}
h1{font-size:1.4rem;margin:.2rem 0}
h2{font-size:1.1rem;margin:1.2rem 0 .3rem}
.sub{color:var(--muted);font-size:.92rem;margin:.2rem 0 .8rem}
article{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:0 0 12px}
article.unsure{background:var(--warnbg);border-color:var(--warn)}
.row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
@media (max-width:640px){.row{grid-template-columns:1fr}}
.label{font-size:.88rem;color:var(--muted)}
.label b{color:var(--ink);font-size:1rem}
.sheet{background:#fff;border-radius:8px;overflow:hidden;margin:.3rem 0 0}
.sheet svg{display:block;max-width:100%;height:auto}
pre{font-size:.8rem;white-space:pre-wrap;color:var(--muted)}
</style>
__ABCJS__
</head><body><main>
<h1>Question-and-answer pairs</h1>
<p class="sub" id="sub"></p>
<div id="pieces"></div>
</main>
<script type="application/json" id="data">__DATA__</script>
<script>
(function(){
  var data = JSON.parse(document.getElementById('data').textContent);
  var el = function(tag, cls, text){ var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  var why = { part: 'end of a marked part', rest: 'a rest', longNote: 'a long note', override: 'set by hand', grid: 'the grid' };
  var pairs = data.reduce(function(n, p){ return n + p.pairs.length; }, 0);
  document.getElementById('sub').textContent = pairs + ' pairs in ' + data.filter(function(p){ return p.pairs.length; }).length + ' of ' + data.length + ' pieces. Pairs sit on the grid (phrases 1 and 2, 3 and 4); a question and answer ends away from home, then on it; any other pair goes on. Unsure pairs (shaded) are never used in play.';
  var box = document.getElementById('pieces');
  data.filter(function(p){ return p.pairs.length; }).forEach(function(piece){
    box.appendChild(el('h2', '', piece.title + ' (' + piece.phrases + ' phrases)'));
    piece.pairs.forEach(function(pair){
      var a = el('article', pair.confidence === 'unsure' ? 'unsure' : '');
      var row = el('div', 'row');
      [['Question', pair.question], ['Answer', pair.answer]].forEach(function(side){
        var p = side[1], cell = el('div'), label = el('div', 'label');
        label.appendChild(el('b', '', side[0] + ' ' + p.letter));
        label.appendChild(document.createTextNode(' · bars ' + p.bars + ' · cut at ' + why[p.cut] + ' · ' + (p.endsHome ? 'ends home' : 'ends away') + (side[0] === 'Answer' ? ' · ' + pair.confidence + ' · ' + (pair.kind === 'question-answer' ? 'question and answer' : 'goes on') : '')));
        cell.appendChild(label);
        var sheet = el('div', 'sheet'); cell.appendChild(sheet); row.appendChild(cell);
        if (window.ABCJS && p.abc.charAt(0) !== '%') ABCJS.renderAbc(sheet, p.abc, { responsive: 'resize', paddingtop: 0, paddingbottom: 0, staffwidth: 380 });
        else sheet.appendChild(el('pre', '', p.abc));
      });
      a.appendChild(row); box.appendChild(a);
    });
  });
})();
</script>
</body></html>
`;
