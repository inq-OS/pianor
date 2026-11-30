/**
 * The parent's page of errands from home (ft_Y_17): served by the laptop's home port to a paired phone (and opened on the
 * laptop from the teacher's Home page). The key comes in the address's `#` part once, is kept on this phone and dropped
 * from the address. Every change goes through a rule of `core/errands` and previews its result before it is sent (d286).
 * Parent text is only ever set as text, never as markup (Security).
 */
import './page.css';
import { z } from 'zod';
import wanderers from '../../content/world/wanderers.json';
import {
  ERRAND_PICTURES, MAX_ERRANDS, TOKENS, VISITORS, cashInCents, cashInMismatch, coinBalance, confirmErrand,
  COIN_PRESETS, MAX_SAVED, forgetErrand, markPaid, saveErrand, openListOf, sendBack, sendList, setCoinCents, type Carrier, type ErrandBook, type ErrandList, type Prize, type SavedErrand, type Step,
} from '../core/errands/errands';
import { setLanguage } from '../core/text/language';
import { t, type StringKey } from '../core/text/strings';
import { createHomeClient, type BookRead } from '../io/home/homeClient';
import { carrierName, euros, newListId, placeholderPicture } from './view';

const KEY_STORE = 'pianor-home-key';
// the page's CSP allows no eval: zod checks without its compiled fast path
z.config({ jitless: true });

// ---- language and key ----

const params = new URLSearchParams(location.search);
setLanguage(params.get('lang') === 'en' ? 'en' : 'et');
document.documentElement.lang = params.get('lang') === 'en' ? 'en' : 'et';
document.title = t('home.title');

function takeKey(): string {
  const fromHash = /(?:^#|&)k=([0-9a-f]{32})(?:&|$)/u.exec(location.hash)?.[1];
  try {
    if (fromHash) localStorage.setItem(KEY_STORE, fromHash);
  } catch {
    // a phone that keeps nothing: the key lives only in this page's memory
  }
  if (fromHash) history.replaceState(null, '', location.pathname + location.search);
  let kept: string | null;
  try {
    kept = localStorage.getItem(KEY_STORE);
  } catch {
    kept = null;
  }
  return fromHash ?? kept ?? '';
}

const client = createHomeClient({ kind: 'parent', key: takeKey() });

// ---- state ----

interface DraftErrand { picture: string | null; words: string; line: string }
interface Draft { errands: DraftErrand[]; carrier: Carrier; prize: Prize; previewing: boolean; missing: boolean }
/** A change waiting for the parent's yes, shown with its result. */
interface Pending { kind: 'confirm' | 'send-back' | 'paid' | 'coin-value' | 'forget'; list?: string; errand?: string; cashIn?: string; cents?: number; saved?: string }

const state: { read: BookRead | null; player: string | null; draft: Draft | null; pending: Pending | null; notice: string } = {
  read: null, player: null, draft: null, pending: null, notice: '',
};

// ---- building elements: text is only ever text ----

type Child = Node | string | null | false;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name.startsWith('on') && typeof value === 'function') node.addEventListener(name.slice(2), value as EventListener);
    else if (name === 'class') node.className = String(value);
    else if (value !== undefined && value !== false) node.setAttribute(name, value === true ? '' : typeof value === 'string' ? value : JSON.stringify(value));
  }
  for (const child of children) if (child !== null && child !== false) node.append(child);
  return node;
}

const pic = (id: string) => h('span', { class: 'pic', 'aria-hidden': 'true' }, placeholderPicture(id));

// ---- changes ----

async function apply(rule: (book: ErrandBook) => Step): Promise<void> {
  const result = await client.change(rule);
  state.pending = null;
  state.notice = result.ok ? t('home.saved') : t('home.refused', { why: result.why });
  await refresh();
}

async function refresh(): Promise<void> {
  state.read = await client.readBook();
  if (state.read.ok) {
    const players = state.read.book.players;
    if (!players.some((p) => p.id === state.player)) state.player = players[0]?.id ?? null;
  }
  render();
}

// ---- sections ----

