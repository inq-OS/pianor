/**
 * The parent's page of errands from home (ft_Y_17): served by the laptop's home port to a paired phone (and opened on the
 * laptop from the teacher's Home page). On a phone the key comes in the address's `#` part once, is kept on the phone and
 * dropped from the address; on the laptop itself it is handed over by the errand manager and kept nowhere (SEC-11), so the
 * laptop never holds the key the phones sign their coin record with (SEC-12). Every change goes through a rule of
 * `core/errands` and previews its result before it is sent (d286). Parent text is only ever set as text, never as markup.
 */
import './page.css';
import { z } from 'zod';
import wanderers from '../../content/world/wanderers.json';
import {
  ERRAND_PICTURES, MAX_ERRANDS, SNIPPET_PICTURE, READY_LINES, TOKENS, VISITORS, cashInCents, cashInMismatch, changeList, coinBalance, confirmErrand, declineCashIn,
  COIN_PRESETS, MAX_SAVED, forgetErrand, markPaid, remindErrand, saveErrand, openListOf, sendBack, sendList, setCoinCents, takeBack,
  type Carrier, type Errand, type ErrandBook, type ErrandList, type ErrandState, type Prize, type ReadyLine, type SavedErrand, type Step,
} from '../core/errands/errands';
import { ledgerTroubles, restartLedger, withLedger, type LedgerCheck } from '../core/errands/ledger';
import { setLanguage } from '../core/text/language';
import { t, type StringKey } from '../core/text/strings';
import { createHomeClient, type BookRead, type HomeClient } from '../io/home/homeClient';
import { HOME_READY, isLoopback } from '../io/home/handover';
import { checkLedger, ledgerKey, signLedger } from '../io/home/ledgerSeal';
import { macKey } from '../io/home/sign';
import { bytesToHex } from '@noble/hashes/utils.js';
import { encode as qrEncode } from 'uqr';
import { carrierName, euros, newListId, placeholderPicture } from './view';
import { lessonsSection, nowCard, type LessonState } from './lessons';
import { RECORD_STORE, recordFromHash, recordKeyOf, recordStand, shareAddress, touchesCoins, type RecordStand } from './record';

const KEY_STORE = 'pianor-home-key';
/** The last record number this phone saw (SEC-12): an older record put back on the laptop then shows. */
const SEEN_STORE = 'pianor-home-ledger-seen';
// the page's CSP allows no eval: zod checks without its compiled fast path
z.config({ jitless: true });

// ---- language and key ----

const params = new URLSearchParams(location.search);
setLanguage(params.get('lang') === 'en' ? 'en' : 'et');
document.documentElement.lang = params.get('lang') === 'en' ? 'en' : 'et';
document.title = t('home.title');

/** Whether this page may keep things: on a phone yes (if the browser lets it), on the laptop itself never (SEC-11). */
const keeps = !isLoopback(location.hostname);

function stored(name: string): string | null {
  try {
    return keeps ? localStorage.getItem(name) : null;
  } catch {
    return null;
  }
}

function forget(name: string): void {
  try {
    if (keeps) localStorage.removeItem(name);
  } catch {
    // nothing kept
  }
}

function store(name: string, value: string): void {
  try {
    if (keeps) localStorage.setItem(name, value);
  } catch {
    // a phone that keeps nothing: it lives only in this page's memory
  }
}

function hostOf(origin: string): string {
  try {
    return new URL(origin).hostname;
  } catch {
    return '';
  }
}

/** The key handed over by the errand manager that opened this page on the laptop (never in the address: it would stay in the browser's history). */
function handedKey(): Promise<string> {
  const opener = window.opener as Window | null;
  if (keeps || !opener) return Promise.resolve('');
  return new Promise((resolve) => {
    const done = (key: string) => {
      window.removeEventListener('message', onMessage);
      resolve(key);
    };
    const onMessage = (e: MessageEvent) => {
      const key = (e.data as { k?: unknown } | null)?.k;
      // only the game on this laptop hands a key over: a site that opened this page could hand a wrong one (and pause the port)
      if (e.source === opener && isLoopback(hostOf(e.origin)) && typeof key === 'string' && /^[0-9a-f]{32}$/u.test(key)) done(key);
    };
    window.addEventListener('message', onMessage);
    opener.postMessage(HOME_READY, '*');
    setTimeout(() => done(''), 3000);
  });
}

