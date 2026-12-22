/**
 * The manager's piece maker (ft_Y_19 step 1): a plain page on the laptop, with no game around it, where the parent or
 * teacher brings sheets in. Many photos, PDFs and MusicXML files queue on the laptop and are read one at a time; each row
 * shows its state and, once read, its bars, meter, key, hands and readiness (the share of bars that came in whole), and the
 * rows sort by it. It opens from the errand manager after the power user's password (d317): the game marks this browser
 * tab, and a tab opened any other way shows only where to open it from. The calls: `tools/import/managerApi.ts`.
 */
import './page.css';
import { setLanguage } from '../core/text/language';
import { t } from '../core/text/strings';
import { fixAnswerOf, type FixAsk, type FixState } from './fix';
import { managerOpen } from './gate';
import { keyName, sortRows, whyKey, type ManagerRow } from './view';

const API = '/__pianor/manager/rows';
const params = new URLSearchParams(location.search);
const lang = params.get('lang') === 'en' ? 'en' : 'et';
setLanguage(lang);
document.documentElement.lang = lang;
document.title = t('manager.title');

type Child = Node | string | null | false;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, string | number | boolean | undefined | ((e: Event) => void)> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name.startsWith('on') && typeof value === 'function') node.addEventListener(name.slice(2), value);
    else if (name === 'class') node.className = String(value);
    else if (value !== undefined && value !== false && typeof value !== 'function') node.setAttribute(name, value === true ? '' : String(value));
  }
  for (const child of children) if (child !== null && child !== false) node.append(child);
  return node;
}

const state: { rows: ManagerRow[]; audiveris: boolean; order: 'added' | 'ready'; asking: string | null; notices: string[]; sending: string | null; failed: boolean;
  /** The row whose Fix waits for the game's answer, and what the last Fix did. */
  fixing: string | null; told: string | null;
} = {
  rows: [], audiveris: true, order: 'added', asking: null, notices: [], sending: null, failed: false, fixing: null, told: null,
};
/** What the last answer looked like: the page is drawn again only when it changed (a click is never lost to the poll). */
let lastSeen = '';

async function refresh(): Promise<void> {
  try {
    const res = await fetch(API);
    const got = (await res.json()) as { rows: ManagerRow[]; audiveris: { ok: boolean } };
    state.rows = got.rows;
    state.audiveris = got.audiveris.ok;
    state.failed = false;
  } catch {
    state.failed = true;
  }
  const seen = JSON.stringify([state.rows, state.audiveris, state.failed]);
  if (seen === lastSeen) return;
  lastSeen = seen;
  render();
}

type Refusal = 'kind' | 'empty' | 'large' | 'full' | 'offline';

/** Sends the files one after another, each with its own name as the title; the last drop's refusals replace the earlier ones. */
async function bring(files: readonly File[]): Promise<void> {
  state.notices = [];
  for (const file of files) {
    state.sending = file.name;
    render();
    let refused: Refusal | null = null;
    try {
      const res = await fetch(`${API}?name=${encodeURIComponent(file.name)}`, { method: 'POST', body: file });
      const got = (await res.json()) as { ok: boolean; code?: Refusal };
      if (!got.ok) refused = got.code ?? 'kind';
    } catch {
      refused = 'offline';
    }
    if (refused) state.notices.push(t(`manager.refused.${refused}`, { name: file.name }));
    state.sending = null;
    lastSeen = '';
    await refresh();
  }
}

async function act(id: string, what: 'retry' | 'remove'): Promise<void> {
  state.asking = null;
  await fetch(`${API}/${id}/${what}`, { method: 'POST' }).catch(() => undefined);
  await refresh();
}

/**
 * Fix (ft_Y_19.AC4): asks the game's tab that opened this page to open the row's piece in the piece maker. The game says
 * at once that it is opening it (or that it is on another screen), then that the piece is open; a tab that says nothing
 * in a few seconds was closed or reloaded.
 */
async function fix(row: ManagerRow, what: FixAsk['what'] = 'fix'): Promise<void> {
  const game = window.opener as Window | null;
  state.notices = [];
  state.told = null;
  if (!game || game.closed) {
    state.notices.push(t('manager.fix.noGame'));
    return render();
  }
  state.fixing = row.id;
  render();
  const final = await new Promise<FixState | null>((resolve) => {
    let timer = setTimeout(() => done(null), 3000);
    function done(said: FixState | null): void {
      window.removeEventListener('message', on);
      clearTimeout(timer);
      resolve(said);
    }
    function on(e: MessageEvent): void {
      const got = e.origin === location.origin && e.source === game ? fixAnswerOf(e.data) : null;
      if (got?.row !== row.id) return;
      if (got.state !== 'opening') return done(got.state);
      // the game has it: reading the piece in may take longer in a tab in the background
      state.told = t('manager.fix.opening');
      render();
      clearTimeout(timer);
      timer = setTimeout(() => done('failed'), 20000);
    }
    window.addEventListener('message', on);
    const ask: FixAsk = { kind: 'pianor-fix', row: row.id, what };
    game.postMessage(ask, location.origin);
  });
  state.fixing = null;
  state.told = null;
  if (final === 'opened') state.told = t(what === 'give' ? 'manager.give.opened' : 'manager.fix.opened');
  else state.notices.push(t(final === 'busy' ? 'manager.fix.busy' : final === 'failed' ? 'manager.fix.failed' : 'manager.fix.noGame'));
  lastSeen = '';
  await refresh();
}