function trouble(): HTMLElement | null {
  if (!state.read || state.read.ok) return null;
  const key: Record<string, StringKey> = { offline: 'home.offline', 'not-paired': 'home.notPaired', paused: 'home.paused', broken: 'home.broken' };
  return h('p', { class: 'trouble', role: 'alert' }, t(key[state.read.why] ?? 'home.offline'));
}

function tabs(book: ErrandBook): HTMLElement | null {
  if (book.players.length < 2) return null;
  return h('div', { class: 'tabs', role: 'tablist' }, ...book.players.map((p) => h('button', {
    'aria-pressed': String(p.id === state.player), onclick: () => { state.player = p.id; state.draft = null; state.pending = null; render(); },
  }, p.name)));
}

function prizeText(book: ErrandBook, prize: Prize): string {
  if (prize.kind === 'none') return t('home.prize.none');
  if (prize.kind === 'token') return `${t(`home.token.${prize.token}` as StringKey)}${prize.words ? `: ${prize.words}` : ''}`;
  const named = t('home.prize.count', { count: prize.count, name: t(`home.prize.${prize.kind}` as StringKey) });
  return prize.kind === 'errand-coins' ? `${named} ${t('home.prize.sum', { euros: euros(prize.count * book.coinCents) })}` : named;
}

function prizePicture(prize: Prize): string {
  return prize.kind === 'token' ? prize.token : prize.kind;
}

function box(errandState: string, preview = false): HTMLElement {
  const mark: Record<string, string> = { open: '', ticked: '✓', confirmed: '✓', 'sent-back': '↩' };
  return h('span', { class: `box ${errandState}${preview ? ' preview' : ''}`, 'aria-label': t(`home.state.${errandState}` as StringKey) }, mark[errandState] ?? '');
}

function openList(book: ErrandBook, list: ErrandList): HTMLElement {
  const stateKey: Record<string, StringKey> = { sent: 'home.list.sent', delivered: 'home.list.delivered', complete: 'home.list.complete' };
  return h('section', {},
    h('h2', {}, t('home.list')),
    h('div', { class: 'row' }, pic(list.carrier.kind === 'kiur' ? 'kiur' : list.carrier.id), h('span', { class: 'grow' }, h('span', { class: 'what' }, `${t('home.new.carrier')}: `), carrierName(list.carrier)), h('span', { class: list.state === 'complete' ? 'done' : 'note' }, t(stateKey[list.state] ?? 'home.list.sent'))),
    h('div', { class: 'row' }, pic(prizePicture(list.prize)), h('span', { class: 'grow' }, h('span', { class: 'what' }, `${t('home.new.prize')}: `), prizeText(book, list.prize))),
    ...list.errands.map((e) => {
      const pending = state.pending?.list === list.id && state.pending.errand === e.id ? state.pending : null;
      const shown = pending ? (pending.kind === 'confirm' ? 'confirmed' : 'sent-back') : e.state;
      return h('div', { class: 'errand' },
        box(shown, pending !== null),
        pic(e.picture),
        h('span', { class: 'words' }, e.words),
        !pending && h('span', { class: 'state' }, t(`home.state.${e.state}` as StringKey)),
        !pending && e.state === 'ticked' && h('span', { class: 'row' },
          h('button', { class: 'primary', onclick: () => { state.pending = { kind: 'confirm', list: list.id, errand: e.id }; render(); } }, t('home.confirm')),
          h('button', { class: 'danger', onclick: () => { state.pending = { kind: 'send-back', list: list.id, errand: e.id }; render(); } }, t('home.sendBack'))),
        pending && h('div', { class: 'ask' },
          h('p', {}, pending.kind === 'confirm' ? t('home.confirm.ask') : t('home.sendBack.ask', { carrier: carrierName(list.carrier) })),
          pending.kind === 'send-back' && h('p', { class: 'line' }, e.line ?? t('home.defaultLine')),
          h('div', { class: 'bar' },
            h('button', { class: 'primary', onclick: () => void apply((b) => (pending.kind === 'confirm' ? confirmErrand : sendBack)(b, list.id, e.id)) }, t('home.yes')),
            h('button', { onclick: () => { state.pending = null; render(); } }, t('home.cancel')))));
    }));
}