async function takeKey(): Promise<string> {
  const fromHash = /(?:^#|&)k=([0-9a-f]{32})(?:&|$)/u.exec(location.hash)?.[1];
  // the coin check another parent's phone shared (SEC-12): kept like the key, and dropped from the address too
  const record = recordFromHash(location.hash);
  // a phone paired again (after Unpair all, say) takes the coin check anew: the one it kept may be a record no phone keeps now
  if (fromHash && fromHash !== stored(KEY_STORE)) forget(RECORD_STORE);
  if (fromHash) store(KEY_STORE, fromHash);
  if (record) store(RECORD_STORE, record);
  if (fromHash || record) history.replaceState(null, '', location.pathname + location.search);
  if (!keeps) {
    // a key an older Pianor kept on the laptop goes
    try {
      localStorage.removeItem(KEY_STORE);
    } catch {
      // nothing kept
    }
  }
  return fromHash ?? stored(KEY_STORE) ?? (await handedKey());
}

let client: HomeClient = createHomeClient({ kind: 'parent', key: '' });
/** This phone's own pairing key (SEC-07); '' without one. */
let ownKey = '';
/** How this phone stands with the parents' coin check (`./record.ts`); missing until the book is read. */
let stand: RecordStand = { kind: 'missing' };
/** The key the phones sign their coin record with (SEC-12): from the shared secret; null while this phone lacks it. */
let recordKey: Uint8Array | null = null;
/** The last record number seen under this secret: kept as `<secret's fingerprint>:<number>`, so a new secret starts at 0. */
let seen = 0;
let fingerprint = '';
/** The share code is on screen (`shareSection`). */
let sharing = false;

/** Takes the stand the book's record gives: the signing key, and the last record number seen under its secret. */
function takeStand(next: RecordStand): void {
  const secret = next.kind === 'missing' ? '' : next.secret;
  if (next.kind === 'kept' && next.keep) store(RECORD_STORE, next.secret);
  stand = next;
  // the first phone's record seen so far was kept under its own key's fingerprint: it stays so
  const own = ownKey && secret === bytesToHex(ledgerKey(ownKey));
  const print = !secret ? '' : bytesToHex(macKey(own ? ownKey : secret)).slice(0, 16);
  if (print === fingerprint) return;
  fingerprint = print;
  recordKey = secret ? recordKeyOf(secret) : null;
  const [was, number] = (stored(SEEN_STORE) ?? '').split(':');
  seen = secret && was === fingerprint ? Number(number) || 0 : 0;
}

/** The book's coin record as this phone sees it. */
function ledgerCheck(book: ErrandBook): LedgerCheck {
  return recordKey ? checkLedger(recordKey, book.ledger, seen) : { ok: false, why: 'none' };
}

/** The players whose coin history the parents' record does not back (SEC-12); none on a page without a key. */
function ledgerTrouble(book: ErrandBook): ReadonlySet<string> {
  return recordKey ? ledgerTroubles(book, ledgerCheck(book)) : new Set();
}

// ---- state ----

/** `keep`: the errand of the list being changed that this one is (it keeps its state, shown as `state`). */
interface DraftErrand { picture: string | null; words: string; line: string; keep?: string; state?: ErrandState }
/** `editing`: the id of the sent list this draft changes; none for a new list. */
interface Draft { errands: DraftErrand[]; carrier: Carrier; prize: Prize; previewing: boolean; missing: boolean; editing?: string }
/** A change waiting for the parent's yes, shown with its result; `ready` is the line picked for a send-back or a reminder (null: the written one). */
interface Pending {
  kind: 'confirm' | 'send-back' | 'remind' | 'take-back' | 'paid' | 'decline' | 'coin-value' | 'forget' | 'restart-record';
  list?: string; errand?: string; cashIn?: string; cents?: number; saved?: string; ready?: ReadyLine | null;
}

/** A sheet photo shrunk on the phone and shown before it is sent (d286): a JPEG data URL, and the piece's name typed. */
interface PhotoDraft { url: string; title: string; sending: boolean }
/** The photo section's own line: opening a photo, or what became of the last one sent (shown under its button). */
let photoLine: { text: string; done: boolean } | null = null;

/** Which part of the page shows: the parent's errands or the teacher's lessons (ft_Y_18 step 9); kept on the phone. */
type View = 'errands' | 'lessons';
const VIEW_STORE = 'pianor-home-view';

const state: { read: BookRead | null; player: string | null; draft: Draft | null; pending: Pending | null; notice: string; photo: PhotoDraft | null; view: View; lessons: LessonState } = {
  read: null, player: null, draft: null, pending: null, notice: '', photo: null, view: 'errands', lessons: { draft: null, picking: null },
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

/** Applies a rule and reads the book again; true when it was written. */
async function apply(rule: (book: ErrandBook) => Step): Promise<boolean> {
  // the phone's own coin record goes with every change (SEC-12)
  let noRecord = false;
  const result = await client.change((book) => {
    const step = rule(book);
    // a phone without the parents' coin check changes no coins: its record would not be the other phones' (SEC-12)
    if (step.ok && stand.kind === 'missing' && touchesCoins(book, step.book)) {
      noRecord = true;
      return { ok: false, why: 'mismatch' };
    }
    if (!step.ok || !recordKey) return step;
    const key = recordKey;
    return { ok: true, book: withLedger(book, step.book, ledgerCheck(book), (seq, entries) => signLedger(key, seq, entries)) };
  });
  state.pending = null;
  state.notice = result.ok ? t('home.saved') : noRecord ? t('home.record.needed') : t('home.refused', { why: result.why });
  await refresh();
  return result.ok;
}

async function refresh(): Promise<void> {
  state.read = await client.readBook();
  if (state.read.ok) {
    takeStand(recordStand(ownKey, stored(RECORD_STORE), state.read.book.ledger));
    const check = ledgerCheck(state.read.book);
    if (check.ok && check.seq > seen) {
      seen = check.seq;
      store(SEEN_STORE, `${fingerprint}:${seen}`);
    }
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
    'aria-pressed': String(p.id === state.player), onclick: () => { state.player = p.id; state.draft = null; state.pending = null; state.lessons = { draft: null, picking: null }; render(); },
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

/**
 * The lines the parent picks from for a send-back or a reminder, as the carrier will say them: the written line (or, sent
 * back with none written, the game's plain default), then the ready lines. A reminder with no written line starts on the first ready one.
 */
function lineChoices(e: Errand, kind: 'send-back' | 'remind'): { ready: ReadyLine | null; text: string }[] {
  const written = e.line ?? (kind === 'send-back' ? t('errands.carrier.defaultLine') : null);
  return [...(written === null ? [] : [{ ready: null, text: written }]), ...READY_LINES.map((ready) => ({ ready, text: t(`errands.ready.${ready}`) }))];
}

function lineAsk(list: ErrandList, e: Errand, pending: Pending & { kind: 'send-back' | 'remind' }): HTMLElement[] {
  const ask = pending.kind === 'send-back' ? t('home.sendBack.ask', { carrier: carrierName(list.carrier) }) : t('home.remind.ask', { carrier: carrierName(list.carrier) });
  const picked = pending.ready ?? null;
  return [
    h('p', {}, ask),
    h('div', { class: 'lines', role: 'radiogroup' }, ...lineChoices(e, pending.kind).map((c) => h('button', {
      class: 'line', role: 'radio', 'aria-checked': String(c.ready === picked), 'aria-pressed': String(c.ready === picked),
      onclick: () => { pending.ready = c.ready; render(); },
    }, `${c.ready === picked ? '✓' : '○'} ${c.text}`))),
  ];
}

/** The list's own changes: take it back, or change it (a draft filled with it). */
function listActions(list: ErrandList): HTMLElement | false {
  if (list.state !== 'sent' && list.state !== 'delivered') return false;
  if (state.pending?.kind === 'take-back' && state.pending.list === list.id) {
    return h('div', { class: 'ask' }, h('p', {}, t('home.list.takeBack.ask', { carrier: carrierName(list.carrier) })), h('div', { class: 'bar' },
      h('button', { class: 'danger', onclick: () => void apply((b) => takeBack(b, list.id)) }, t('home.yes')),
      h('button', { onclick: () => { state.pending = null; render(); } }, t('home.cancel'))));
  }
  return h('div', { class: 'bar' },
    h('button', { onclick: () => { state.draft = draftOf(list); state.pending = null; render(); } }, t('home.list.change')),
    h('button', { class: 'danger', onclick: () => { state.pending = { kind: 'take-back', list: list.id }; render(); } }, t('home.list.takeBack')));
}

function draftOf(list: ErrandList): Draft {
  return {
    errands: list.errands.map((e) => ({ picture: e.picture, words: e.words, line: e.line ?? '', keep: e.id, state: e.state })),
    carrier: list.carrier, prize: list.prize, previewing: false, missing: false, editing: list.id,
  };
}

function openList(book: ErrandBook, list: ErrandList): HTMLElement {
  const stateKey: Record<string, StringKey> = { sent: 'home.list.sent', delivered: 'home.list.delivered', complete: 'home.list.complete' };
  return h('section', {},
    h('h2', {}, t('home.list')),
    h('div', { class: 'row' }, pic(list.carrier.kind === 'kiur' ? 'kiur' : list.carrier.id), h('span', { class: 'grow' }, h('span', { class: 'what' }, `${t('home.new.carrier')}: `), carrierName(list.carrier)), h('span', { class: list.state === 'complete' ? 'done' : 'note' }, t(stateKey[list.state] ?? 'home.list.sent'))),
    h('div', { class: 'row' }, pic(prizePicture(list.prize)), h('span', { class: 'grow' }, h('span', { class: 'what' }, `${t('home.new.prize')}: `), prizeText(book, list.prize))),
    ...list.errands.map((e) => {
      const pending = state.pending?.list === list.id && state.pending.errand === e.id ? state.pending : null;
      const shown = pending ? ({ confirm: 'confirmed', 'send-back': 'sent-back' } as Record<string, ErrandState>)[pending.kind] ?? e.state : e.state;
      const followUp = (kind: 'send-back' | 'remind') => () => { state.pending = { kind, list: list.id, errand: e.id, ready: kind === 'remind' && !e.line ? READY_LINES[0] : null }; render(); };
      const yes = (p: Pending) => () => void apply((b) => {
        if (p.kind === 'confirm') return confirmErrand(b, list.id, e.id);
        const ready = p.ready ?? undefined;
        return p.kind === 'send-back' ? sendBack(b, list.id, e.id, ready) : remindErrand(b, list.id, e.id, ready);
      });
      return h('div', { class: 'errand' },
        box(shown, pending !== null),
        pic(e.picture),
        h('span', { class: 'words' }, e.words),
        snippetText(e),
        !pending && h('span', { class: 'state' }, t(`home.state.${e.state}` as StringKey)),
        !pending && e.lineOwed && h('span', { class: 'note' }, t('home.lineOwed')),
        !pending && e.state === 'ticked' && h('span', { class: 'row' },
          h('button', { class: 'primary', onclick: () => { state.pending = { kind: 'confirm', list: list.id, errand: e.id }; render(); } }, t('home.confirm')),
          h('button', { class: 'danger', onclick: followUp('send-back') }, t('home.sendBack'))),
        !pending && list.state === 'delivered' && (e.state === 'open' || e.state === 'sent-back') && h('span', { class: 'row' },
          h('button', { onclick: followUp('remind') }, t('home.remind'))),
        pending && h('div', { class: 'ask' },
          ...(pending.kind === 'send-back' || pending.kind === 'remind' ? lineAsk(list, e, pending as Pending & { kind: 'send-back' | 'remind' }) : [h('p', {}, t('home.confirm.ask'))]),
          h('div', { class: 'bar' },
            h('button', { class: 'primary', onclick: yes(pending) }, t('home.yes')),
            h('button', { onclick: () => { state.pending = null; render(); } }, t('home.cancel')))));
    }),
    listActions(list));
}

/** A snippet mission's goal and where the student is (ft_Y_21): written on the laptop, only shown here. */
function snippetText(e: Errand): HTMLElement | false {
  const s = e.snippet;
  const p = e.progress;
  if (!s || !p) return false;
  return h('span', { class: 'note' },
    t('home.snippet.goal', { from: s.from, to: s.to, start: s.startBpm, goal: s.goalBpm, step: s.stepBpm, laps: s.goalLaps }),
    ' · ',
    t('home.snippet.now', { bpm: p.bpm, streak: p.streak, laps: s.goalLaps }));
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
    h('h2', {}, t(draft.editing ? 'home.list.change' : 'home.new')),
    h('h3', {}, t('home.new.errands')),
    ...draft.errands.map((e, i) => e.picture === SNIPPET_PICTURE ? h('div', { class: 'card' },
      // a snippet is written on the laptop (ft_Y_21): a change keeps it as it is, or drops it
      h('div', { class: 'row' }, box(e.state ?? 'open'), pic(SNIPPET_PICTURE), h('span', { class: 'words' }, e.words)),
      draft.errands.length > 1 && h('div', { class: 'bar' }, h('button', { class: 'danger', onclick: () => { draft.errands.splice(i, 1); render(); } }, t('home.new.remove')))) : h('div', { class: 'card' },
      // an errand of the list being changed keeps its state: shown, so the parent sees what a change keeps
      e.state !== undefined && h('div', { class: 'row' }, box(e.state), h('span', { class: 'state' }, t(`home.state.${e.state}` as StringKey))),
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
    const errands = draft.errands.map((e) => ({ picture: e.picture!, words: e.words.trim(), ...(e.line.trim() ? { line: e.line.trim() } : {}) }));
    const editing = draft.editing;
    void apply((b) => (editing
      ? changeList(b, editing, { carrier: draft.carrier, prize: draft.prize, errands: errands.map((e, i) => ({ ...e, ...(draft.errands[i]!.keep ? { keep: draft.errands[i]!.keep } : {}) })) })
      : sendList(b, { id: newListId(), player, carrier: draft.carrier, prize: draft.prize, errands }))).then((ok) => {
      if (ok) state.draft = null;
      render();
    });
  };
  return h('section', {},
    h('h2', {}, t(draft.editing ? 'home.change.previewTitle' : 'home.new.previewTitle')),
    h('div', { class: 'card' },
      h('div', { class: 'row' }, pic(draft.carrier.kind === 'kiur' ? 'kiur' : draft.carrier.id), h('span', { class: 'grow' }, carrierName(draft.carrier))),
      ...draft.errands.map((e) => h('div', { class: 'errand' }, box(e.state ?? 'open'), pic(e.picture!), h('span', { class: 'words' }, e.words.trim()))),
      h('div', { class: 'row' }, pic(prizePicture(draft.prize)), h('span', { class: 'grow' }, prizeText(book, draft.prize)))),
    h('div', { class: 'bar' },
      h('button', { onclick: () => { draft.previewing = false; render(); } }, t('home.new.edit')),
      h('button', { class: 'primary', onclick: send }, t(draft.editing ? 'home.change.send' : 'home.new.send'))));
}

function cashIns(book: ErrandBook, player: string): HTMLElement {
  const asks = book.cashIns.filter((c) => c.player === player && c.state === 'asked');
  return h('section', {},
    h('h2', {}, t('home.cashIns')),
    asks.length === 0 && h('p', { class: 'note' }, t('home.cashIns.none')),
    ...asks.map((c) => {
      // the parents' record not backing the history (said once above, SEC-12) leaves Not now only, as a mismatch does
      const own = cashInMismatch(book, c);
      const mismatch = own || ledgerTrouble(book).has(player);
      const pending = (state.pending?.kind === 'paid' || state.pending?.kind === 'decline') && state.pending.cashIn === c.id ? state.pending : null;
      const token = c.item.kind === 'token' ? book.lists.find((l) => c.item.kind === 'token' && l.id === c.item.list)?.prize : undefined;
      const label = c.item.kind === 'errand-coins'
        ? t('home.cashIn.coins', { count: c.item.count, euros: euros(cashInCents(book, c)) })
        : token && token.kind === 'token' ? prizeText(book, token) : '';
      return h('div', { class: 'card' },
        h('div', { class: 'row' }, pic(c.item.kind === 'errand-coins' ? 'errand-coins' : token?.kind === 'token' ? token.token : 'other'), h('span', { class: 'grow' }, label)),
        own && h('p', { class: 'mismatch' }, t('home.cashIn.mismatch', { held: coinBalance(book, player) })),
        // a mismatch is never marked paid, but it can always be declined (ft_Y_17.AC15)
        !pending && h('div', { class: 'bar' },
          !mismatch && h('button', { class: 'primary', onclick: () => { state.pending = { kind: 'paid', cashIn: c.id }; render(); } }, t(c.item.kind === 'token' ? 'home.cashIn.given' : 'home.cashIn.paid')),
          // on a mismatch Not now is the only way on: shown as the main button
          h('button', { ...(mismatch ? { class: 'primary' } : {}), onclick: () => { state.pending = { kind: 'decline', cashIn: c.id }; render(); } }, t('home.cashIn.decline'))),
        pending && h('div', { class: 'ask' }, h('p', {}, t(pending.kind === 'paid' ? 'home.cashIn.ask' : 'home.cashIn.decline.ask')), h('div', { class: 'bar' },
          h('button', { class: 'primary', onclick: () => void apply((b) => (pending.kind === 'paid' ? markPaid : declineCashIn)(b, c.id)) }, t('home.yes')),
          h('button', { onclick: () => { state.pending = null; render(); } }, t('home.cancel')))));
    }));
}

/** The parents' own coin record does not back this player's history (SEC-12): said once, with the way to start it again. */
function recordWarning(book: ErrandBook, player: string): HTMLElement | null {
  if (!ledgerTrouble(book).has(player) || !recordKey) return null;
  const key = recordKey;
  const asking = state.pending?.kind === 'restart-record';
  const seq = Math.max(seen, book.ledger?.seq ?? 0) + 1;
  return h('section', {},
    h('p', { class: 'mismatch', role: 'alert' }, t(ledgerCheck(book).ok ? 'home.record.mismatch' : 'home.record.none', { name: book.players.find((p) => p.id === player)?.name ?? '' })),
    !asking && h('div', { class: 'bar' }, h('button', { onclick: () => { state.pending = { kind: 'restart-record' }; render(); } }, t('home.record.restart'))),
    asking && h('div', { class: 'ask' }, h('p', {}, t('home.record.restart.ask')), h('div', { class: 'bar' },
      // the safe way first and as the main button: accepting approves whatever was changed
      h('button', { class: 'primary', onclick: () => { state.pending = null; render(); } }, t('home.cancel')),
      h('button', { onclick: () => void apply((b) => ({ ok: true, book: restartLedger(b, seq, (n, entries) => signLedger(key, n, entries)) })) }, t('home.record.restart.yes')))));
}

/** A phone that lacks the parents' coin check (SEC-12): what to do, said once above the player's errands. */
function recordMissing(): HTMLElement | null {
  if (stand.kind !== 'missing') return null;
  return h('p', { class: 'mismatch', role: 'status' }, t('home.record.missing'));
}

/** The QR code of `text`, drawn as one SVG path (no picture to load: the page's CSP allows none from elsewhere). */
function qrSvg(text: string): SVGSVGElement {
  const { data, size } = qrEncode(text, { ecc: 'M', border: 4 });
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('class', 'qr');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', t('home.record.share'));
  svg.setAttribute('shape-rendering', 'crispEdges');
  const back = document.createElementNS(ns, 'rect');
  back.setAttribute('width', String(size));
  back.setAttribute('height', String(size));
  back.setAttribute('fill', '#fff');
  const dots = document.createElementNS(ns, 'path');
  let d = '';
  data.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) d += `M${x} ${y}h1v1h-1z`;
  }));
  dots.setAttribute('d', d);
  dots.setAttribute('fill', '#000');
  svg.append(back, dots);
  return svg;
}

/**
 * The parents' coin check handed to the other parent's phone (SEC-12, ft_Y_17.AC20): a code that phone scans, opening this
 * page with the secret after `#`. Only on a phone sure of the secret, and shown only when asked for.
 */
function shareSection(): HTMLElement | null {
  if (stand.kind !== 'kept' || !keeps) return null;
  const secret = stand.secret;
  if (!sharing) return h('div', { class: 'bar' }, h('button', { onclick: () => { sharing = true; render(); } }, t('home.record.share')));
  const lang = document.documentElement.lang === 'en' ? 'en' : 'et';
  return h('section', { class: 'card' },
    h('h2', {}, t('home.record.share')),
    h('p', { class: 'mismatch' }, t('home.record.share.note')),
    qrSvg(shareAddress(location.origin, location.pathname, lang, secret)),
    h('div', { class: 'bar' }, h('button', { class: 'primary', onclick: () => { sharing = false; render(); } }, t('home.record.share.done'))));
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

/** A Monday (day 19723 of the Unix epoch), for the names of the weekdays in the page's language. */
const A_MONDAY = 19_723 * 86_400_000;

/**
 * The player's week (ft_Y_18.AC6), as the game last wrote it: a bar of minutes for each day from Monday with today's
 * ringed, the level with its XP filled, and each curriculum piece's deadline, level and expected level. Numbers only.
 */
function weekBlock(book: ErrandBook, player: string, withPieces = true): HTMLElement {
  const week = book.weeks?.find((w) => w.player === player);
  const name = book.players.find((p) => p.id === player)?.name ?? '';
  const lang = document.documentElement.lang;
  if (!week) return h('section', {}, h('h2', {}, t('home.week')), h('p', { class: 'note' }, t('home.week.none', { name })));
  const most = Math.max(30, ...week.minutes);
  const days = week.minutes.map((m, i) => {
    const fill = h('span', { class: 'fill' });
    // set through the style object: the page's CSP refuses style attributes
    fill.style.height = `${Math.round((m / most) * 100)}%`;
    const day = new Date(A_MONDAY + i * 86_400_000).toLocaleDateString(lang, { weekday: 'short', timeZone: 'UTC' });
    return h('div', { class: i === week.today ? 'day today' : 'day' }, h('span', { class: 'col' }, fill), h('span', { class: 'mins' }, String(m)), h('span', { class: 'dname' }, day));
  });
  const xp = h('progress', { max: '100', value: String(Math.round(week.progress * 100)) });
  const when = new Date(week.written).toLocaleString(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const date = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString(lang, { day: 'numeric', month: 'short' });
  const meter = (level: number | null, expected: number) => {
    const fill = h('span', { class: 'fill' });
    const tick = h('span', { class: 'tick' });
    fill.style.width = `${level ?? 0}%`;
    tick.style.left = `${Math.min(100, expected)}%`;
    return h('span', { class: 'meter', 'aria-hidden': 'true' }, fill, tick);
  };
  return h('section', { class: 'week card' },
    h('h2', {}, t('home.week'), ' ', h('span', { class: 'total' }, t('home.week.total', { minutes: week.minutes.reduce((a, b) => a + b, 0) }))),
    h('div', { class: 'days', role: 'img', 'aria-label': t('home.week.minutes', { minutes: week.minutes.join(', ') }) }, ...days),
    h('div', { class: 'row level' }, h('span', {}, t('home.week.level', { level: week.level })), xp),
    withPieces && week.pieces.length === 0 && h('p', { class: 'note' }, t('home.week.noPieces')),
    withPieces && week.pieces.length > 0 && h('p', { class: 'note' }, t('home.week.scale')),
    ...(withPieces ? week.pieces : []).map((p) => h('div', { class: 'piece' },
      h('span', { class: 'words' }, p.title),
      meter(p.level, p.expected),
      h('span', { class: 'what' }, p.level === null
        ? t('home.week.piece.new', { deadline: date(p.deadline), expected: p.expected })
        : t('home.week.piece', { deadline: date(p.deadline), level: p.level, expected: p.expected })))),
    h('p', { class: 'note' }, t('home.week.written', { when })));
}

/** The long side a sheet photo is shrunk to: plenty for Audiveris, a few megabytes at most. */
const PHOTO_SIDE = 3000;

/**
 * A photo from the camera or the gallery, turned as the phone took it, shrunk and drawn again as a JPEG: what is sent is
 * only the picture, with none of the file's own data (place, camera); null when the phone cannot open it.
 */
async function shrinkPhoto(file: File): Promise<string | null> {
  try {
    const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, PHOTO_SIDE / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    return canvas.toDataURL('image/jpeg', 0.88);
  } catch {
    return null;
  }
}

async function sendPhoto(draft: PhotoDraft): Promise<void> {
  draft.sending = true;
  render();
  const got = await client.sendPhoto(draft.title.trim(), draft.url.slice(draft.url.indexOf(',') + 1));
  draft.sending = false;
  if (!got.ok) photoLine = { text: got.why === 'unavailable' ? t('home.photo.noReader') : t('home.refused', { why: got.why }), done: false };
  else if (!got.value.ok) photoLine = { text: t(`home.photo.refused.${got.value.why}` as StringKey), done: false };
  else {
    state.photo = null;
    photoLine = { text: t('home.photo.sent', { waiting: got.value.waiting }), done: true };
  }
  render();
  document.getElementById('photo')?.scrollIntoView({ block: 'nearest' });
}

/**
 * A sheet photo for a piece (ft_Y_18 step 2): taken or chosen, shown as it will be sent with the piece's name, then sent;
 * the laptop reads it under Sheets into pieces. AX-3 provisional: no turning or marking on the phone (the laptop's
 * reading turns and cleans it), and the phone says only how many photos wait, not each one's reading.
 */
function photoSection(): HTMLElement {
  const draft = state.photo;
  const input = h('input', { type: 'file', accept: 'image/jpeg,image/png', class: 'hidden', 'aria-hidden': 'true', tabindex: '-1' });
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (!file) return;
    photoLine = { text: t('home.photo.opening'), done: false };
    render();
    void shrinkPhoto(file).then((url) => {
      if (url) {
        state.photo = { url, title: '', sending: false };
        photoLine = null;
      } else photoLine = { text: t('home.photo.unread'), done: false };
      render();
    });
  });
  const line = photoLine && h('p', { class: photoLine.done ? 'note done' : 'note', role: 'status' }, `${photoLine.done ? '✓ ' : ''}${photoLine.text}`);
  if (!draft) {
    return h('section', { id: 'photo' },
      h('h2', {}, t('home.photo')),
      h('p', { class: 'note' }, t('home.photo.note')),
      input,
      h('div', { class: 'bar' }, h('button', { onclick: () => input.click() }, `📷 ${t('home.photo.take')}`)),
      line);
  }
  const title = h('input', { type: 'text', maxlength: '80', value: draft.title });
  title.addEventListener('input', () => {
    draft.title = title.value;
  });
  return h('section', { id: 'photo' },
    h('h2', {}, t('home.photo')),
    h('img', { class: 'sheet', src: draft.url, alt: t('home.photo.preview') }),
    h('label', {}, t('home.photo.title'), title),
    h('div', { class: 'bar' },
      h('button', { onclick: () => { state.photo = null; render(); }, ...(draft.sending ? { disabled: true } : {}) }, t('home.cancel')),
      h('button', { class: 'primary wide', onclick: () => void sendPhoto(draft), ...(draft.sending ? { disabled: true } : {}) }, t(draft.sending ? 'home.photo.sending' : 'home.photo.send'))),
    line);
}

// ---- the page ----

/** The two parts of the page: errands (the parent's) and lessons (the teacher's, ft_Y_18 step 9). */
function views(): HTMLElement {
  const pick = (view: View) => {
    state.view = view;
    state.draft = null;
    state.pending = null;
    state.lessons = { draft: null, picking: null };
    store(VIEW_STORE, view);
    render();
  };
  return h('div', { class: 'views', role: 'tablist' }, ...(['lessons', 'errands'] as const).map((view) => h('button', {
    role: 'tab', 'aria-selected': String(state.view === view), 'aria-pressed': String(state.view === view), onclick: () => pick(view),
  }, t(view === 'lessons' ? 'home.view.lessons' : 'home.view.errands'))));
}

function render(): void {
  const page = document.getElementById('page')!;
  const parts: Child[] = [h('h1', {}, t('home.page')), trouble()];
  if (state.read?.ok) {
    const book = state.read.book;
    // whose phone this is (SEC-09): the power user it was paired for; none for one paired before phones had owners
    const me = state.read.me?.name;
    if (me) parts.push(h('p', { class: 'note me' }, t('home.me', { name: me })));
    parts.push(views(), tabs(book));
    const player = state.player;
    if (state.view === 'lessons') {
      if (!player) parts.push(h('p', { class: 'note' }, t('home.noPlayers')));
      else {
        const notice = state.notice ? h('p', { class: 'note', role: 'status' }, state.notice) : null;
        const page = { h, render, apply, state: state.lessons, notice };
        parts.push(nowCard(page, book, player), lessonsSection(page, book, player), weekBlock(book, player, false));
      }
      // a sheet photo is for the whole family, not one player
      parts.push(photoSection());
    } else {
      if (!player) parts.push(h('p', { class: 'note' }, t('home.noPlayers')));
      else {
        parts.push(recordMissing(), recordWarning(book, player));
        const list = openListOf(book, player);
        // the list being changed was closed meanwhile (taken back elsewhere, or its last errand confirmed and its prize given)
        if (state.draft?.editing && state.draft.editing !== list?.id) state.draft = null;
        if (list && state.draft?.editing === list.id) parts.push(state.draft.previewing ? draftPreview(book, state.draft) : draftForm(book, state.draft));
        else if (list) parts.push(openList(book, list));
        else if (state.draft && !state.draft.editing) parts.push(state.draft.previewing ? draftPreview(book, state.draft) : draftForm(book, state.draft));
        else parts.push(h('div', { class: 'bar' }, h('button', { class: 'primary', onclick: () => { state.draft = newDraft(); render(); } }, `+ ${t('home.new')}`)));
        parts.push(cashIns(book, player));
      }
      // the rarely changed coin value last
      parts.push(coinValue(book), shareSection());
    }
  }
  if (state.notice && state.view === 'errands') parts.push(h('p', { class: 'note', role: 'status' }, state.notice));
  parts.push(h('p', { class: 'note' }, t('home.plainHttp')));
  page.replaceChildren(...parts.filter((p): p is Node | string => p !== null && p !== false));
}

void takeKey().then((key) => {
  client = createHomeClient({ kind: 'parent', key });
  ownKey = key;
  state.view = stored(VIEW_STORE) === 'lessons' ? 'lessons' : 'errands';
  return refresh();
});
// the other parent's code scanned while this page is already open: the browser only changes the address's # part
window.addEventListener('hashchange', () => {
  const record = recordFromHash(location.hash);
  if (!record) return;
  store(RECORD_STORE, record);
  history.replaceState(null, '', location.pathname + location.search);
  void refresh();
});
// the student's ticks show up while the page is open; not while the parent is in the middle of something
setInterval(() => {
  if (!state.draft && !state.pending && !state.photo && !sharing && !state.lessons.draft && !state.lessons.picking && !document.hidden) void refresh();
}, 5000);