function picture(row: ManagerRow): HTMLElement {
  if (/\.(jpe?g|png)$/iu.test(row.name)) return h('img', { class: 'thumb', src: `${API}/${row.id}/picture`, alt: '' });
  return h('span', { class: 'thumb', 'aria-hidden': 'true' }, t(/\.pdf$/iu.test(row.name) ? 'manager.pdf' : 'manager.xml'));
}

function facts(row: ManagerRow): HTMLElement | null {
  const read = row.read;
  if (!read) return null;
  const hands = t(`manager.hands.${read.hands}`);
  const percent = Math.round(read.readiness * 100);
  return h('div', {},
    h('div', {}, t('manager.row.facts', { bars: read.bars, meter: `${read.beats}/${read.unit ?? 4}`, key: keyName(read.fifths, read.mode, lang), hands })),
    h('div', {}, h('meter', { min: '0', max: '1', value: String(read.readiness), 'aria-label': t('manager.row.ready', { percent }) }), ' ',
      t('manager.row.ready', { percent }), read.problemBars.length > 0 ? ` · ${t('manager.row.toFix', { count: read.problemBars.length })}` : ''),
    read.stavesUneven && h('div', { class: 'state-failed' }, t('manager.row.uneven')),
    row.out ? h('div', { class: 'note' }, t('manager.row.out')) : null);
}

function rowItem(row: ManagerRow): HTMLElement {
  const asking = state.asking === row.id;
  return h('li', { class: 'row', 'data-row': row.id },
    picture(row),
    h('div', {},
      h('div', { class: 'title' }, row.title),
      h('div', { class: `state state-${row.state}` }, t(`manager.state.${row.state}`)),
      // the reading's own English words (Audiveris, the import) stay in its tooltip, for whoever helps
      row.state === 'failed' ? h('div', { class: 'note', title: row.reason }, t(whyKey(row))) : null,
      facts(row)),
    h('div', { class: 'actions' },
      !asking && row.state === 'read' && h('button', { class: 'primary', onclick: () => void fix(row), disabled: state.fixing !== null }, t('manager.fix')),
      // once the piece is in the game: onto a player's curriculum, on the teacher's screen (ft_Y_19.AC5)
      !asking && row.out !== undefined && h('button', { onclick: () => void fix(row, 'give'), disabled: state.fixing !== null }, t('manager.give')),
      !asking && row.state === 'failed' && h('button', { onclick: () => void act(row.id, 'retry') }, t('manager.retry')),
      !asking && h('button', {
        onclick: () => { state.asking = row.id; render(); }, disabled: row.state === 'reading', title: row.state === 'reading' ? t('manager.reading.busy') : undefined,
      }, t('manager.remove')),
      asking && h('span', {}, t('manager.remove.ask')),
      asking && h('button', { onclick: () => { state.asking = null; render(); } }, t('manager.cancel')),
      asking && h('button', { class: 'danger', onclick: () => void act(row.id, 'remove') }, t('manager.remove.yes'))));
}

function dropZone(): HTMLElement {
  const input = h('input', { type: 'file', multiple: true, accept: '.jpg,.jpeg,.png,.pdf,.mxl,.musicxml,.xml', hidden: true });
  input.addEventListener('change', () => void bring([...(input.files ?? [])]));
  const zone = h('div', { class: 'drop' },
    h('button', { onclick: () => input.click() }, t('manager.choose')), h('span', {}, t('manager.drop')), input);
  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('over');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('over'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('over');
    void bring([...(e.dataTransfer?.files ?? [])]);
  });
  return zone;
}

function render(): void {
  const page = document.getElementById('page')!;
  if (!managerOpen(sessionStorage, Date.now())) {
    page.replaceChildren(h('h1', {}, t('manager.title')), h('p', {}, t('manager.closed')));
    return;
  }
  const select = h('select', { 'aria-label': t('manager.sort') },
    h('option', { value: 'added' }, t('manager.sort.added')), h('option', { value: 'ready' }, t('manager.sort.ready')));
  select.value = state.order;
  select.addEventListener('change', () => {
    state.order = select.value === 'ready' ? 'ready' : 'added';
    render();
  });
  const rows = sortRows(state.rows, state.order);
  page.replaceChildren(...[
    h('h1', {}, t('manager.title')),
    state.failed && h('p', { class: 'trouble', role: 'alert' }, t('manager.offline')),
    !state.audiveris && h('p', { class: 'note' }, t('manager.noAudiveris')),
    dropZone(),
    state.sending !== null && h('p', { class: 'note', role: 'status' }, t('manager.sending', { name: state.sending })),
    state.told !== null && h('p', { class: 'told', role: 'status' }, state.told),
    ...state.notices.map((n, i) => h('p', { class: 'trouble', role: 'alert' }, n, ' ',
      h('button', { onclick: () => { state.notices.splice(i, 1); render(); } }, t('manager.dismiss')))),
    h('div', { class: 'bar' }, h('label', {}, `${t('manager.sort')} `, select)),
    rows.length === 0 ? h('p', { class: 'note' }, t('manager.empty')) : h('ul', { class: 'rows' }, ...rows.map(rowItem)),
  ].filter((c): c is HTMLElement => c !== false && c !== null));
}

void refresh();
// a row's state moves while the laptop reads; not while the manager is answering a question
setInterval(() => {
  if (!state.asking && !document.hidden) void refresh();
}, 2000);