function newDraft(): Draft {
  return { errands: [{ picture: null, words: '', line: '' }], carrier: { kind: 'kiur' }, prize: { kind: 'game-coins', count: 3 }, previewing: false, missing: false };
}

function stepper(value: number, set: (n: number) => void): HTMLElement {
  return h('span', { class: 'stepper' },
    h('button', { 'aria-label': '−', disabled: value <= 1, onclick: () => set(value - 1) }, '−'),
    h('output', {}, String(value)),
    h('button', { 'aria-label': '+', disabled: value >= 99, onclick: () => set(value + 1) }, '+'));
}

function choice(id: string, label: string, pressed: boolean, onClick: () => void): HTMLElement {
  return h('button', { 'aria-pressed': String(pressed), onclick: onClick }, pic(id), label);
}

/** The saved errands above an errand's pictures: a tap fills the errand in; the one shown can be saved or forgotten. */
function savedErrands(book: ErrandBook, e: DraftErrand): (HTMLElement | false)[] {
  const words = e.words.trim();
  const match = book.saved.find((s) => s.picture === e.picture && s.words === words);
  const forgetting = state.pending?.kind === 'forget' && match && state.pending.saved === match.id;
  return [
    book.saved.length > 0 && h('p', { class: 'what' }, t('home.saved.title')),
    book.saved.length > 0 && h('div', { class: 'grid saved' }, ...book.saved.map((s) => choice(s.picture, s.words, s === match, () => {
      e.picture = s.picture;
      e.words = s.words;
      e.line = s.line ?? '';
      render();
    }))),
    // the words are read as the button is pressed (typing does not redraw the form)
    !match && e.picture !== null && book.saved.length < MAX_SAVED && h('div', { class: 'bar' },
      h('button', { onclick: () => {
        const typed = e.words.trim();
        const line = e.line.trim();
        if (typed === '') {
          state.notice = t('home.new.missing');
          render();
        } else void apply((b) => saveErrand(b, { picture: e.picture as SavedErrand['picture'], words: typed, ...(line ? { line } : {}) }));
      } }, `☆ ${t('home.saved.save')}`)),
    match !== undefined && !forgetting && h('div', { class: 'bar' },
      h('button', { class: 'danger', onclick: () => { state.pending = { kind: 'forget', saved: match.id }; render(); } }, t('home.saved.forget'))),
    forgetting === true && h('div', { class: 'ask' }, h('p', {}, t('home.saved.forget.ask', { words: match?.words ?? '' })), h('div', { class: 'bar' },
      h('button', { class: 'danger', onclick: () => void apply((b) => forgetErrand(b, match?.id ?? '')) }, t('home.yes')),
      h('button', { onclick: () => { state.pending = null; render(); } }, t('home.cancel')))),
  ];
}

