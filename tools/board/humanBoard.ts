/**
 * The board of what waits on the maintainer: every `NEEDS-HUMAN:` list item in `docs/` and `projects/`, grouped by what
 * it needs (outside access first, then the keyboard, a piece verdict, a student, a reader of Estonian, the tablet, the
 * laptop), as one page published as a private Artifact (`docs/how-we-work.md`). Before them stand the sitting at the
 * keyboard and the Estonian lines to read (`sitting.ts`), whose answers the page keeps in its own database: a step's in
 * `answers/<step>`, a line's in `lines/<key, its dots as _>`. The docs stay the only place a tag lives; the board is
 * regenerated from them.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { BOARD_SCRIPT } from './boardScript';
import { coveredBy, type Part, type ReadGroup } from './sitting';

export interface HumanItem {
  /** The file, relative to the repository root, with `/` between folders. */
  file: string;
  line: number;
  text: string;
  group: GroupId;
}

export type GroupId = (typeof GROUPS)[number]['id'];

/** First match wins, so the order is the order of the board. */
export const GROUPS = [
  { id: 'outside', title: 'Waiting on outside access', needs: 'files, photographs or answers from outside the project', match: /\bCIPI\b|zenodo|photographs? of|request the/i },
  { id: 'keyboard', title: 'On the EZ-220', needs: 'the real keyboard attached', match: /EZ-220|real keyboard|on the keyboard/i },
  { id: 'pieces', title: 'Pieces to approve', needs: 'a verdict in the piece preview or on the review board', match: /\bapprove|"approved"/i },
  { id: 'student', title: 'With the student', needs: 'a try-out with the student', match: /\bstudent\b|playtest|try-out/i },
  { id: 'estonian', title: 'Estonian to read', needs: 'a native reader of Estonian', match: /Estonian|native/i },
  { id: 'tablet', title: 'On the tablet', needs: 'the Android tablet', match: /tablet/i },
  { id: 'laptop', title: 'On the laptop', needs: 'a look or a try on the target laptop', match: /Windows|laptop|\blook\b|mouse|baseline|real display/i },
  { id: 'other', title: 'Other answers', needs: 'a word from the maintainer', match: /[\s\S]/ },
] as const;

const TAG = /^\s*[-*]\s+NEEDS-HUMAN:\s*(.+)$/;

/** The group of one item's text. */
export function groupOf(text: string): GroupId {
  return GROUPS.find((g) => g.match.test(text))!.id;
}

/** The items of one Markdown file; only list items that start with the tag count, not a mention of it in prose or an example in a code fence. */
export function itemsOf(file: string, markdown: string): HumanItem[] {
  let fenced = false;
  return markdown.split('\n').flatMap((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const m = fenced ? null : TAG.exec(line);
    return m ? [{ file, line: i + 1, text: m[1]!.trim(), group: groupOf(m[1]!) }] : [];
  });
}

function markdownFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return markdownFiles(path);
    return name.endsWith('.md') ? [path] : [];
  });
}

