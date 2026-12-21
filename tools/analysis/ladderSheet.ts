/**
 * A ladder's sheet (core_22 rule 11, program-difficulty section 4.3): one page with every level, what it adds, its example
 * on the staff, its sources and its contested marks, for a teacher to read the order. Plain HTML; the staves are drawn on
 * the page by abcjs (the review board's pinned copy), so the page needs no build and opens on a phone.
 */
import { ABCJS_SRI, ABCJS_URL, scriptJson } from '../board/board';
import type { Ladder } from '../../src/core/concepts';
import { ladderExample } from './ladderExamples';

export interface SheetLevel {
  level: number;
  adds: string;
  sources: string[];
  contested?: string;
  abc: string;
}

/** What the page shows, as data: the page's own script draws it. `ladders` is the whole set, for a branch's ground. */
export function sheetData(ladder: Ladder, ladders: readonly Ladder[] = []): { title: string; status: string; sources: { name: string; what: string }[]; levels: SheetLevel[] } {
  const names = new Map(ladder.sources.map((s) => [s.id, s.name]));
  return {
    title: ladder.title,
    status: ladder.status,
    sources: ladder.sources.map((s) => ({ name: s.name, what: s.what })),
    levels: ladder.levels.map((l) => ({
      level: l.level,
      adds: l.adds,
      sources: l.sources.map((id) => names.get(id) ?? id),
      ...(l.contested ? { contested: l.contested } : {}),
      abc: ladderExample(ladder, l.level, ladders).abc.replace(/^[TQ]:.*\n/gm, ''),
    })),
  };
}

/** The whole page. `abcjsUrl` may point at a local copy for a screenshot; the published page loads the pinned one. */
export function renderLadderSheet(ladder: Ladder, abcjsUrl = ABCJS_URL, ladders: readonly Ladder[] = []): string {
  const sri = abcjsUrl === ABCJS_URL ? ` integrity="${ABCJS_SRI}" crossorigin="anonymous"` : '';
  const fill: Record<string, string> = {
    __TITLE__: escapeHtml(ladder.title),
    __ABCJS__: `<script src="${escapeHtml(abcjsUrl)}"${sri}></script>`,
    __DATA__: scriptJson(sheetData(ladder, ladders)),
  };
  // One pass, so a ladder's own text that looks like a placeholder is never filled in turn.
  return SHEET_HTML.replace(/__TITLE__|__ABCJS__|__DATA__/g, (name) => fill[name]!);
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const SHEET_HTML = String.raw`<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ladder sheet: __TITLE__</title>
<meta name="claude:search" content="A one-page sheet of a piano learning ladder: every level, what it adds, a short example on the staff, the sources it was drafted from and where they disagree. For a teacher to read the order.">
<style>
:root{--bg:#f6f3ec;--card:#fffdf8;--ink:#1d1b16;--muted:#6b665a;--line:#ddd6c6;--warn:#8a5a00;--warnbg:#fff3dc}
@media (prefers-color-scheme:dark){:root{--bg:#17160f;--card:#211f18;--ink:#eeeae0;--muted:#a59f90;--line:#3a3628;--warn:#e0a940;--warnbg:#2e2612;color-scheme:dark}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:820px;margin:0 auto;padding:16px}
h1{font-size:1.4rem;margin:.2rem 0}
.sub{color:var(--muted);font-size:.92rem;margin:.2rem 0 .8rem}
.sources{font-size:.9rem;margin:0 0 1rem;padding-left:1.2rem}
.sources li{margin:.15rem 0}
article{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin:0 0 12px}
.head{display:flex;gap:.7rem;align-items:baseline}
.num{font-weight:700;font-size:1.15rem;min-width:2.2rem}
.adds{font-weight:600}
.from{color:var(--muted);font-size:.82rem;margin:.15rem 0 0}
.contested{background:var(--warnbg);border-left:3px solid var(--warn);color:var(--ink);font-size:.88rem;padding:.3rem .6rem;margin:.4rem 0 0;border-radius:4px}
.contested b{color:var(--warn)}
.sheet{background:#fff;border-radius:8px;overflow:hidden;margin:.4rem 0 0}
.sheet svg{display:block;max-width:100%;height:auto}
pre{font-size:.8rem;white-space:pre-wrap;color:var(--muted)}
</style>
__ABCJS__
</head><body><main>
<h1 id="title"></h1>
<p class="sub" id="status"></p>
<ul class="sources" id="sources"></ul>
<div id="levels"></div>
</main>
<script type="application/json" id="data">__DATA__</script>
<script>
(function(){
  var data = JSON.parse(document.getElementById('data').textContent);
  var el = function(tag, cls, text){ var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  document.getElementById('title').textContent = 'Ladder: ' + data.title;
  document.getElementById('status').textContent = (data.status === 'drafted' ? 'Drafted from books; no teacher has read it yet. ' : 'Read by a teacher. ') + data.levels.length + ' levels. Each level adds one new thing; its example uses only that thing and what the levels before it hold. A marked level is where the sources disagree.';
  var list = document.getElementById('sources');
  data.sources.forEach(function(s){ var li = el('li'); li.appendChild(el('b', '', s.name)); li.appendChild(document.createTextNode(': ' + s.what)); list.appendChild(li); });
  var box = document.getElementById('levels');
  data.levels.forEach(function(l){
    var a = el('article');
    var head = el('div', 'head'); head.appendChild(el('span', 'num', String(l.level))); head.appendChild(el('span', 'adds', l.adds)); a.appendChild(head);
    a.appendChild(el('p', 'from', 'From: ' + l.sources.join('; ')));
    if (l.contested) { var c = el('p', 'contested'); c.appendChild(el('b', '', 'Contested: ')); c.appendChild(document.createTextNode(l.contested)); a.appendChild(c); }
    var sheet = el('div', 'sheet'); a.appendChild(sheet); box.appendChild(a);
    if (window.ABCJS) ABCJS.renderAbc(sheet, l.abc, { responsive: 'resize', paddingtop: 0, paddingbottom: 0, staffwidth: 560 });
    else sheet.appendChild(el('pre', '', l.abc));
  });
})();
</script>
</body></html>
`;