function draftForm(book: ErrandBook, draft: Draft): HTMLElement {
  const carriers: Carrier[] = [{ kind: 'kiur' }, ...wanderers.wanderers.map((w): Carrier => ({ kind: 'wanderer', id: w.id })), ...VISITORS.map((id): Carrier => ({ kind: 'visitor', id }))];
  const sameCarrier = (c: Carrier) => c.kind === draft.carrier.kind && (c.kind === 'kiur' || (draft.carrier.kind !== 'kiur' && c.id === draft.carrier.id));
  const prize = draft.prize;
  return h('section', {},
    h('h2', {}, t('home.new')),
    h('h3', {}, t('home.new.errands')),
    ...draft.errands.map((e, i) => h('div', { class: 'card' },
      ...savedErrands(book, e),
      h('div', { class: 'grid' }, ...ERRAND_PICTURES.map((id) => choice(id, t(`home.picture.${id}` as StringKey), e.picture === id, () => { e.picture = id; render(); }))),
      h('label', {}, t('home.new.words'), h('input', { type: 'text', maxlength: 60, value: e.words, oninput: (ev: Event) => { e.words = (ev.target as HTMLInputElement).value; } })),
      h('label', {}, t('home.new.line'), h('input', { type: 'text', maxlength: 120, value: e.line, oninput: (ev: Event) => { e.line = (ev.target as HTMLInputElement).value; } })),
      draft.errands.length > 1 && h('div', { class: 'bar' }, h('button', { class: 'danger', onclick: () => { draft.errands.splice(i, 1); render(); } }, t('home.new.remove'))))),
    draft.errands.length < MAX_ERRANDS && h('div', { class: 'bar' }, h('button', { onclick: () => { draft.errands.push({ picture: null, words: '', line: '' }); render(); } }, `+ ${t('home.new.add')}`)),
    h('h3', {}, t('home.new.carrier')),
    h('div', { class: 'grid' }, ...carriers.map((c) => choice(c.kind === 'kiur' ? 'kiur' : c.id, carrierName(c), sameCarrier(c), () => { draft.carrier = c; render(); }))),
    h('h3', {}, t('home.new.prize')),
    h('div', { class: 'grid' },
      choice('game-coins', t('home.prize.game-coins'), prize.kind === 'game-coins', () => { draft.prize = { kind: 'game-coins', count: 3 }; render(); }),
      choice('errand-coins', t('home.prize.errand-coins'), prize.kind === 'errand-coins', () => { draft.prize = { kind: 'errand-coins', count: 2 }; render(); }),
      ...TOKENS.map((id) => choice(id, t(`home.token.${id}` as StringKey), prize.kind === 'token' && prize.token === id, () => { draft.prize = { kind: 'token', token: id }; render(); })),
      choice('none', t('home.prize.none'), prize.kind === 'none', () => { draft.prize = { kind: 'none' }; render(); })),
    (prize.kind === 'game-coins' || prize.kind === 'errand-coins') && h('div', { class: 'row' }, stepper(prize.count, (n) => { draft.prize = { ...prize, count: n }; render(); }),
      prize.kind === 'errand-coins' && h('span', {}, t('home.prize.sum', { euros: euros(prize.count * book.coinCents) }))),
    prize.kind === 'token' && h('label', {}, t('home.new.tokenWords'), h('input', { type: 'text', maxlength: 60, value: prize.words ?? '', oninput: (ev: Event) => {
      const words = (ev.target as HTMLInputElement).value.trim();
      draft.prize = words ? { kind: 'token', token: prize.token, words } : { kind: 'token', token: prize.token };
    } })),
    draft.missing && h('p', { class: 'trouble' }, t('home.new.missing')),
    // always in reach at the foot of the screen, however long the form
    h('div', { class: 'bar sticky' },
      h('button', { onclick: () => { state.draft = null; render(); } }, t('home.cancel')),
      h('button', { class: 'primary', onclick: () => {
        draft.missing = draft.errands.some((e) => e.picture === null || e.words.trim() === '');
        draft.previewing = !draft.missing;
        render();
      } }, t('home.new.preview'))));
}

function draftPreview(book: ErrandBook, draft: Draft): HTMLElement {
  const send = () => {
    const player = state.player;
    if (!player) return;
    void apply((b) => sendList(b, {
      id: newListId(), player, carrier: draft.carrier, prize: draft.prize,
      errands: draft.errands.map((e) => ({ picture: e.picture!, words: e.words.trim(), ...(e.line.trim() ? { line: e.line.trim() } : {}) })),
    })).then(() => {
      if (state.read?.ok && state.player && openListOf(state.read.book, state.player)) state.draft = null;
      render();
    });
  };
  return h('section', {},
    h('h2', {}, t('home.new.previewTitle')),
    h('div', { class: 'card' },
      h('div', { class: 'row' }, pic(draft.carrier.kind === 'kiur' ? 'kiur' : draft.carrier.id), h('span', { class: 'grow' }, carrierName(draft.carrier))),
      ...draft.errands.map((e) => h('div', { class: 'errand' }, box('open'), pic(e.picture!), h('span', { class: 'words' }, e.words.trim()))),
      h('div', { class: 'row' }, pic(prizePicture(draft.prize)), h('span', { class: 'grow' }, prizeText(book, draft.prize)))),
    h('div', { class: 'bar' },
      h('button', { onclick: () => { draft.previewing = false; render(); } }, t('home.new.edit')),
      h('button', { class: 'primary', onclick: send }, t('home.new.send'))));
}

