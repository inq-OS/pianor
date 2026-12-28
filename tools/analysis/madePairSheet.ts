/**
 * The made-pair sheet (core_21 rule 12, program-difficulty slice 3.3): pairs made by `poolFor` at every level asked, each
 * on the staff with a Play button, what its level adds, the checks it passed in plain words, and what it is made of; and a
 * table of how many of the asked pairs each level could make, against the bank's twenty (4.5). For a listener who does not
 * read music: the checks say what is true of the notes, the ear says whether it is worth playing. Plain HTML; abcjs draws.
 */
import { existsSync, readFileSync } from 'node:fs';
import type { Chart, LevelDefinition } from '../../src/core/chart';
import type { Ladder } from '../../src/core/concepts';
import type { StyleList } from '../../src/core/properties/styles';
import { parseFoundLoads, parseTemplates, parseTonalModel, poolFor, type FoundLoads, type MadePair, type MakingRepository, type TonalModel } from '../../src/core/templates';
import { VOICE_MARKS, VOICE_RULES, voicedContext, voicedPool, type VoicePack } from '../../src/core/voices';
import { ABCJS_SRI, ABCJS_URL, scriptJson } from '../board/board';
import { boardAbc, boardId, type BoardEntry } from './boardControls';

/** The repository as the files of content/templates hold it. */
export function loadRepository(dir: string): MakingRepository {
  const read = (kind: string) => parseTemplates(JSON.parse(readFileSync(`${dir}/${kind}.json`, 'utf8'))).templates;
  return {
    cells: read('rhythm-cells') as MakingRepository['cells'],
    figures: read('figures') as MakingRepository['figures'],
    beatFigures: read('beat-figures') as MakingRepository['beatFigures'],
    forms: read('forms') as MakingRepository['forms'],
    cadences: read('cadences') as MakingRepository['cadences'],
    handCells: read('rhythm-cells-by-hand') as MakingRepository['handCells'] & object,
  };
}