/** Every item under the given folders of the repository at `root`, in file and line order. */
export function collectItems(root: string, dirs: readonly string[] = ['docs', 'projects']): HumanItem[] {
  return dirs
    .flatMap((d) => markdownFiles(join(root, d)))
    .map((path) => relative(root, path).split('\\').join('/'))
    .sort()
    .flatMap((file) => itemsOf(file, readFileSync(join(root, file), 'utf-8')));
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Inline code and links of a tag line, the rest as text. */
const inline = (s: string) =>
  esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1');

/** The name a clip is published under, beside the page. */
export const clipName = (file: string) => `audio/${file.replace(/\//g, '-')}`;

const askHtml = (id: string, q: { text: string; answers: string[] }, at: number) => {
  const name = `q${at}`;
  return `<div class="ask"><p id="${id}-${name}">${inline(q.text)}</p>${
    q.answers.length > 0
      ? `<div class="picks" role="group" aria-labelledby="${id}-${name}">${q.answers.map((a) => `<button type="button" data-doc="${id}" data-q="${name}" data-a="${esc(a)}" aria-pressed="false">${esc(a)}</button>`).join('')}</div>`
      : `<input type="text" data-doc="${id}" data-q="${name}" aria-labelledby="${id}-${name}" autocomplete="off">`
  }</div>`;
};

const stepsHtml = (part: Part, at: number) => `<section data-page="part${at}" hidden>
  <h2>${esc(part.title)}</h2>
  ${part.lead ? `<p class="needs">${inline(part.lead)}</p>` : ''}
  <ol>${part.steps
    .map(
      (s) => `
    <li id="${s.id}" data-step="${s.id}"><h3>${esc(s.title)}</h3>${s.frees ? `<p class="frees">Frees ${inline(s.frees)}</p>` : ''}${s.press ? `<p><b>Do</b> ${inline(s.press)}</p>` : ''}${s.expect ? `<p><b>Should happen</b> ${inline(s.expect)}</p>` : ''}${s.sounds
        .map((c) => `<figure><figcaption>${esc(c.what)}</figcaption><audio controls preload="none" src="${esc(clipName(c.file))}"></audio></figure>`)
        .join('')}${s.asks.map((q, i) => askHtml(s.id, q, i)).join('')}<div class="ask"><label>Anything else <input type="text" data-doc="${s.id}" data-q="note" autocomplete="off"></label></div></li>`,
    )
    .join('')}
  </ol>
</section>`;

/** The document a line's answer is kept in: its key with no dot, which would split a path. */
const lineDoc = (key: string) => key.replace(/[^A-Za-z0-9-]/g, '_');

const lineHtml = (l: ReadGroup['lines'][number]) => `
    <li data-line="${lineDoc(l.key)}" data-key="${esc(l.key)}"><p class="en">${esc(l.en)}</p>${
      l.doubt
        ? `<p class="et">${esc(l.et)}</p><p class="why">${esc(l.doubt.why)}</p><p class="et new">${esc(l.doubt.suggestion)}</p><div class="picks"><button type="button" data-take="new" aria-pressed="false">Use the second</button><button type="button" data-take="old" aria-pressed="false">Keep the first</button><button type="button" data-edit>Write another</button></div>`
        : `<button type="button" class="et" data-edit>${esc(l.et)}</button>`
    }</li>`;

function estonianHtml(groups: readonly ReadGroup[]): string {
  const doubted = groups.flatMap((g) => g.lines.filter((l) => l.doubt));
  const plain = groups.map((g) => ({ ...g, lines: g.lines.filter((l) => !l.doubt) })).filter((g) => g.lines.length > 0);
  return `<section data-page="estonian" hidden>
  <h2>Estonian lines</h2>
  <p class="needs">First the lines that sound wrong to us, each with another wording. Then every other line by its screen: tap one to correct it, and tick a screen off once you have read it.</p>
  <details open><summary>Do these sound better? <span class="count">${doubted.length}</span></summary><ul>${doubted.map(lineHtml).join('')}</ul></details>
  ${plain
    .map(
      (g) => `<details><summary>${esc(g.title)} <span class="count">${g.lines.length}</span></summary><p class="needs">${esc(g.where)}</p><ul class="lines">${g.lines.map(lineHtml).join('')}</ul><div class="picks"><button type="button" data-doc="read-${g.id}" data-q="q0" data-a="read" aria-pressed="false">I have read these</button></div></details>`,
    )
    .join('\n  ')}
</section>`;
}

/** What stands on the board before the tags: the sitting and the Estonian lines. */
export interface BoardParts { parts: readonly Part[]; groups: readonly ReadGroup[] }

/** The board page: the sitting, the lines to read, then a section per group of tags, each tag with a link to its line on GitHub. */
export function renderHumanBoard(items: readonly HumanItem[], repoUrl: string, { parts, groups }: BoardParts = { parts: [], groups: [] }, ref = 'main'): string {
  const asked = coveredBy([...parts.flatMap((p) => p.steps), ...groups].flatMap((x) => x.covers), items);
  const rest = items.filter((i) => !asked.has(i));
  const sections = GROUPS.map((g) => ({ g, list: rest.filter((i) => i.group === g.id) })).filter((s) => s.list.length > 0);
  const tabs = [
    ...parts.map((p, i) => ({ id: `part${i}`, title: p.title, n: p.steps.length })),
    ...(groups.length > 0 ? [{ id: 'estonian', title: 'Estonian lines', n: groups.reduce((n, g) => n + g.doubts.length, 0) }] : []),
    { id: 'rest', title: 'Everything else', n: rest.length },
  ];
  const nav = tabs.map((t) => `<button type="button" class="chip" data-tab="${t.id}" aria-pressed="false">${esc(t.title)} <b>${t.n}</b></button>`).join('');
  const jump = sections.map(({ g, list }) => `<a class="chip" href="#${g.id}">${esc(g.title)} <b>${list.length}</b></a>`).join('');
  const body = sections
    .map(
      ({ g, list }) => `<div id="${g.id}">
  <h3>${esc(g.title)} <span class="count">${list.length}</span></h3>
  <p class="needs">Needs ${esc(g.needs)}.</p>
  <ul>${list
    .map(
      (i) => `
    <li><p>${inline(i.text)}</p><a class="src" href="${esc(`${repoUrl}/blob/${ref}/${i.file}#L${i.line}`)}" target="_blank" rel="noopener">${esc(i.file)}:${i.line}</a></li>`,
    )
    .join('')}
  </ul>
</div>`,
    )
    .join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Pianor waiting list</title>
<meta name="claude:search" content="One sitting at the piano, sounds to hear, Estonian lines to read, and everything else that waits on the maintainer">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* One column; a chip row turns between the pages, the sitting first. */
:root { --bg: #f6f5f1; --card: #ffffff; --fg: #23241f; --muted: #6b6c63; --line: #dddcd3; --accent: #2f6b4f; --on: #ffffff; --code: #eeede6; }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --bg: #181a17; --card: #21241f; --fg: #e9e9e2; --muted: #a2a499; --line: #34372f; --accent: #7fc39f; --on: #14201a; --code: #2b2f28; color-scheme: dark } }
:root[data-theme="dark"] { --bg: #181a17; --card: #21241f; --fg: #e9e9e2; --muted: #a2a499; --line: #34372f; --accent: #7fc39f; --on: #14201a; --code: #2b2f28; color-scheme: dark }
* { box-sizing: border-box; }
[hidden] { display: none !important; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.5 system-ui, sans-serif; padding-block: 24px 48px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
main { max-width: 720px; margin: 0 auto; display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
h1 { font-size: 1.5rem; margin: 0; text-wrap: balance; }
.lead { color: var(--muted); margin: 6px 0 0; }
.saved { margin: 8px 0 0; display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; color: var(--muted); font-size: 0.9rem; }
nav { display: flex; flex-wrap: wrap; gap: 8px; }
button, .chip { font: inherit; color: var(--fg); background: var(--card); border: 1px solid var(--line); cursor: pointer; min-height: 44px; }
.chip { border-radius: 999px; padding: 4px 14px; text-decoration: none; font-size: 0.9rem; display: inline-flex; align-items: center; gap: 6px; }
.chip b { color: var(--accent); font-variant-numeric: tabular-nums; }
.picks button, .saved button { border-radius: 8px; padding: 6px 14px; }
button[aria-pressed="true"] { background: var(--accent); border-color: var(--accent); color: var(--on); }
button[aria-pressed="true"] b { color: inherit; }
h2 { font-size: 1.2rem; margin: 0; }
h3 { font-size: 1.05rem; margin: 0 0 4px; }
.count { color: var(--accent); font-variant-numeric: tabular-nums; }
.needs { color: var(--muted); margin: 2px 0 10px; font-size: 0.9rem; }
ul, ol { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
ol { counter-reset: step; }
li { background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 12px 14px; min-width: 0; }
ol > li { counter-increment: step; }
ol > li > h3::before { content: counter(step) ". "; color: var(--accent); }
li.done { border-left: 4px solid var(--accent); }
li p { margin: 0 0 6px; overflow-wrap: anywhere; }
.frees { color: var(--accent); font-size: 0.9rem; }
.ask { border-top: 1px solid var(--line); margin-top: 10px; padding-top: 10px; }
.picks { display: flex; flex-wrap: wrap; gap: 8px; }
.ask label { color: var(--muted); font-size: 0.9rem; }
input, textarea { font: inherit; width: 100%; color: var(--fg); background: var(--bg); border: 1px solid var(--line); border-radius: 8px; padding: 9px 12px; min-height: 44px; }
figure { margin: 10px 0 0; } figcaption { font-size: 0.9rem; } audio { width: 100%; display: block; }
details { margin-top: 12px; } summary { cursor: pointer; padding: 10px 0; font-weight: 600; }
details > .picks { margin-top: 10px; }
.en, .why { color: var(--muted); font-size: 0.9rem; }
.new { font-weight: 600; }
.lines { gap: 0; } .lines li { border-radius: 0; border-width: 0 0 1px; padding: 8px 12px; } .lines .en { margin: 0; }
button.et { display: block; width: 100%; text-align: left; background: none; border: 0; padding: 4px 0; overflow-wrap: anywhere; }
button.et.changed { color: var(--accent); font-weight: 600; }
#rest { display: grid; gap: 24px; grid-template-columns: minmax(0, 1fr); }
code { background: var(--code); border-radius: 4px; padding: 0 4px; font-size: 0.88em; }
.src { color: var(--muted); font-size: 0.8rem; font-family: ui-monospace, monospace; overflow-wrap: anywhere; }
:is(a, button, input, textarea, summary):focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
</head>
<body>
<main>
<header>
  <h1>Waiting on you</h1>
  <p class="lead">Go from the top down and answer with a press or a word. What you answer is kept here as you go, so you can stop anywhere.</p>
  <div class="saved"><span id="state" role="status">Opening your answers…</span><button type="button" id="copy">Copy my answers</button></div>
</header>
<nav aria-label="Pages">${nav}</nav>
${parts.map(stepsHtml).join('\n')}
${groups.length > 0 ? estonianHtml(groups) : ''}
<section data-page="rest" id="rest" hidden>
<header><h2>Everything else</h2><p class="needs">${rest.length} item(s) from the NEEDS-HUMAN tags in the docs on ${esc(ref)}. Say when one is done; its tag is removed and the board shrinks.</p><nav aria-label="Kinds">${jump}</nav></header>
${body}
</section>
</main>
<script>
${BOARD_SCRIPT}
</script>
</body>
</html>
`;
}