function cashIns(book: ErrandBook, player: string): HTMLElement {
  const asks = book.cashIns.filter((c) => c.player === player && c.state === 'asked');
  return h('section', {},
    h('h2', {}, t('home.cashIns')),
    asks.length === 0 && h('p', { class: 'note' }, t('home.cashIns.none')),
    ...asks.map((c) => {
      const mismatch = cashInMismatch(book, c);
      const pending = state.pending?.kind === 'paid' && state.pending.cashIn === c.id;
      const token = c.item.kind === 'token' ? book.lists.find((l) => c.item.kind === 'token' && l.id === c.item.list)?.prize : undefined;
      const label = c.item.kind === 'errand-coins'
        ? t('home.cashIn.coins', { count: c.item.count, euros: euros(cashInCents(book, c)) })
        : token && token.kind === 'token' ? prizeText(book, token) : '';
      return h('div', { class: 'card' },
        h('div', { class: 'row' }, pic(c.item.kind === 'errand-coins' ? 'errand-coins' : token?.kind === 'token' ? token.token : 'other'), h('span', { class: 'grow' }, label)),
        mismatch && h('p', { class: 'mismatch' }, t('home.cashIn.mismatch', { held: coinBalance(book, player) })),
        !pending && !mismatch && h('div', { class: 'bar' }, h('button', { class: 'primary', onclick: () => { state.pending = { kind: 'paid', cashIn: c.id }; render(); } }, t(c.item.kind === 'token' ? 'home.cashIn.given' : 'home.cashIn.paid'))),
        pending && h('div', { class: 'ask' }, h('p', {}, t('home.cashIn.ask')), h('div', { class: 'bar' },
          h('button', { class: 'primary', onclick: () => void apply((b) => markPaid(b, c.id)) }, t('home.yes')),
          h('button', { onclick: () => { state.pending = null; render(); } }, t('home.cancel')))));
    }));
}

function coinValue(book: ErrandBook): HTMLElement {
  const pending = state.pending?.kind === 'coin-value' ? state.pending : null;
  // a scale of four values: the one picked is ringed, a new pick is asked before it is kept
  const shown = pending?.cents ?? book.coinCents;
  return h('section', {},
    h('h2', {}, t('home.coinValue')),
    h('div', { class: 'tabs scale', role: 'group', 'aria-label': t('home.coinValue') }, ...COIN_PRESETS.map((cents) => h('button', {
      'aria-pressed': String(cents === shown),
      onclick: () => { state.pending = cents === book.coinCents ? null : { kind: 'coin-value', cents }; render(); },
    }, `${euros(cents)} €`))),
    pending && h('div', { class: 'ask' }, h('p', {}, t('home.coinValue.ask', { euros: euros(pending.cents ?? 0) })), h('div', { class: 'bar' },
      h('button', { class: 'primary', onclick: () => void apply((b) => setCoinCents(b, pending.cents ?? 0)) }, t('home.yes')),
      h('button', { onclick: () => { state.pending = null; render(); } }, t('home.cancel')))));
}

// ---- the page ----

function render(): void {
  const page = document.getElementById('page')!;
  const parts: Child[] = [h('h1', {}, t('home.title')), trouble()];
  if (state.read?.ok) {
    const book = state.read.book;
    parts.push(tabs(book));
    const player = state.player;
    if (!player) parts.push(h('p', { class: 'note' }, t('home.noPlayers')));
    else {
      const list = openListOf(book, player);
      if (list) parts.push(openList(book, list));
      else if (state.draft) parts.push(state.draft.previewing ? draftPreview(book, state.draft) : draftForm(book, state.draft));
      else parts.push(h('div', { class: 'bar' }, h('button', { class: 'primary', onclick: () => { state.draft = newDraft(); render(); } }, `+ ${t('home.new')}`)));
      parts.push(cashIns(book, player), coinValue(book));
    }
  }
  if (state.notice) parts.push(h('p', { class: 'note', role: 'status' }, state.notice));
  parts.push(h('p', { class: 'note' }, t('home.plainHttp')));
  page.replaceChildren(...parts.filter((p): p is Node | string => p !== null && p !== false));
}

void refresh();
// the student's ticks show up while the page is open; not while the parent is in the middle of something
setInterval(() => {
  if (!state.draft && !state.pending && !document.hidden) void refresh();
}, 5000);
