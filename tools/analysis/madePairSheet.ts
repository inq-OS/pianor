/**
 * The made-pair sheet (core_21 rule 12, program-difficulty slice 3.3): pairs made by `poolFor` at every level asked, each
 * on the staff with a Play button, what its level adds, the checks it passed in plain words, and what it is made of; and a
 * table of how many of the asked pairs each level could make, against the bank's twenty (4.5). For a listener who does not
 * read music: the checks say what is true of the notes, the ear says whether it is worth playing. Plain HTML; abcjs draws.
 */
import { readFileSync } from 'node:fs';
import type { LevelDefinition } from '../../src/core/chart';
import type { Ladder } from '../../src/core/concepts';
import type { StyleList } from '../../src/core/properties/styles';
import { parseTemplates, poolFor, type MadePair, type MakingRepository } from '../../src/core/templates';
import { ABCJS_SRI, ABCJS_URL, scriptJson } from '../board/board';

/** The repository as the files of content/templates hold it. */
export function loadRepository(dir: string): MakingRepository {
  const read = (kind: string) => parseTemplates(JSON.parse(readFileSync(`${dir}/${kind}.json`, 'utf8'))).templates;
  return {
    cells: read('rhythm-cells') as MakingRepository['cells'],
    figures: read('figures') as MakingRepository['figures'],
    beatFigures: read('beat-figures') as MakingRepository['beatFigures'],
    forms: read('forms') as MakingRepository['forms'],
    cadences: read('cadences') as MakingRepository['cadences'],
  };
}

export interface SheetPair {
  id: string;
  abc: string;
  /** Seconds, for the page's own player. */
  notes: { t: number; d: number; midi: number }[];
  checks: string[];
  madeOf: string;
  load: string;
}

export interface SheetLevel {
  ladder: string;
  level: number;
  adds: string;
  /** Pairs made of those asked for the count, and the main reasons draws were refused. */
  made: number;
  asked: number;
  refused: string[];
  shown: SheetPair[];
}

const round = (x: number) => Math.round(x * 1000) / 1000;

function sheetPair(made: MadePair, ladder: Ladder, level: number): SheetPair {
  const chart = made.chart;
  const bpm = chart.tempoMap[0]?.bpm ?? 72;
  const secondsPerTick = 60 / bpm / chart.ppq;
  const others = Object.entries(made.profile.demand).filter(([id]) => id !== ladder.id).map(([id, d]) => `${id} ${d} of ${made.derivation.levels[id] ?? 0}`);
  const why = made.profile.why[ladder.id];
  const half = made.pair.answer.bars.from;
  return {
    id: made.id,
    abc: made.abc.replace(/^[TQX]:.*\n/gm, ''),
    notes: chart.notes.map((n) => ({ t: round(n.tick * secondsPerTick), d: round(n.dur * secondsPerTick), midi: n.midi })),
    checks: [
      `shows ${ladder.id} level ${level}${why ? ` (${why.thing}, bar ${why.bar + 1})` : ''}`,
      `uses nothing above its company: ${others.join(', ')}`,
      `read back as one question (bars 1-${half}, ends away from home) and its answer (bars ${half + 1}-${2 * half}, ends home)`,
      'compiles and lints as a piece; tune checks hold',
    ],
    madeOf: `${made.derivation.form}, ${made.derivation.meter}, ${made.derivation.hand}; cells ${made.derivation.bars.map((b) => b.cell).join(' ')}; figures ${made.derivation.bars.map((b) => b.figures.join('+') || '-').join(' ')}; cadences ${made.derivation.cadences.join(', ')}`,
    load: `${made.load.value} points (${made.load.scorer}${made.load.fitted ? '' : ', not fitted yet'})`,
  };
}

/** Every level of the ladders given: `asked` pairs made, `shown` of them drawn on the sheet. */
export function madePairSheetData(asking: readonly Ladder[], repo: MakingRepository, levels: readonly LevelDefinition[], styles: StyleList, options: { asked: number; shown: number; seed: string; avoid?: ReadonlySet<string> }, ladders: readonly Ladder[] = asking): SheetLevel[] {
  return asking.flatMap((ladder) =>
    ladder.levels.map((at) => {
      const result = poolFor({ ladder: ladder.id, level: at.level, count: options.asked, seed: options.seed }, { ladders, repo, levels, styles, ...(options.avoid ? { avoid: options.avoid } : {}) });
      return {
        ladder: ladder.id,
        level: at.level,
        adds: at.adds,
        made: result.pairs.length,
        asked: options.asked,
        refused: result.refused.slice(0, 2).map((r) => `${r.reason} (${r.count})`),
        shown: result.pairs.slice(0, options.shown).map((p) => sheetPair(p, ladder, at.level)),
      };
    }),
  );
}

export function renderMadePairSheet(data: readonly SheetLevel[], abcjsUrl = ABCJS_URL): string {
  const sri = abcjsUrl === ABCJS_URL ? ` integrity="${ABCJS_SRI}" crossorigin="anonymous"` : '';
  return SHEET_HTML.replace(/__ABCJS__|__DATA__/g, (name) => (name === '__ABCJS__' ? `<script src="${abcjsUrl.replace(/"/g, '&quot;')}"${sri}></script>` : scriptJson(data)));
}