/** The loads of the phrases found in the books (core_21 rule 25, `found-loads-cli.ts`), or none when the file is not there yet. */
export const FOUND_LOADS_FILE = 'content/bank/found-loads.json';
export function loadFoundLoads(path: string = FOUND_LOADS_FILE): FoundLoads | undefined {
  if (!existsSync(path)) return undefined;
  const read = parseFoundLoads(JSON.parse(readFileSync(path, 'utf8')));
  if (!read.ok) throw new Error(`${path}: ${read.error}`);
  return read.found;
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

/** The notes as heard: a tied note joined to the one it is tied to (core_21 rule 16). */
function soundsOf(notes: readonly { tick: number; dur: number; midi: number; tieNext?: boolean | undefined }[]): { tick: number; dur: number; midi: number }[] {
  const out: { tick: number; dur: number; midi: number; tieNext?: boolean }[] = [];
  for (const n of notes) {
    const prev = [...out].reverse().find((o) => o.midi === n.midi && o.tick + o.dur === n.tick && o.tieNext);
    if (prev) {
      prev.dur += n.dur;
      prev.tieNext = n.tieNext === true;
    } else out.push({ tick: n.tick, dur: n.dur, midi: n.midi, tieNext: n.tieNext === true });
  }
  return out;
}

export function sheetPair(made: MadePair, ladder: Ladder, level: number): SheetPair {
  const chart = made.chart;
  const bpm = chart.tempoMap[0]?.bpm ?? 72;
  const secondsPerTick = 60 / bpm / chart.ppq;
  const others = Object.entries(made.profile.demand).filter(([id]) => id !== ladder.id).map(([id, d]) => `${id} ${d} of ${made.derivation.levels[id] ?? 0}`);
  const why = made.profile.why[ladder.id];
  const half = made.pair.answer.bars.from;
  return {
    id: made.id,
    abc: made.abc.replace(/^[TQX]:.*\n/gm, ''),
    notes: soundsOf(chart.notes).map((n) => ({ t: round(n.tick * secondsPerTick), d: round(n.dur * secondsPerTick), midi: n.midi })),
    checks: [
      `shows ${ladder.id} level ${level}${why ? ` (${why.thing}, bar ${why.bar + 1})` : ''}`,
      `uses nothing above its company: ${others.join(', ')}`,
      `read back as one question (bars 1-${half}, ends away from home) and its answer (bars ${half + 1}-${2 * half}, ends home)`,
      'compiles and lints as a piece; tune checks hold',
      `fits a key ${made.tonal.keyFit}${made.tonal.surprise === null ? '' : `, surprise ${made.tonal.surprise} bits a move`} (rule 31)`,
    ],
    madeOf: `${made.derivation.form}, ${made.derivation.meter}, ${made.derivation.hand}; cells ${made.derivation.bars.map((b) => b.cell).join(' ')}; figures ${made.derivation.bars.map((b) => b.figures.join('+') || '-').join(' ')}; cadences ${made.derivation.cadences.join(', ')}${made.derivation.texture ? `; left hand ${made.derivation.texture}` : ''}; ${made.derivation.key}`,
    load: `${made.load.value} points (${made.load.scorer}${made.load.fitted ? '' : ', not fitted yet'})`,
  };
}

/** Every level of the ladders given: `asked` pairs made, `shown` of them drawn on the sheet. */
export function madePairSheetData(asking: readonly Ladder[], repo: MakingRepository, levels: readonly LevelDefinition[], styles: StyleList, options: { asked: number; shown: number; seed: string; avoid?: ReadonlySet<string>; found?: FoundLoads }, ladders: readonly Ladder[] = asking): SheetLevel[] {
  return asking.flatMap((ladder) =>
    ladder.levels.map((at) => {
      const result = poolFor({ ladder: ladder.id, level: at.level, count: options.asked, seed: options.seed }, { ladders, repo, levels, styles, ...(options.avoid ? { avoid: options.avoid } : {}), ...(options.found ? { found: options.found } : {}) });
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

/** One tune on the by-ear board as the page shows it: a name that says nothing of where it came from, the level it shows. */
export interface BoardPair {
  id: string;
  abc: string;
  notes: { t: number; d: number; midi: number }[];
  ladder: string;
  level: number;
  adds: string;
}

/** AX-3 provisional (program-difficulty 4.6): the board's size and the most made pairs it may refuse for them to pass. */
export const BOARD_SIZE = 20;
export const BOARD_MAX_REFUSED = 4;

/** One made pair at every level the ladders serve, in ladder and level order, the same for the same seed. */
export function madePairsAtEveryLevel(asking: readonly Ladder[], repo: MakingRepository, levels: readonly LevelDefinition[], styles: StyleList, options: { seed: string; avoid?: ReadonlySet<string>; found?: FoundLoads; tonal?: TonalModel; selfBand?: boolean; voice?: VoicePack }, ladders: readonly Ladder[] = asking): BoardEntry[] {
  const context = { ladders, repo, levels, styles, maxAttempts: 200, ...(options.avoid ? { avoid: options.avoid } : {}), ...(options.found ? { found: options.found } : {}), ...(options.tonal ? { tonal: options.tonal } : {}), ...(options.selfBand === false ? { selfBand: false } : {}) };
  const voiced = options.voice ? voicedContext(context, options.voice, { share: VOICE_RULES.share, ...VOICE_MARKS }) : null;
  return asking.flatMap((ladder) =>
    ladder.levels.flatMap((at) => {
      const request = { ladder: ladder.id, level: at.level, count: 1, seed: options.seed };
      const result = voiced ? voicedPool(request, context, voiced) : poolFor(request, context);
      return result.pairs.map((p): BoardEntry => ({ chart: p.chart, hand: p.derivation.hand, ladder: ladder.id, level: at.level, adds: at.adds, from: p.id, control: null }));
    }),
  );
}

/** `size` of the entries spread evenly over them, and the rest. */
export function spreadOver<T>(all: readonly T[], size: number): { picked: T[]; rest: T[] } {
  if (all.length <= size) return { picked: [...all], rest: [] };
  const at = new Set(Array.from({ length: size }, (_, i) => Math.floor((i * all.length) / size)));
  return { picked: all.filter((_, i) => at.has(i)), rest: all.filter((_, i) => !at.has(i)) };
}

/**
 * The by-ear board (core_21 rule 13): `size` pairs spread evenly over every level the ladders serve, one pair a level, so
 * the listener hears the whole range. The same seed gives the same board.
 */
export function madePairBoardData(asking: readonly Ladder[], repo: MakingRepository, levels: readonly LevelDefinition[], styles: StyleList, options: { size: number; seed: string; avoid?: ReadonlySet<string>; found?: FoundLoads; tonal?: TonalModel; selfBand?: boolean }, ladders: readonly Ladder[] = asking): BoardPair[] {
  return boardPairs(spreadOver(madePairsAtEveryLevel(asking, repo, levels, styles, options, ladders), options.size).picked);
}

/** The tune as heard, in seconds, for the page's own player: in one order, for a changed copy's notes may stand in another. */
export function soundOf(chart: Chart): { t: number; d: number; midi: number }[] {
  const secondsPerTick = 60 / (chart.tempoMap[0]?.bpm ?? 72) / chart.ppq;
  return soundsOf(chart.notes).map((n) => ({ t: round(n.tick * secondsPerTick), d: round(n.dur * secondsPerTick), midi: n.midi })).sort((a, b) => a.t - b.t || a.midi - b.midi || a.d - b.d);
}

/** The board's tunes as the page shows them, named by their place (`p01`, ...), every one written the same way. */
export function boardPairs(entries: readonly BoardEntry[]): BoardPair[] {
  return entries.map((e, i) => {
    const abc = boardAbc(e.chart);
    if (abc === null) throw new Error(`${e.from}: the board cannot write it`);
    return { id: boardId(i), abc, notes: soundOf(e.chart), ladder: e.ladder, level: e.level, adds: e.adds };
  });
}

export function renderMadePairBoard(pairs: readonly BoardPair[], seed: string, abcjsUrl = ABCJS_URL, maxRefused = BOARD_MAX_REFUSED): string {
  return renderEarBoard(pairs.map((p) => ({ ...p, label: `${p.ladder} ${p.level}: ${p.adds}` })), seed, {
    title: 'Made pairs by ear',
    search: 'A listening board of twenty short question-and-answer tunes made by the phrase generator. Play each and mark it fine or refuse; the tally says whether the made tunes pass, and the picks can be copied back.',
    ask: `${pairs.length} little tunes, each a question and its answer, across all the levels. You don't need to read the notes: press Play and ask only "does this sound like a little tune worth playing?" Mark each one. The tunes pass if no more than ${maxRefused} are refused. When done, press Copy picks and paste them in the thread.`,
    fine: 'Sounds fine', refuse: 'Refuse', marked: ['fine', 'refused'], copied: 'paste it in the thread', maxRefused, note: null, store: `made-pair-board:${seed}`,
  }, abcjsUrl);
}

/** What a by-ear board says to its listener; `maxRefused` is how many may be refused for all to pass, `note` asks for a word on a refused one. */
export interface EarWords {
  readonly title: string;
  readonly search: string;
  readonly ask: string;
  readonly fine: string;
  readonly refuse: string;
  /** The two marks as the tally counts them. */
  readonly marked: readonly [string, string];
  /** What to do with the copied picks. */
  readonly copied: string;
  readonly maxRefused: number | null;
  readonly note: string | null;
  /** Where the browser keeps the picks: one name for one set of tunes. */
  readonly store: string;
}

/** A page that plays tunes one by one and takes a mark for each; the picks are copied back (`parseMarks` reads them). */
export function renderEarBoard(pairs: readonly (Pick<BoardPair, 'id' | 'abc' | 'notes'> & { readonly label: string })[], seed: string, words: EarWords, abcjsUrl = ABCJS_URL): string {
  const sri = abcjsUrl === ABCJS_URL ? ` integrity="${ABCJS_SRI}" crossorigin="anonymous"` : '';
  const { title, search, ...rest } = words;
  const text = (t: string) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const fill: Readonly<Record<string, string>> = { __ABCJS__: `<script src="${abcjsUrl.replace(/"/g, '&quot;')}"${sri}></script>`, __DATA__: scriptJson({ seed, ...rest, pairs }), __TITLE__: text(title), __SEARCH__: text(search) };
  return BOARD_HTML.replace(/__(ABCJS|DATA|TITLE|SEARCH)__/g, (name) => fill[name]!);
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

const BOARD_HTML = String.raw`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>__TITLE__</title>
<meta name="claude:search" content="__SEARCH__">
<style>
:root{color-scheme:light dark;--bg:light-dark(#f6f3ec,#17160f);--card:light-dark(#fffdf8,#211f18);--ink:light-dark(#1d1b16,#eeeae0);--muted:light-dark(#6b665a,#a59f90);--line:light-dark(#ddd6c6,#3a3628);--ok:light-dark(#2f6b2f,#7cc47c);--no:light-dark(#a3321f,#ef8a74)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:900px;margin:0 auto;padding:16px}
h1{font-size:1.4rem;margin:.2rem 0}
.sub{color:var(--muted);font-size:.92rem;margin:.2rem 0 .8rem}
.bar{position:sticky;top:0;z-index:2;background:var(--bg);padding:8px 0;display:flex;flex-wrap:wrap;gap:10px;align-items:center;border-bottom:1px solid var(--line)}
.tally{font-weight:600}.tally.pass{color:var(--ok)}.tally.fail{color:var(--no)}
article{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:12px 0}
article.fine{border-color:var(--ok)}article.refuse{border-color:var(--no)}
.row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.lvl{color:var(--muted);font-size:.85rem}
.sheet{background:#fff;border-radius:8px;overflow:hidden;margin:.4rem 0}
.sheet svg{display:block;max-width:100%;height:auto}
button{font:inherit;min-height:44px;padding:4px 16px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);cursor:pointer}
button:focus-visible{outline:3px solid var(--ok);outline-offset:2px}
button.on.fine{background:var(--ok);color:#fff;border-color:var(--ok)}
button.on.refuse{background:var(--no);color:#fff;border-color:var(--no)}
.note{font:inherit;width:100%;min-height:44px;margin-top:8px;padding:4px 10px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink)}
textarea{width:100%;min-height:90px;font:13px ui-monospace,monospace;margin-top:6px}
</style>
__ABCJS__
</head><body><main>
<h1>__TITLE__</h1>
<p class="sub" id="ask"></p>
<div class="bar"><span class="tally" id="tally"></span><button id="copy">Copy picks</button><span class="lvl" id="copied"></span></div>
<div id="pairs"></div>
<textarea id="out" readonly hidden></textarea>
</main>
<script type="application/json" id="data">__DATA__</script>
<script>
{
  const data = JSON.parse(document.getElementById('data').textContent);
  const key = data.store;
  let picks = {};
  try { picks = JSON.parse(localStorage.getItem(key) || '{}'); } catch (e) { picks = {}; }
  const save = () => { try { localStorage.setItem(key, JSON.stringify(picks)); } catch (e) {} };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  document.getElementById('ask').textContent = data.ask;
  let ctx = null, playing = null;
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const stop = () => { if (!playing) return; playing.voices.forEach((o) => { try { o.stop(); } catch (e) {} }); clearTimeout(playing.timer); playing.button.textContent = 'Play'; playing = null; };
  const play = (pair, button) => {
    const again = playing && playing.button === button; stop(); if (again) return;
    try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } catch (e) { return; }
    const start = ctx.currentTime + 0.15, voices = []; let end = 0;
    pair.notes.forEach((n) => {
      const t = start + n.t, d = Math.max(0.12, n.d), g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.008); g.gain.exponentialRampToValueAtTime(0.08, t + 0.25);
      g.gain.setValueAtTime(0.08, t + d * 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.25); g.connect(ctx.destination);
      [[1, 'triangle', 1], [2, 'sine', 0.35]].forEach((v) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = v[1]; o.frequency.value = hz(n.midi) * v[0]; og.gain.value = v[2]; o.connect(og); og.connect(g); o.start(t); o.stop(t + d + 0.3); voices.push(o); });
      end = Math.max(end, n.t + d + 0.3);
    });
    button.textContent = 'Stop'; playing = { voices, button, timer: setTimeout(stop, (end + 0.2) * 1000) };
  };
  const tally = () => {
    const vals = data.pairs.map((p) => picks[p.id]);
    const refused = vals.filter((v) => v === 'refuse').length, fine = vals.filter((v) => v === 'fine').length, left = data.pairs.length - refused - fine;
    const t = document.getElementById('tally');
    const over = data.maxRefused !== null && refused > data.maxRefused;
    const verdict = over ? ' · too many refused' : left > 0 ? '' : data.maxRefused === null ? ' · done, copy the picks' : ' · they pass';
    t.textContent = fine + ' ' + data.marked[0] + ' · ' + refused + ' ' + data.marked[1] + ' · ' + left + ' to hear' + verdict;
    t.className = 'tally' + (over ? ' fail' : left === 0 ? ' pass' : '');
  };
  const box = document.getElementById('pairs');
  data.pairs.forEach((p, i) => {
    const a = el('article'), row = el('div', 'row'), b = el('button', '', 'Play');
    b.onclick = () => play(p, b);
    const fine = el('button', 'fine', data.fine), refuse = el('button', 'refuse', data.refuse);
    const note = data.note === null ? null : el('input', 'note');
    if (note) { note.id = 'note-' + p.id; note.placeholder = data.note; note.setAttribute('aria-label', data.note); note.value = picks['note-' + p.id] || ''; note.oninput = () => { picks['note-' + p.id] = note.value; save(); }; }
    const show = () => { const v = picks[p.id]; a.className = v || ''; fine.classList.toggle('on', v === 'fine'); refuse.classList.toggle('on', v === 'refuse'); if (note) note.hidden = v !== 'refuse'; tally(); };
    fine.onclick = () => { picks[p.id] = picks[p.id] === 'fine' ? undefined : 'fine'; save(); show(); };
    refuse.onclick = () => { picks[p.id] = picks[p.id] === 'refuse' ? undefined : 'refuse'; save(); show(); };
    row.append(el('b', '', String(i + 1)), b, fine, refuse, el('span', 'lvl', p.label));
    a.appendChild(row); if (note) a.appendChild(note);
    const sheet = el('div', 'sheet'); a.appendChild(sheet);
    if (window.ABCJS) ABCJS.renderAbc(sheet, p.abc, { responsive: 'resize', paddingtop: 0, paddingbottom: 0, staffwidth: 760 });
    box.appendChild(a); show();
  });
  document.getElementById('copy').onclick = () => {
    const text = JSON.stringify({ board: data.seed, picks: data.pairs.map((p) => ({ id: p.id, pick: picks[p.id] || 'unheard', ...(picks[p.id] === 'refuse' && picks['note-' + p.id] ? { note: picks['note-' + p.id] } : {}) })) });
    const out = document.getElementById('out'); out.value = text; out.hidden = false; out.select();
    const note = document.getElementById('copied');
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => { note.textContent = 'Copied: ' + data.copied; }, () => { note.textContent = 'Select the text below and copy it'; });
    else note.textContent = 'Select the text below and copy it';
  };
  tally();
}
</script>
</body></html>
`;

/** The books' tonal model (core_21 rule 31, `tonal-cli.ts`), or none when the file is not there yet. */
export const TONAL_MODEL_FILE = 'content/bank/tonal-model.json';
export function loadTonalModel(path: string = TONAL_MODEL_FILE): TonalModel | undefined {
  if (!existsSync(path)) return undefined;
  const read = parseTonalModel(JSON.parse(readFileSync(path, 'utf8')));
  if (!read.ok) throw new Error(`${path}: ${read.error}`);
  return read.model;
}