const SHEET_HTML = String.raw`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Made question-and-answer pairs</title>
<meta name="claude:search" content="Question-and-answer pairs made by the phrase generator at each level of the concept ladders, on the staff with sound and the checks each passed.">
<style>
:root{--bg:#f6f3ec;--card:#fffdf8;--ink:#1d1b16;--muted:#6b665a;--line:#ddd6c6;--ok:#2f6b2f;--warn:#8a5a00}
@media (prefers-color-scheme:dark){:root{--bg:#17160f;--card:#211f18;--ink:#eeeae0;--muted:#a59f90;--line:#3a3628;--ok:#7cc47c;--warn:#e0a940;color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:900px;margin:0 auto;padding:16px}
h1{font-size:1.4rem;margin:.2rem 0}
h2{font-size:1.15rem;margin:1.4rem 0 .3rem}
h3{font-size:1rem;margin:1rem 0 .3rem}
.sub{color:var(--muted);font-size:.92rem;margin:.2rem 0 .8rem}
table{border-collapse:collapse;font-size:.85rem;margin:.4rem 0 1rem;width:100%}
td,th{border-bottom:1px solid var(--line);padding:3px 6px;text-align:left;vertical-align:top}
td.n{text-align:right;font-variant-numeric:tabular-nums}
.short{color:var(--warn)}
article{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:0 0 12px}
.sheet{background:#fff;border-radius:8px;overflow:hidden;margin:.3rem 0}
.sheet svg{display:block;max-width:100%;height:auto}
ul{margin:.2rem 0;padding-left:1.1rem;font-size:.88rem}
li::marker{content:"✓ ";color:var(--ok)}
.made{font-size:.78rem;color:var(--muted)}
button{font:inherit;padding:4px 14px;border-radius:8px;border:1px solid var(--line);background:var(--bg);color:var(--ink);cursor:pointer}
</style>
__ABCJS__
</head><body><main>
<h1>Made question-and-answer pairs</h1>
<p class="sub">Each pair is made from patterns read from the game's own pieces, at one level of one ladder. The ticks are checked by the program on the notes themselves. Play each one: does it sound like a little tune, a question and its answer? The level table shows how many of the asked pairs each level could make.</p>
<div id="table"></div>
<div id="levels"></div>
</main>
<script type="application/json" id="data">__DATA__</script>
<script>
(function(){
  var data = JSON.parse(document.getElementById('data').textContent);
  var el = function(tag, cls, text){ var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  var ctx = null, playing = null;
  var hz = function(m){ return 440 * Math.pow(2, (m - 69) / 12); };
  function stop(){ if (!playing) return; playing.voices.forEach(function(o){ try { o.stop(); } catch (e) {} }); clearTimeout(playing.timer); playing.button.textContent = 'Play'; playing = null; }
  function play(pair, button){
    var again = playing && playing.button === button; stop(); if (again) return;
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume();
    var start = ctx.currentTime + 0.15, voices = [], end = 0;
    pair.notes.forEach(function(n){
      var t = start + n.t, d = Math.max(0.12, n.d), g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.008); g.gain.exponentialRampToValueAtTime(0.08, t + 0.25);
      g.gain.setValueAtTime(0.08, t + d * 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.25); g.connect(ctx.destination);
      [[1, 'triangle', 1], [2, 'sine', 0.35]].forEach(function(v){ var o = ctx.createOscillator(), og = ctx.createGain(); o.type = v[1]; o.frequency.value = hz(n.midi) * v[0]; og.gain.value = v[2]; o.connect(og); og.connect(g); o.start(t); o.stop(t + d + 0.3); voices.push(o); });
      end = Math.max(end, n.t + d + 0.3);
    });
    button.textContent = 'Stop'; playing = { voices: voices, button: button, timer: setTimeout(stop, (end + 0.2) * 1000) };
  }
  var table = el('table'), head = el('tr');
  ['Ladder', 'Level', 'Adds', 'Made', 'Why fewer'].forEach(function(h){ head.appendChild(el('th', '', h)); });
  table.appendChild(head);
  data.forEach(function(l){
    var tr = el('tr', l.made < l.asked ? 'short' : '');
    [l.ladder, String(l.level), l.adds, l.made + ' of ' + l.asked, l.made < l.asked ? l.refused.join('; ') : ''].forEach(function(v, i){ tr.appendChild(el('td', i === 1 || i === 3 ? 'n' : '', v)); });
    table.appendChild(tr);
  });
  document.getElementById('table').appendChild(table);
  var box = document.getElementById('levels'), last = '';
  data.filter(function(l){ return l.shown.length; }).forEach(function(l){
    if (l.ladder !== last) { box.appendChild(el('h2', '', 'Ladder: ' + l.ladder)); last = l.ladder; }
    box.appendChild(el('h3', '', 'Level ' + l.level + ': ' + l.adds));
    l.shown.forEach(function(p){
      var a = el('article'), b = el('button', '', 'Play');
      b.onclick = function(){ play(p, b); };
      a.appendChild(b);
      var sheet = el('div', 'sheet'); a.appendChild(sheet);
      if (window.ABCJS) ABCJS.renderAbc(sheet, p.abc, { responsive: 'resize', paddingtop: 0, paddingbottom: 0, staffwidth: 760 });
      else sheet.appendChild(el('pre', '', p.abc));
      var ul = el('ul'); p.checks.forEach(function(c){ ul.appendChild(el('li', '', c)); }); a.appendChild(ul);
      a.appendChild(el('div', 'made', 'Load ' + p.load + '. Made of: ' + p.madeOf));
      box.appendChild(a);
    });
  });
})();
</script>
</body></html>
`;
