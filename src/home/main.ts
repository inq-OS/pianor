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
  ERRAND_PICTURES, MAX_ERRANDS, MAX_STEPS, SNIPPET_PICTURE, READY_LINES, TOKENS, VISITORS, addErrands, cashInCents, cashInMismatch, changeList, coinBalance, confirmErrand, declineCashIn,
  COIN_PRESETS, MAX_SAVED, forgetErrand, markPaid, removeErrand, remindErrand, saveErrand, openListOf, sendBack, sendList, setCoinCents, setTickRule, takeBack,
  setDeskSigner, setBySchema, setRingOverPlay, sendShared, BOARD_COLOUR,
  type Carrier, type Errand, type Schedule, type ErrandBook, type SetBy, type ErrandDraft, type ErrandList, type ErrandState, type ErrandStep, type Offer, type Prize, type ReadyLine, type SavedErrand, type Step, type TickRule,
} from '../core/errands/errands';
import { DELIVERERS, GRACE_PRESETS, TIME_PRESETS, clockOf, offersFor, removeOffer, setOffer, treatOf } from '../core/errands/offers';
import { removeSchedule, setSchedule, todayOf } from '../core/errands/schedules';
import { postTask, removeTask, type BoardTask } from '../core/errands/whiteboard';
import { pieceErrand, pieceErrandStart, type PieceErrandPick } from '../core/errands/pieceErrand';
import { BLOCK_RULES, blockList, gameBlock } from '../core/errands/block';
import type { PieceChoice } from '../core/errands/lessons';
import { printedSpan } from '../core/errands/printedBars';
import { SNIPPET_RULES } from '../core/errands/snippet';
import { ledgerTroubles, restartLedger, withLedger, type LedgerCheck } from '../core/errands/ledger';
import { setLanguage } from '../core/text/language';
import { t, type StringKey } from '../core/text/strings';
import { createHomeClient, type BookRead, type HomeClient } from '../io/home/homeClient';
import { DESK_ME_STORE, HOME_READY, isLoopback } from '../io/home/handover';
import { checkLedger, ledgerKey, signLedger } from '../io/home/ledgerSeal';
import { macKey } from '../io/home/sign';
import { bytesToHex } from '@noble/hashes/utils.js';
import { encode as qrEncode } from 'uqr';
import { barRange, carrierName, euros, mayRefresh, newListId, placeholderPicture } from './view';
import { barName, firstOf, lessonsSection, liveCard, nowCard, type LessonState } from './lessons';
import { liveShown } from '../core/errands/liveNotes';
import { nowShown } from '../core/errands/nowPlaying';
import { RECORD_STORE, deskStand, recordFromHash, recordKeyOf, recordStand, shareAddress, touchesCoins, type RecordStand } from './record';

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

/**
 * The power user's desk (ft_Y_17.AC27): this page opened by the errand manager in the game's own window on the laptop, on
 * the game's port, calling the game's server as the game does (no key: the laptop holds none, SEC-11). Every control of the
 * phone works here; coins only once a phone handed the desk the coin check (`deskStand`).
 */
const desk = params.get('desk') === '1' && isLoopback(location.hostname);
/** The power user at the desk, as the errand manager left them; none if it left nobody. */
function deskMe(): SetBy | undefined {
  try {
    const parsed = setBySchema.safeParse(JSON.parse(sessionStorage.getItem(DESK_ME_STORE) ?? 'null'));
    return parsed.success ? parsed.data : undefined;
  } catch {
    return undefined;
  }
}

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
  const signer = next.kind === 'missing' ? '' : next.signer;
  if (next.kind === 'kept' && next.keep) store(RECORD_STORE, next.signer);
  stand = next;
  // the first phone's record seen so far was kept under its own key's fingerprint: it stays so
  const own = ownKey && signer === bytesToHex(ledgerKey(ownKey));
  const print = !signer ? '' : bytesToHex(macKey(own ? ownKey : signer)).slice(0, 16);
  if (print === fingerprint) return;
  fingerprint = print;
  recordKey = signer ? recordKeyOf(signer) : null;
  const [was, number] = (stored(SEEN_STORE) ?? '').split(':');
  seen = signer && was === fingerprint ? Number(number) || 0 : 0;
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

/** A step of an errand being written; `keep`: the step of the errand being changed that this one is (it keeps its state). */
interface DraftStep { words: string; tick: TickRule; keep?: string; state?: ErrandState }
/**
 * `keep`: the errand of the list being changed that this one is (it keeps its state, shown as `state`); `picture` null:
 * none attached; `tick` its own rule of who ticks, unused while it has steps.
 */
interface DraftErrand { picture: string | null; words: string; line: string; tick: TickRule; steps: DraftStep[]; keep?: string; state?: ErrandState; /** what the parent opened on this errand (lean start: nothing) */ open?: 'pictures' | 'more' | 'saved' | undefined; /** a piece to practise (ft_Y_17.AC36), new on this draft */ piece?: PieceDraft }
/** A piece to practise being written: the piece picked (null: still choosing, `filter` the words typed), its bars and goal. */
interface PieceDraft { /** Remove was pressed on a piece picked, and waits for the parent's yes */ removing?: boolean; choice: PieceChoice | null; filter: string; pick: PieceErrandPick; /** the first bar tapped, waiting for the last */ marking?: number }
/** `editing`: the id of the sent list this draft changes; `adding`: of the open list it adds errands to; neither for a new list. */
interface Draft { errands: DraftErrand[]; carrier: Carrier; prize: Prize; /** reward options opened (default: only when a prize is set) */ reward?: boolean; /** this list takes over the student's screen until done; `takeoverAsking`: first press made (red) */ takeover?: boolean; takeoverAsking?: boolean; /** the same task for these other players too (all must complete) */ also?: string[]; sharing?: boolean; previewing: boolean; missing: boolean; editing?: string; adding?: string; /** an open task for the whiteboard (ft_Y_17.AC40), to no player in particular */ board?: true }
/**
 * A change waiting for the parent's yes, shown with its result; `ready` is the line picked for a send-back or a reminder
 * (null: the written one); `step` the step it is about; `rule` the rule of who ticks picked.
 */
interface Pending {
  kind: 'confirm' | 'send-back' | 'remind' | 'take-back' | 'paid' | 'decline' | 'coin-value' | 'forget' | 'restart-record' | 'rule' | 'unoffer' | 'desk' | 'ring-play' | 'unrepeat' | 'remove';
  list?: string; errand?: string; step?: string; cashIn?: string; cents?: number; saved?: string; ready?: ReadyLine | null; rule?: TickRule;
}

/** A sheet photo shrunk on the phone and shown before it is sent (d286): a JPEG data URL, and the piece's name typed. */
interface PhotoDraft { url: string; title: string; sending: boolean }
/** The photo section's own line: opening a photo, or what became of the last one sent (shown under its button). */
/** The errands folder's own subtab (ft_Y_17.AC41): the list, the ring, the settings. */
type ErrandsSub = 'list' | 'ring' | 'settings';
let errandsSub: ErrandsSub = 'list';
/** A sent errand being changed on its own (ft_Y_17.AC42): the list, the errand, its draft; previewing before it is kept (d286). */
let editing: { list: string; errand: string; e: DraftErrand; previewing: boolean } | null = null;
/** The errands whose steps are shown under them (pressed on the name); a step waiting for the parent shows them anyway. */
const openSteps = new Set<string>();
/**
 * The task field (ft_Y_17.AC43): one empty line; pressed, its option tabs come with the defaults; a tab pressed opens its
 * panel joined under it. `tab` the panel open; the new list's carrier, prize, lock and players when no list is open.
 */
interface Quick { e: DraftErrand; tab: 'pictures' | 'rule' | 'steps' | 'saved' | 'more' | null; carrier: Carrier; prize: Prize; reward?: boolean; takeover?: boolean; takeoverAsking?: boolean; also?: string[]; sharing?: boolean; missing: boolean }
let quick: Quick | null = null;
let photoLine: { text: string; done: boolean } | null = null;

/**
 * Which folder of the page shows (ft_Y_17.AC41): the teacher's lessons (ft_Y_18 step 9), the errands, the deliverers, the
 * repeating lists, the player's numbers, the block; kept on the phone. Each has its own colour, the page in its shade.
 */
const VIEWS = ['lessons', 'errands', 'delivery', 'routines', 'stats', 'block'] as const;
type View = (typeof VIEWS)[number];
const isView = (v: string | null): v is View => (VIEWS as readonly (string | null)[]).includes(v);
const VIEW_STORE = 'pianor-home-view';

/** A deliverer's offer being written (ft_Y_17.AC25): its errands, its time limit (null: none), its grace and auto-reject. */
interface OfferDraft {
  deliverer: Offer['deliverer'];
  errands: DraftErrand[];
  minutes: number | null;
  grace: { count: number; minutes: number } | null;
  autoReject: boolean;
  options?: boolean;
  previewing: boolean;
  missing: boolean;
}

/** A repeating list being written (ft_Y_17.AC30): its errands, carrier and prize, the minute of the day and the weekdays (0 Monday). */
interface RepeatDraft {
  id?: string;
  errands: DraftErrand[];
  carrier: Carrier;
  prize: Prize;
  takeover?: boolean;
  takeoverAsking?: boolean;
  at: number;
  days: number[];
  previewing: boolean;
  missing: boolean;
}

/** The game being blocked (ft_Y_17.AC38): the text over the screen, the button's words, pre-confirmed, the minutes (null: until unblocked). */
interface BlockDraft { text: string; button: string; confirmed: boolean; minutes: number | null; previewing: boolean }
/** AX-3 provisional: the times a block may end by itself, in minutes, up to twelve hours for the night. */
const BLOCK_TIMES = [15, 30, 60, 120, 240, 480, 720] as const;
let blockDraft: BlockDraft | null = null;

/** Another player's or the board's tab pressed while something is being written: it goes there only on a second press (ft_Y_17.AC39). */
let leavingTo: { name: string; go: () => void } | null = null;

const state: { read: BookRead | null; player: string | null; /** the whiteboard's tab is open (ft_Y_17.AC40): the default */ board: boolean; draft: Draft | null; offer: OfferDraft | null; repeat: RepeatDraft | null; pending: Pending | null; notice: string; photo: PhotoDraft | null; view: View; lessons: LessonState } = {
  read: null, player: null, board: true, draft: null, offer: null, repeat: null, pending: null, notice: '', photo: null, view: 'errands', lessons: { draft: null, picking: null },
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
  state.notice = result.ok ? t('home.saved') : noRecord ? t(desk ? 'home.record.desk.needed' : 'home.record.needed') : t('home.refused', { why: result.why });
  await refresh();
  return result.ok;
}

/** Who is at this page: the phone's owner as the laptop says, or the power user at the desk (ft_Y_17.AC28). */
function whoAmI(): SetBy | undefined {
  if (desk) return deskMe();
  const me = state.read?.ok ? state.read.me : undefined;
  return me?.owner ? { owner: me.owner, name: me.name } : undefined;
}

/** Stamps an item as set by whoever is at this page, when known (ft_Y_17.AC28). */
function stamped<T extends object>(item: T): T & { by?: SetBy } {
  const by = whoAmI();
  return by ? { ...item, by } : item;
}

/** An item another power user set (ft_Y_17.AC28): its tag with their name, and its own look; none for one of mine or of nobody's. */
function theirs(by: SetBy | undefined): HTMLElement | null {
  const me = whoAmI();
  if (!by || !me || by.owner === me.owner) return null;
  return h('span', { class: 'by', title: t('home.by', { name: by.name }) }, `👤 ${by.name}`);
}

/** Reads the book and draws the page anew; with `idle`, only when it still holds once the book has come. */
async function refresh(idle?: () => boolean): Promise<void> {
  const read = await client.readBook();
  if (idle && !idle()) return;
  state.read = read;
  if (state.read.ok) {
    takeStand(desk ? deskStand(state.read.book.desk, state.read.book.ledger) : recordStand(ownKey, stored(RECORD_STORE), state.read.book.ledger));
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
  // errands go to everyone by default: the whiteboard's tab comes first (ft_Y_17.AC40); lessons are always one player's
  const board = state.view === 'errands';
  // what was being written is sent or put away while the question stood: nothing is left to ask about
  if (!writing()) leavingTo = null;
  if (book.players.length < (board ? 1 : 2)) return null;
  const leave = () => { state.draft = null; state.offer = null; state.repeat = null; state.pending = null; state.lessons = { draft: null, picking: null }; blockDraft = null; quick = null; editing = null; leavingTo = null; };
  // the row stays under the thumb while the page scrolls, so a stray press must not throw away what is being written
  const go = (name: string, to: () => void) => {
    const move = () => { to(); leave(); render(); };
    if (!writing()) return move();
    leavingTo = { name, go: move };
    render();
  };
  const row = h('div', { class: 'tabs players', role: 'tablist' },
    board && h('button', { class: 'boardTab', 'aria-pressed': String(state.board), onclick: () => go(t('home.board'), () => { state.board = true; }) }, `🗒 ${t('home.board')}`),
    ...book.players.map((p) => h('button', {
      'aria-pressed': String(p.id === state.player && !(board && state.board)), onclick: () => go(p.name, () => { state.player = p.id; state.board = false; }),
    }, p.name)),
    leavingTo && h('div', { class: 'ask inline', role: 'alert' }, h('p', {}, t('home.leave.ask', { name: leavingTo.name })),
      h('button', { onclick: () => { leavingTo = null; render(); } }, t('home.cancel')), h('button', { class: 'danger', onclick: leavingTo.go }, t('home.leave.yes'))));
  return row;
}

/** Whether something the parent is writing would be lost by going to another player. */
function writing(): boolean {
  const empty = blankErrand();
  // the quick task line opens at a touch of its field: it counts once something is in it
  const started = quick !== null && (quick.e.words.trim() !== '' || quick.e.picture !== empty.picture || quick.e.steps.length > 0 || quick.e.piece !== undefined);
  return [state.draft, started, editing, state.offer, state.repeat, state.lessons.draft, blockDraft?.text].some(Boolean);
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

/** A box as the student's sheet shows it: `?` a tick waiting for the parent, ✓ done, ↩ sent back. */
function box(errandState: string, preview = false): HTMLElement {
  const mark: Record<string, string> = { open: '', ticked: '?', confirmed: '✓', 'sent-back': '↩' };
  return h('span', { class: `box ${errandState}${preview ? ' pending' : ''}`, 'aria-label': t(`home.state.${errandState}` as StringKey) }, mark[errandState] ?? '');
}

/** The rules of who ticks as their symbols: ✓ the tick counts at once, ? the parent confirms it, 🔒 the student cannot tick yet. */
const RULE_MARK: Record<TickRule, string> = { free: '✓', ask: '?', locked: '🔒' };
const RULE_ORDER: readonly TickRule[] = ['free', 'ask', 'locked'];

/** The three rules of who ticks as one small switch of symbols, the one in force ringed (d145: plain, compact). */
function ruleSwitch(rule: TickRule, pick: (rule: TickRule) => void, preview = false): HTMLElement {
  return h('span', { class: `rules${preview ? ' pending' : ''}`, role: 'radiogroup', 'aria-label': t('home.rule') }, ...RULE_ORDER.map((r) => h('button', {
    role: 'radio', 'aria-checked': String(r === rule), 'aria-pressed': String(r === rule), 'aria-label': t(`home.rule.${r}` as StringKey), title: t(`home.rule.${r}` as StringKey),
    onclick: () => pick(r),
  }, RULE_MARK[r])));
}

/** The legend of the switch, once above the errands. */
function ruleLegend(): HTMLElement {
  return h('p', { class: 'note legend' }, RULE_ORDER.map((r) => `${RULE_MARK[r]} ${t(`home.rule.${r}` as StringKey)}`).join(' · '));
}

const ruleOf = (item: { tick?: 'free' | 'locked' }): TickRule => item.tick ?? 'ask';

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

/** The list's own changes: more errands, take it back, or change it (a draft filled with it). */
function listActions(list: ErrandList): HTMLElement | false {
  if (list.state !== 'sent' && list.state !== 'delivered') return false;
  if (state.pending?.kind === 'take-back' && state.pending.list === list.id) {
    return h('div', { class: 'ask' }, h('p', {}, t('home.list.takeBack.ask', { carrier: carrierName(list.carrier) })),
      list.board !== undefined && h('p', { class: 'note' }, `🗒 ${t('home.board.backOnBoard')}`), h('div', { class: 'bar' },
      h('button', { class: 'danger', onclick: () => void apply((b) => takeBack(b, list.id)) }, t('home.yes')),
      h('button', { onclick: () => { state.pending = null; render(); } }, t('home.cancel'))));
  }
  // apart from the rows above, so Take back is not pressed for a row's button (ergonomics review)
  return h('div', { class: 'listActions' },
    h('div', { class: 'bar' },
      h('button', { onclick: () => { state.draft = draftOf(list); state.pending = null; render(); } }, t('home.list.change')),
      h('button', { class: 'danger', onclick: () => { state.pending = { kind: 'take-back', list: list.id }; render(); } }, t('home.list.takeBack'))));
}

function blankErrand(): DraftErrand {
  return { picture: null, words: '', line: '', tick: 'ask', steps: [] };
}

function draftOf(list: ErrandList): Draft {
  return {
    errands: list.errands.map((e) => ({
      picture: e.picture ?? null, words: e.words, line: e.line ?? '', keep: e.id, state: e.state, tick: ruleOf(e),
      steps: (e.steps ?? []).map((s) => ({ words: s.words, tick: ruleOf(s), keep: s.id, state: s.state })),
    })),
    carrier: list.carrier, prize: list.prize, ...(list.takeover ? { takeover: true } : {}), previewing: false, missing: false, editing: list.id,
  };
}


/** The ask under an errand or a step: confirm, send back, remind (with its line), or a new rule of who ticks. */
function pendingAsk(list: ErrandList, e: Errand, pending: Pending, step?: ErrandStep): HTMLElement {
  const yes = () => void apply((b) => {
    if (pending.kind === 'rule') return setTickRule(b, list.id, e.id, step?.id, pending.rule ?? 'ask');
    if (pending.kind === 'confirm') return confirmErrand(b, list.id, e.id, step?.id);
    if (pending.kind === 'remove') return removeErrand(b, list.id, e.id, step?.id);
    const ready = pending.ready ?? undefined;
    return pending.kind === 'send-back' ? sendBack(b, list.id, e.id, ready, step?.id, Date.now()) : remindErrand(b, list.id, e.id, ready);
  });
  const ask = pending.kind === 'send-back' || pending.kind === 'remind'
    ? lineAsk(list, e, pending as Pending & { kind: 'send-back' | 'remind' })
    : pending.kind === 'remove' ? [h('p', {}, removeAsk(list, e, step))]
    : [h('p', {}, pending.kind === 'rule' ? t(`home.rule.ask.${pending.rule ?? 'ask'}` as StringKey) : t(step ? 'home.confirm.askStep' : 'home.confirm.ask'))];
  const cancel = h('button', { onclick: () => { state.pending = null; render(); } }, t('home.cancel'));
  // a removal puts Cancel first, the safe press (ft_Y_17.AC39)
  // ✕ asks on its own row: the words struck, No and Remove beside them; only the list's last errand says what follows (ft_Y_17.AC39)
  const last = pending.kind === 'remove' && !step && list.errands.length === 1;
  const box = pending.kind === 'remove'
    ? h('div', { class: 'ask inline' }, last && ask[0]!, cancel, h('button', { class: 'danger', onclick: yes }, t('home.remove.yes')))
    : h('div', { class: 'ask' }, ...ask, h('div', { class: 'bar' }, h('button', { class: 'primary', onclick: yes }, t('home.yes')), cancel));
  // asked under the row pressed, it is brought into view so the parent sees the question at once
  requestAnimationFrame(() => box.scrollIntoView({ block: 'nearest' }));
  return box;
}

/** The question before ✕ removes an errand or a step (ft_Y_17.AC39): the list's last errand takes the list back. */
function removeAsk(list: ErrandList, e: Errand, step?: ErrandStep): string {
  if (step) return t('home.remove.askStep', { words: step.words });
  return t(list.errands.length === 1 ? 'home.remove.askLast' : 'home.remove.ask', { words: e.words });
}

/**
 * ✕ at the end of an errand's or a step's row on the open list (ft_Y_17.AC39), asked before it acts (d286). None for an
 * errand's only step, which goes with its errand.
 */
function removeButton(list: ErrandList, e: Errand, step?: ErrandStep): HTMLElement | false {
  if ((list.state !== 'sent' && list.state !== 'delivered') || (step && (e.steps?.length ?? 0) < 2)) return false;
  const words = step?.words ?? e.words;
  return h('button', {
    class: 'remove', 'aria-label': t('home.remove', { words }), title: t('home.remove', { words }),
    onclick: () => { state.pending = { kind: 'remove', list: list.id, errand: e.id, ...(step ? { step: step.id } : {}) }; render(); },
  }, '✕');
}

/** Confirm and send back for a tick waiting for the parent (an errand with no steps, or a step). */
function checkButtons(list: ErrandList, e: Errand, step?: ErrandStep): HTMLElement {
  const at = { list: list.id, errand: e.id, ...(step ? { step: step.id } : {}) };
  return h('span', { class: 'row' },
    h('button', { class: 'primary', onclick: () => { state.pending = { kind: 'confirm', ...at }; render(); } }, t('home.confirm')),
    h('button', { class: 'danger', onclick: () => { state.pending = { kind: 'send-back', ...at, ready: null }; render(); } }, t('home.sendBack')));
}

/** A step of an errand on the open list, under its errand: its box, words, state, rule and checks. */
function openStep(list: ErrandList, e: Errand, s: ErrandStep): HTMLElement {
  const pending = state.pending?.list === list.id && state.pending.errand === e.id && state.pending.step === s.id ? state.pending : null;
  const shown = pending && pending.kind !== 'rule' ? ({ confirm: 'confirmed', 'send-back': 'sent-back' } as Record<string, ErrandState>)[pending.kind] ?? s.state : s.state;
  return h('div', { class: pending?.kind === 'remove' ? 'errand step asking' : 'errand step' },
    box(shown, pending !== null && pending.kind !== 'rule'),
    h('span', { class: pending?.kind === 'remove' ? 'words struck' : 'words' }, s.words),
    ruleTag(s),
    !pending && removeButton(list, e, s),
    !pending && s.state === 'ticked' && checkButtons(list, e, s),
    pending && pendingAsk(list, e, pending, s));
}

/**
 * The task field (ft_Y_17.AC43): an empty line with a grey "task"; pressed, its option tabs come (picture, who ticks, steps,
 * saved, and ⋯ for the rest), each with the default in force, and Send; a tab pressed opens its panel joined under it. The
 * task shows dashed as it will be sent (d286). With a list open it joins the list; with none it starts one; on the
 * whiteboard it is an open task.
 */
function taskField(book: ErrandBook, list: ErrandList | undefined, board: boolean): HTMLElement {
  const input = h('input', { id: 'task', type: 'text', maxlength: 60, value: quick?.e.words ?? '', placeholder: t('home.task'), 'aria-label': t('home.task'), autocomplete: 'off' });
  input.addEventListener('focus', () => {
    if (quick) return;
    quick = { e: blankErrand(), tab: null, carrier: { kind: 'kiur' }, prize: { kind: 'none' }, missing: false };
    render();
    document.getElementById('task')?.focus();
  });
  input.addEventListener('input', () => {
    if (!quick) return;
    quick.e.words = input.value;
    const shown = document.getElementById('task-preview-words');
    if (shown) shown.textContent = input.value.trim();
  });
  input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') send(); });
  const q = quick;
  const send = () => {
    if (!q) return;
    const e = q.e;
    q.missing = e.words.trim() === '' || e.steps.some((x) => x.words.trim() === '');
    if (q.missing) { render(); return; }
    const player = state.player;
    void apply((b) => {
      if (board) {
        const me = whoAmI();
        return postTask(b, { id: newListId(), errands: [laterErrandOut(e)], carrier: q.carrier, prize: q.prize, ...(me ? { by: me } : {}) });
      }
      if (list) return addErrands(b, list.id, [withoutKeep(errandOut(e))], Date.now());
      if (!player) return { ok: false, why: 'no-player' };
      const one = (to: string) => ({ id: newListId(), player: to, carrier: q.carrier, prize: q.prize, ...(q.takeover ? { takeover: true } : {}), errands: [withoutKeep(errandOut(e))] });
      if (q.also && q.also.length > 0) return sendShared(b, newListId(), [player, ...q.also].map(one));
      return sendList(b, one(player));
    }).then((ok) => { if (ok) quick = null; render(); });
  };
  const row = h('div', { class: 'taskline' }, input, q && h('button', { class: 'primary', onclick: send }, t('home.task.send')));
  if (!q) return h('section', { class: 'task' }, row);
  const e = q.e;
  const tab = (id: NonNullable<Quick['tab']>, mark: Child, word: StringKey, label: StringKey) => h('button', {
    class: 'opt', 'aria-pressed': String(q.tab === id), 'aria-label': t(label), title: t(label),
    onclick: () => { q.tab = q.tab === id ? null : id; render(); },
  }, h('span', { class: 'mark' }, mark), h('span', { class: 'word', 'aria-hidden': 'true' }, t(word)));
  const tabs = h('div', { class: 'opts' },
    tab('pictures', e.picture ? pic(e.picture) : '🖼', 'home.task.tab.picture', 'home.new.picture'),
    e.steps.length === 0 && tab('rule', RULE_MARK[e.tick], 'home.task.tab.rule', 'home.rule'),
    tab('steps', e.steps.length > 0 ? `👣 ${e.steps.length}` : '👣', 'home.task.tab.steps', 'home.new.steps'),
    book.saved.length > 0 && tab('saved', '☆', 'home.task.tab.saved', 'home.saved.title'),
    // a list's own options (carrier, prize, lock, more players) come only with a new list or an open task
    !list && tab('more', '⋯', 'home.task.tab.more', 'home.task.more'),
    h('button', { class: 'opt cancel', 'aria-label': t('home.cancel'), title: t('home.cancel'), onclick: () => { quick = null; render(); } }, '✕'));
  const panel = q.tab === 'pictures' ? h('div', { class: 'grid pictures' }, ...ERRAND_PICTURES.map((id) => pictureChoice(id, e.picture === id, () => { e.picture = e.picture === id ? null : id; render(); })))
    : q.tab === 'rule' ? h('div', {}, ruleLegend(), ruleSwitch(e.tick, (rule) => { e.tick = rule; render(); }))
    : q.tab === 'steps' ? h('div', {}, ...draftSteps(e))
    : q.tab === 'saved' ? h('div', {}, ...savedErrands(book, e))
    : q.tab === 'more' ? h('div', {},
      ...carrierAndPrize(book, { get carrier() { return q.carrier; }, set carrier(c) { q.carrier = c; }, get prize() { return q.prize; }, set prize(p) { q.prize = p; }, reward: true }),
      !board && h('div', { class: 'bar left' }, lockButton(q), shareButton(book, q)),
      !board && sharePanel(book, q),
      // a piece to practise is written in full (ft_Y_17.AC36)
      !board && (book.pieces ?? []).some((p) => p.bars !== undefined) && h('div', { class: 'bar' }, h('button', { onclick: () => { quick = null; state.draft = { ...newDraft(), errands: [{ ...blankErrand(), piece: { choice: null, filter: '', pick: { from: 1, to: 1, goalBpm: 80, laps: 3 } } }] }; render(); } }, `+ ♪ ${t('home.piece.add')}`)))
    : null;
  const preview = previewErrand(e, false);
  preview.classList.add('dashed');
  // the words follow the typing without a new drawing of the page
  preview.querySelector('.words')?.setAttribute('id', 'task-preview-words');
  return h('section', { class: 'task' }, row, tabs,
    panel && h('div', { class: `optpanel${q.tab === 'pictures' ? ' first' : ''}` }, panel),
    q.missing && h('p', { class: 'trouble' }, t('home.new.missing')),
    preview,
    h('p', { class: 'note' }, t(board ? 'home.task.toBoard' : list ? 'home.task.toList' : 'home.task.newList')));
}

/** Who ticks, as a small tag on a row only when it is not the usual ? (ft_Y_17.AC42); changed in the errand's ✎. */
function ruleTag(item: { tick?: 'free' | 'locked' }): HTMLElement | false {
  const rule = ruleOf(item);
  return rule !== 'ask' && h('span', { class: 'ruletag', title: t(`home.rule.${rule}` as StringKey), 'aria-label': t(`home.rule.${rule}` as StringKey) }, RULE_MARK[rule]);
}

/** ✎ on a sent errand's row (ft_Y_17.AC42): opens it for a change of its words, picture, who ticks, steps and line. */
function editButton(list: ErrandList, e: Errand): HTMLElement | false {
  if ((list.state !== 'sent' && list.state !== 'delivered') || e.snippet || e.state === 'confirmed') return false;
  return h('button', {
    class: 'edit', 'aria-label': t('home.edit', { words: e.words }), title: t('home.edit', { words: e.words }),
    onclick: () => { const d = draftOf(list).errands.find((x) => x.keep === e.id); if (d) { d.open = d.steps.length > 0 || d.tick !== 'ask' ? 'more' : undefined; editing = { list: list.id, errand: e.id, e: d, previewing: false }; state.pending = null; render(); } },
  }, '✎');
}

/** A sent errand being changed (ft_Y_17.AC42): the same editor as a new one, then shown as it will be (d286), then kept. */
function editPanel(book: ErrandBook, list: ErrandList, ed: NonNullable<typeof editing>): HTMLElement {
  const cancel = h('button', { onclick: () => { editing = null; render(); } }, t('home.cancel'));
  if (ed.previewing) {
    const save = () => {
      const errands = draftOf(list).errands.map((x) => (x.keep === ed.errand ? ed.e : x)).map(errandOut);
      void apply((b) => changeList(b, list.id, { carrier: list.carrier, prize: list.prize, ...(list.takeover ? { takeover: true } : {}), errands }, Date.now())).then((ok) => { if (ok) editing = null; render(); });
    };
    return h('div', { class: 'editing' }, previewErrand(ed.e, false), h('div', { class: 'bar' },
      h('button', { onclick: () => { ed.previewing = false; render(); } }, t('home.new.edit')), h('button', { class: 'primary', onclick: save }, t('home.edit.save'))));
  }
  const asDraft: Draft = { errands: [ed.e], carrier: list.carrier, prize: list.prize, previewing: false, missing: false };
  return h('div', { class: 'editing' }, draftErrand(book, asDraft, ed.e, 0), h('div', { class: 'bar' }, cancel,
    h('button', { class: 'primary', onclick: () => { if (ed.e.words.trim() !== '' && ed.e.steps.every((x) => x.words.trim() !== '')) { ed.previewing = true; render(); } } }, t('home.new.preview'))));
}

/**
 * The open list (ft_Y_17.AC42): one line for who brings it and the prize, then a row for each errand (box, picture, words,
 * ✎, ✕), the ticks waiting for the parent first with Confirm and Send back under them; an errand's steps under it when its
 * name is pressed or a step waits.
 */
function openList(book: ErrandBook, list: ErrandList): HTMLElement {
  const stateKey: Record<string, StringKey> = { sent: 'home.list.sent', delivered: 'home.list.delivered', complete: 'home.list.complete' };
  const waits = (e: Errand) => e.state === 'ticked' || (e.steps ?? []).some((x) => x.state === 'ticked');
  const order = [...list.errands].sort((a, b) => Number(waits(b)) - Number(waits(a)));
  return h('section', {},
    list.block !== undefined && h('h2', {}, `⛔ ${t('home.block')}`),
    list.board !== undefined && h('p', { class: 'note' }, `🗒 ${t('home.board.taken')}`),
    list.block !== undefined && h('p', { class: 'note' }, list.block.button ? `${list.errands.some((e) => e.state === 'ticked') ? '⏳ ' : ''}${t('home.block.button')}: ${list.block.button} · ${t('home.block.unblockHint')}` : t('home.block.onlyYou')),
    h('div', { class: 'row head' }, pic(list.carrier.kind === 'kiur' ? 'kiur' : list.carrier.id), h('span', {}, carrierName(list.carrier)), h('span', { class: 'note' }, '·'),
      pic(prizePicture(list.prize)), h('span', { class: 'grow' }, prizeText(book, list.prize)),
      h('span', { class: list.state === 'complete' ? 'done' : 'note' }, t(stateKey[list.state] ?? 'home.list.sent')),
      list.takeover === true && h('span', { title: t('home.takeover'), 'aria-label': t('home.takeover') }, '🔒')),
    clockLine(list),
    ...order.map((e) => errandRow(book, list, e)),
    listActions(list));
}

/** An errand's words on its row; with steps, a press that shows or hides them, and how many are done. */
function errandName(e: Errand, steps: readonly ErrandStep[], shown: boolean, struck: boolean): HTMLElement {
  if (steps.length === 0) return h('span', { class: struck ? 'words struck' : 'words' }, e.words);
  return h('button', { class: 'words name', 'aria-expanded': String(shown), onclick: () => { if (shown) openSteps.delete(e.id); else openSteps.add(e.id); render(); } },
    e.words, h('span', { class: 'count' }, ` ${steps.filter((x) => x.state === 'confirmed').length}/${steps.length} ${shown ? '▴' : '▾'}`));
}

/** Under an errand's row: the line owed, Confirm and Send back for a tick waiting, Remind for one still to do. */
function rowAfter(list: ErrandList, e: Errand): Child[] {
  const remind = () => { state.pending = { kind: 'remind', list: list.id, errand: e.id, ready: e.line ? null : READY_LINES[0] }; render(); };
  const toDo = list.state === 'delivered' && (e.state === 'open' || e.state === 'sent-back') && !list.block;
  return [
    e.lineOwed === true && h('span', { class: 'note' }, t('home.lineOwed')),
    !e.steps && e.state === 'ticked' && checkButtons(list, e),
    toDo && h('span', { class: 'row after' }, h('button', { onclick: remind }, t('home.remind'))),
  ];
}

/** One errand of the open list as its row (ft_Y_17.AC42), or its editor while it is being changed. */
function errandRow(book: ErrandBook, list: ErrandList, e: Errand): HTMLElement {
  const waits = (x: Errand) => x.state === 'ticked' || (x.steps ?? []).some((st) => st.state === 'ticked');
  if (editing && editing.list === list.id && editing.errand === e.id) return editPanel(book, list, editing);
  const pending = state.pending?.list === list.id && state.pending.errand === e.id && state.pending.step === undefined ? state.pending : null;
  const shown = pending && pending.kind !== 'rule' ? ({ confirm: 'confirmed', 'send-back': 'sent-back' } as Record<string, ErrandState>)[pending.kind] ?? e.state : e.state;
  const tag = theirs(e.by);
  const steps = e.steps ?? [];
  const stepsShown = openSteps.has(e.id) || steps.some((x) => x.state === 'ticked' || (state.pending?.errand === e.id && state.pending.step !== undefined));
  const name = errandName(e, steps, stepsShown, pending?.kind === 'remove');
  return h('div', { class: `${tag ? 'item theirs' : 'item'}${waits(e) ? ' waiting' : ''}` },
    h('div', { class: pending?.kind === 'remove' ? 'errand asking' : 'errand' },
      box(shown, pending !== null && pending.kind !== 'rule'),
      // an errand of a repeating list: its picture on a square of the list's colour, as the student sees it (ft_Y_17.AC31)
      e.colour !== undefined ? tile(e.colour, e.picture ? pic(e.picture) : null) : e.picture ? pic(e.picture) : null,
      name,
      !e.steps && ruleTag(e),
      tag,
      !pending && editButton(list, e),
      !pending && removeButton(list, e),
      snippetText(e),
      ...(pending ? [pendingAsk(list, e, pending)] : rowAfter(list, e))),
    ...(stepsShown ? steps.map((x) => openStep(list, e, x)) : []));
}

/** A snippet mission's goal and where the student is (ft_Y_21): written on the laptop, only shown here. */
function snippetText(e: Errand): HTMLElement | false {
  const s = e.snippet;
  const p = e.progress;
  if (!s || !p) return false;
  return h('span', { class: 'note' },
    t('home.snippet.goal', { ...printedSpan(s, state.read?.ok ? firstOf(state.read.book, s.piece) : 1), start: s.startBpm, goal: s.goalBpm, step: s.stepBpm, laps: s.goalLaps }),
    ' · ',
    t('home.snippet.now', { bpm: p.bpm, streak: p.streak, laps: s.goalLaps }));
}

function newDraft(): Draft {
  return { errands: [blankErrand()], carrier: { kind: 'kiur' }, prize: { kind: 'none' }, previewing: false, missing: false };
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

/** A picture to attach: the picture alone, its name only for a screen reader and as a tooltip (no words on pictures). */
function pictureChoice(id: string, pressed: boolean, onClick: () => void): HTMLElement {
  const name = t(`home.picture.${id}` as StringKey);
  return h('button', { 'aria-pressed': String(pressed), 'aria-label': name, title: name, onclick: onClick }, pic(id));
}

/** The saved errands above an errand's pictures: a tap fills the errand in; the one shown can be saved or forgotten. */
function savedErrands(book: ErrandBook, e: DraftErrand): (HTMLElement | false)[] {
  const words = e.words.trim();
  const match = book.saved.find((s) => (s.picture ?? null) === e.picture && s.words === words);
  const forgetting = state.pending?.kind === 'forget' && match && state.pending.saved === match.id;
  return [
    book.saved.length > 0 && h('div', { class: 'grid saved' }, ...book.saved.map((s) => choice(s.picture ?? '', s.words, s === match, () => {
      e.picture = s.picture ?? null;
      e.words = s.words;
      e.line = s.line ?? '';
      render();
    }))),
    // the words are read as the button is pressed (typing does not redraw the form)
    !match && book.saved.length < MAX_SAVED && h('div', { class: 'bar' },
      h('button', { onclick: () => {
        const typed = e.words.trim();
        const line = e.line.trim();
        if (typed === '') {
          state.notice = t('home.new.missing');
          render();
        } else void apply((b) => saveErrand(b, { ...(e.picture ? { picture: e.picture as NonNullable<SavedErrand['picture']> } : {}), words: typed, ...(line ? { line } : {}) }));
      } }, `☆ ${t('home.saved.save')}`)),
    match !== undefined && !forgetting && h('div', { class: 'bar' },
      h('button', { class: 'danger', onclick: () => { state.pending = { kind: 'forget', saved: match.id }; render(); } }, t('home.saved.forget'))),
    forgetting === true && h('div', { class: 'ask' }, h('p', {}, t('home.saved.forget.ask', { words: match?.words ?? '' })), h('div', { class: 'bar' },
      h('button', { class: 'danger', onclick: () => void apply((b) => forgetErrand(b, match?.id ?? '')) }, t('home.yes')),
      h('button', { onclick: () => { state.pending = null; render(); } }, t('home.cancel')))),
  ];
}

/** The steps an errand is split into (ft_Y_17.AC23): each a few words and its own rule of who ticks; the errand is done when all are. */
function draftSteps(e: DraftErrand): (HTMLElement | false)[] {
  return [
    e.steps.length > 0 && h('p', { class: 'what' }, t('home.new.steps')),
    ...e.steps.map((s, j) => h('div', { class: 'row step' },
      s.state !== undefined && box(s.state),
      h('input', { type: 'text', maxlength: 60, value: s.words, 'aria-label': t('home.new.step', { n: j + 1 }), placeholder: t('home.new.step', { n: j + 1 }), oninput: (ev: Event) => { s.words = (ev.target as HTMLInputElement).value; } }),
      ruleSwitch(s.tick, (rule) => { s.tick = rule; render(); }),
      h('button', { class: 'danger', 'aria-label': t('home.new.removeStep'), title: t('home.new.removeStep'), onclick: () => { e.steps.splice(j, 1); render(); } }, '✕'))),
    e.steps.length < MAX_STEPS && h('div', { class: 'bar' }, h('button', { onclick: () => {
      // the first split carries the errand's own rule to its steps
      e.steps.push({ words: '', tick: e.steps.at(-1)?.tick ?? e.tick });
      render();
    } }, `+ ${t(e.steps.length === 0 ? 'home.new.addStep' : 'home.new.anotherStep')}`)),
  ];
}

/**
 * A piece to practise on the list (ft_Y_17.AC36): first the piece, picked from those the game offers; then its bars (the whole
 * piece, or a first and a last bar tapped), one hand or both, the goal tempo and the clean runs in a row at it. It goes as a
 * snippet mission (ft_Y_21): only the student's clean runs tick it, the parent confirms it as any errand.
 */
function pieceCard(book: ErrandBook, draft: Draft, e: DraftErrand, piece: PieceDraft, i: number): HTMLElement {
  const drop = () => { draft.errands.splice(i, 1); render(); };
  const choice = piece.choice;
  // a piece picked, with its bars and goal, asks before it goes; a card with none picked has nothing to lose
  const remove = draft.errands.length > 1 && h('button', { class: 'danger', onclick: () => { if (choice) { piece.removing = true; render(); } else drop(); } }, t('home.new.remove'));
  if (!choice) {
    const input = h('input', { type: 'search', value: piece.filter, placeholder: t('home.lessons.find'), 'aria-label': t('home.lessons.find'), maxlength: '40' });
    const choices = () => {
      const words = piece.filter.trim().toLocaleLowerCase();
      const now = (book.pieces ?? []).filter((p) => p.bars !== undefined && (!words || p.title.toLocaleLowerCase().includes(words)));
      return h('div', { id: `piece-choices-${i}`, class: 'choices' }, ...(now.length === 0
        ? [h('p', { class: 'note' }, t('home.lessons.noMatch'))]
        : now.map((p) => h('button', { onclick: () => { piece.choice = p; piece.pick = pieceErrandStart(p); e.words = p.title.slice(0, 60); render(); } }, p.title))));
    };
    input.addEventListener('input', () => {
      piece.filter = input.value;
      document.getElementById(`piece-choices-${i}`)?.replaceWith(choices());
    });
    return h('div', { class: 'card' }, h('h3', {}, `♪ ${t('home.piece.pick')}`), input, choices(), remove && h('div', { class: 'bar' }, remove));
  }
  const pick = piece.pick;
  const bars = choice.bars ?? 1;
  const whole = pick.from === 1 && pick.to === bars;
  const tapBar = (n: number) => {
    if (piece.marking === undefined) { piece.marking = n; pick.from = n; pick.to = n; }
    else { pick.from = Math.min(piece.marking, n); pick.to = Math.max(piece.marking, n); delete piece.marking; }
    render();
  };
  // each stepper under its own label, so the two read as two rows (ergonomics review)
  const stepper = (value: number, set: (n: number) => void, by: number, range: { min: number; max: number }, label: string) => h('div', {},
    h('p', { class: 'what' }, label),
    h('span', { class: 'stepper' },
      h('button', { 'aria-label': '−', disabled: value - by < range.min, onclick: () => { set(value - by); render(); } }, '−'),
      h('output', {}, String(value)),
      h('button', { 'aria-label': '+', disabled: value + by > range.max, onclick: () => { set(value + by); render(); } }, '+')));
  const hand = (value: 'left' | 'right' | undefined, label: string) => h('button', {
    'aria-pressed': String(pick.hand === value),
    onclick: () => { if (value) pick.hand = value; else delete pick.hand; render(); },
  }, label);
  const out = pieceOut(e)?.snippet;
  return h('div', { class: 'card' },
    h('div', { class: 'row' }, pic(SNIPPET_PICTURE), h('span', { class: 'words grow' }, `♪ ${choice.title}`),
      h('button', { onclick: () => { piece.choice = null; e.words = ''; render(); } }, t('home.piece.other'))),
    h('p', { class: 'what' }, t('home.piece.bars'), ' ', h('strong', { class: 'range' }, barRange(printedSpan(pick, choice.first), piece.marking !== undefined))),
    h('div', { class: 'bars' },
      h('button', { 'aria-pressed': String(whole), onclick: () => { pick.from = 1; pick.to = bars; delete piece.marking; render(); } }, t('home.piece.whole')),
      ...Array.from({ length: bars }, (_, k) => k + 1).map((n) => h('button', {
        ...barName(n - 1 + (choice.first ?? 1)),
        'aria-pressed': String(!whole && n >= pick.from && n <= pick.to),
        onclick: () => tapBar(n),
      }, String(n - 1 + (choice.first ?? 1))))),
    choice.first === 0 && h('p', { class: 'what' }, t('home.bars.pickup')),
    h('div', { class: 'row scale' }, hand(undefined, t('home.helper.both')), hand('right', t('home.helper.right')), hand('left', t('home.helper.left'))),
    stepper(pick.goalBpm, (n) => { pick.goalBpm = n; }, 5, { min: SNIPPET_RULES.minBpm, max: SNIPPET_RULES.maxBpm }, t('home.piece.tempo')),
    stepper(pick.laps, (n) => { pick.laps = n; }, 1, { min: 1, max: SNIPPET_RULES.maxGoalLaps }, t('home.piece.laps')),
    // d286: the goal as the game will hold it
    out !== undefined && h('p', { class: 'big' }, `${barRange(printedSpan(out, choice.first), false)}  ♩${out.startBpm} → ♩${out.goalBpm}  ✓×${out.goalLaps}`),
    remove && !piece.removing && h('div', { class: 'bar' }, remove),
    remove && piece.removing === true && h('div', { class: 'ask' }, h('p', {}, t('home.piece.remove.ask', { title: choice.title })), h('div', { class: 'bar' },
      h('button', { onclick: () => { piece.removing = false; render(); } }, t('home.cancel')),
      h('button', { class: 'danger', onclick: drop }, t('home.remove.yes')))));
}

function draftErrand(book: ErrandBook, draft: Draft, e: DraftErrand, i: number): HTMLElement {
  if (e.piece) return pieceCard(book, draft, e, e.piece, i);
  // a snippet is written on the laptop (ft_Y_21): a change keeps it as it is, or drops it
  if (e.picture === SNIPPET_PICTURE) {
    return h('div', { class: 'card' },
      h('div', { class: 'row' }, box(e.state ?? 'open'), pic(SNIPPET_PICTURE), h('span', { class: 'words' }, e.words)),
      draft.errands.length > 1 && h('div', { class: 'bar' }, h('button', { class: 'danger', onclick: () => { draft.errands.splice(i, 1); render(); } }, t('home.new.remove'))));
  }
  const hasMore = e.steps.length > 0 || e.tick !== 'ask' || e.line.trim() !== '';
  const open = e.open ?? (hasMore ? 'more' : undefined);
  const toggle = (what: 'pictures' | 'more' | 'saved', mark: string, label: StringKey, on = open === what) => h('button', {
    'aria-pressed': String(on), 'aria-label': t(label), title: t(label), onclick: () => { e.open = on ? undefined : what; render(); },
  }, mark);
  const pictureName = e.picture ? t(`home.picture.${e.picture}` as StringKey) : t('home.new.picture');
  return h('div', { class: 'card' },
    // an errand of the list being changed keeps its state: shown, so the parent sees what a change keeps
    e.state !== undefined && h('div', { class: 'row' }, box(e.state), h('span', { class: 'state' }, t(`home.state.${e.state}` as StringKey))),
    // the start: a picture to press (or an empty frame) and the words
    h('div', { class: 'row lean' },
      h('button', { class: 'picbtn', 'aria-pressed': String(open === 'pictures'), 'aria-label': pictureName, title: pictureName, onclick: () => { e.open = open === 'pictures' ? undefined : 'pictures'; render(); } },
        e.picture ? pic(e.picture) : h('span', { class: 'pic', 'aria-hidden': 'true' }, '🖼')),
      h('input', { type: 'text', maxlength: 60, value: e.words, 'aria-label': t('home.new.words'), placeholder: t('home.new.words'), oninput: (ev: Event) => { e.words = (ev.target as HTMLInputElement).value; } }),
      toggle('saved', '☆', 'home.saved.title'),
      toggle('more', '⋯', 'home.new.more')),
    // a picture is attached or not; pressed again, it comes off
    open === 'pictures' && h('div', { class: 'grid pictures' }, ...ERRAND_PICTURES.map((id) => pictureChoice(id, e.picture === id, () => { e.picture = e.picture === id ? null : id; e.open = undefined; render(); }))),
    open === 'saved' && h('div', {}, ...savedErrands(book, e)),
    open === 'more' && h('div', {},
      ruleLegend(),
      // its own rule while it is one thing; split, each step has its own
      e.steps.length === 0 && h('div', { class: 'row' }, h('span', { class: 'what grow' }, t('home.rule')), ruleSwitch(e.tick, (rule) => { e.tick = rule; render(); })),
      ...draftSteps(e),
      h('label', {}, t('home.new.line'), h('input', { type: 'text', maxlength: 120, value: e.line, oninput: (ev: Event) => { e.line = (ev.target as HTMLInputElement).value; } }))),
    draft.errands.length > 1 && h('div', { class: 'bar' }, h('button', { class: 'danger', onclick: () => { draft.errands.splice(i, 1); render(); } }, t('home.new.remove'))));
}

/** How many errands the draft may hold: a list's limit, less the errands an added-to list already has. */
function roomFor(draft: Draft, list: ErrandList | undefined): number {
  return MAX_ERRANDS - (draft.adding && list ? list.errands.length : 0);
}

/** The carrier and the prize of a list (or of a repeating list) being written: picked from rows of choices. */
/** The 🎁 button: the reward and carrier options open with it (default: only when a prize is set). */
function rewardButton(draft: { prize: Prize; reward?: boolean }): HTMLElement {
  const shown = draft.reward ?? draft.prize.kind !== 'none';
  return h('button', {
    'aria-pressed': String(shown), 'aria-label': t('home.new.reward'), title: t('home.new.reward'),
    onclick: () => { draft.reward = !shown; render(); },
  }, shown ? '🎁 ▴' : draft.prize.kind === 'none' ? '🎁' : '🎁 ▾');
}

function carrierAndPrize(book: ErrandBook, draft: { carrier: Carrier; prize: Prize; reward?: boolean }): (HTMLElement | false)[] {
  const carriers: Carrier[] = [{ kind: 'kiur' }, ...wanderers.wanderers.map((w): Carrier => ({ kind: 'wanderer', id: w.id })), ...VISITORS.map((id): Carrier => ({ kind: 'visitor', id }))];
  const sameCarrier = (c: Carrier) => c.kind === draft.carrier.kind && (c.kind === 'kiur' || (draft.carrier.kind !== 'kiur' && c.id === draft.carrier.id));
  const prize = draft.prize;
  // lean start: a list with no reward shows nothing here; its 🎁 button is in the row of buttons
  if (!(draft.reward ?? prize.kind !== 'none')) return [];
  return [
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
  ];
}

/**
 * The 🔓 / 🔒 button of a list that takes over the student's screen: the first press paints it red (🔒?), the second sets
 * or clears it; the red clears by itself after a few seconds, so a late press starts over.
 */
function lockButton(d: { takeover?: boolean; takeoverAsking?: boolean }): HTMLElement {
  return h('button', {
    class: `lock${d.takeoverAsking ? ' pending' : ''}`, role: 'checkbox', 'aria-checked': String(d.takeover === true), 'aria-label': t('home.takeover'), title: t('home.takeover'),
    onclick: () => {
      if (d.takeoverAsking) { d.takeover = !d.takeover; d.takeoverAsking = false; render(); return; }
      d.takeoverAsking = true;
      render();
      setTimeout(() => { if (d.takeoverAsking) { d.takeoverAsking = false; render(); } }, CONFIRM_MS);
    },
  // the state in a short word beside the lock; asking, the state a second press makes
  }, d.takeoverAsking ? (d.takeover ? `🔓 ${t('home.lock.off')}?` : `🔒 ${t('home.lock.on')}?`) : d.takeover ? `🔒 ${t('home.lock.on')}` : `🔓 ${t('home.lock.off')}`);
}

/** How long a first press on a two-press button stays red. */
const CONFIRM_MS = 3000;

/** The same task for more players: a 👥 button opens the other players as tick boxes; all of them must complete it. */
function shareButton(book: ErrandBook, draft: Pick<Draft, 'also' | 'sharing'>): HTMLElement | false {
  if (book.players.every((p) => p.id === state.player)) return false;
  const shown = draft.sharing ?? (draft.also?.length ?? 0) > 0;
  return h('button', {
    'aria-pressed': String(shown), 'aria-label': t('home.share'), title: t('home.share'), onclick: () => { draft.sharing = !shown; render(); },
  }, shown ? '👥 ▴' : (draft.also?.length ?? 0) > 0 ? `👥 ${(draft.also?.length ?? 0) + 1}` : '👥');
}

/** The other players as chips like the player tabs, once 👥 is open; all of them must complete the task. */
function sharePanel(book: ErrandBook, draft: Pick<Draft, 'also' | 'sharing'>): HTMLElement | false {
  const others = book.players.filter((p) => p.id !== state.player);
  const also = draft.also ?? [];
  if (others.length === 0 || !(draft.sharing ?? also.length > 0)) return false;
  return h('div', {},
    h('div', { class: 'tabs scale' }, ...others.map((p) => h('button', {
      'aria-pressed': String(also.includes(p.id)),
      onclick: () => { draft.also = also.includes(p.id) ? also.filter((x) => x !== p.id) : [...also, p.id]; render(); },
    }, p.name))),
    also.length > 0 && h('p', { class: 'note' }, t('home.share.note')));
}

function draftForm(book: ErrandBook, draft: Draft, list?: ErrandList): HTMLElement {
  return h('section', {},
    h('h2', {}, draft.board ? `🗒 ${t('home.board.new')}` : t(draft.adding ? 'home.list.add' : draft.editing ? 'home.list.change' : 'home.new')),
    ...draft.errands.map((e, i) => draftErrand(book, draft, e, i)),
    draft.errands.length < roomFor(draft, list) && h('div', { class: 'bar' }, h('button', { onclick: () => { draft.errands.push(blankErrand()); render(); } }, `+ ${t('home.new.add')}`),
      // a piece to practise (ft_Y_17.AC36): on a new list or added to the open one; a change of a sent list keeps pieces as they are
      !draft.editing && !draft.board && (book.pieces ?? []).some((p) => p.bars !== undefined) && h('button', { onclick: () => { draft.errands.push({ ...blankErrand(), piece: { choice: null, filter: '', pick: { from: 1, to: 1, goalBpm: 80, laps: 3 } } }); render(); } }, `+ ♪ ${t('home.piece.add')}`)),
    // one row of the options' buttons: reward, share with more players, the lock
    // an open task is for whoever takes it: no sharing and no takeover (ft_Y_17.AC40)
    !draft.adding && h('div', { class: 'bar left' }, rewardButton(draft), !draft.editing && !draft.board && shareButton(book, draft), !draft.board && lockButton(draft)),
    ...(draft.adding ? [] : carrierAndPrize(book, draft)),
    !draft.adding && !draft.editing && !draft.board && sharePanel(book, draft),
    draft.missing && h('p', { class: 'trouble' }, t('home.new.missing')),
    // always in reach at the foot of the screen, however long the form
    h('div', { class: 'bar sticky' },
      h('button', { onclick: () => { state.draft = null; render(); } }, t('home.cancel')),
      h('button', { class: 'primary', onclick: () => {
        draft.missing = draft.errands.some((e) => (e.piece ? !pieceOut(e) : e.words.trim() === '') || e.steps.some((s) => s.words.trim() === ''));
        draft.previewing = !draft.missing;
        render();
      } }, t('home.new.preview'))));
}

/** An errand of a draft as the rules take it: the picture if one is attached, the steps or its own rule. */
function errandOut(e: DraftErrand): ErrandDraft & { keep?: string } {
  const piece = pieceOut(e);
  if (piece) return stamped(piece);
  const line = e.line.trim();
  const steps = e.steps.map((s) => ({ words: s.words.trim(), tick: s.tick, ...(s.keep ? { keep: s.keep } : {}) }));
  return stamped({
    ...(e.picture ? { picture: e.picture } : {}), words: e.words.trim(), ...(line ? { line } : {}),
    ...(steps.length > 0 ? { steps } : { tick: e.tick }), ...(e.keep ? { keep: e.keep } : {}),
  });
}

/** A piece to practise as the list carries it (ft_Y_17.AC36), or undefined while none is picked or its numbers do not fit. */
function pieceOut(e: DraftErrand): ErrandDraft | undefined {
  return e.piece?.choice ? pieceErrand(e.piece.choice, e.piece.pick) : undefined;
}

/** A new errand as the rules take it: no errand of a list to keep. */
function withoutKeep(e: ErrandDraft & { keep?: string }): ErrandDraft {
  const out = { ...e };
  delete out.keep;
  return out;
}

/** A draft errand as the preview shows it: its box, its picture if attached, its words, its rule; its steps under it. */
function previewErrand(e: DraftErrand, isNew: boolean): HTMLElement {
  const piece = pieceOut(e);
  if (piece?.snippet) {
    const { startBpm, goalBpm, goalLaps, hand } = piece.snippet;
    const bars = barRange(printedSpan(piece.snippet, e.piece?.choice?.first), false);
    return h('div', { class: 'item' },
      h('div', { class: 'errand' }, box('open'), pic(SNIPPET_PICTURE), h('span', { class: 'words' }, piece.words),
        isNew && h('span', { class: 'note' }, t('home.new.isNew'))),
      h('p', { class: 'note' }, `${bars}${hand ? (hand === 'left' ? ' L' : ' R') : ''}  ♩${startBpm} → ♩${goalBpm}  ✓×${goalLaps}`));
  }
  return h('div', { class: 'item' },
    h('div', { class: 'errand' }, box(e.state ?? 'open'), e.picture && pic(e.picture), h('span', { class: 'words' }, e.words.trim()),
      isNew && h('span', { class: 'note' }, t('home.new.isNew')),
      e.steps.length === 0 && h('span', { class: 'rulemark', 'aria-label': t(`home.rule.${e.tick}` as StringKey) }, RULE_MARK[e.tick])),
    ...e.steps.map((s) => h('div', { class: 'errand step' }, box(s.state ?? 'open'), h('span', { class: 'words' }, s.words.trim()),
      h('span', { class: 'rulemark', 'aria-label': t(`home.rule.${s.tick}` as StringKey) }, RULE_MARK[s.tick]))));
}

function draftPreview(book: ErrandBook, draft: Draft, list?: ErrandList): HTMLElement {
  const send = () => {
    if (draft.board) {
      const me = whoAmI();
      const task: BoardTask = { id: newListId(), errands: draft.errands.map(laterErrandOut), carrier: draft.carrier, prize: draft.prize, ...(me ? { by: me } : {}) };
      void apply((b) => postTask(b, task)).then((ok) => {
        if (ok) state.draft = null;
        render();
      });
      return;
    }
    const player = state.player;
    if (!player) return;
    const errands = draft.errands.map(errandOut);
    const { editing, adding } = draft;
    void apply((b) => {
      if (adding) return addErrands(b, adding, errands.map(withoutKeep), Date.now());
      if (editing) return changeList(b, editing, { carrier: draft.carrier, prize: draft.prize, ...(draft.takeover ? { takeover: true } : {}), errands }, Date.now());
      const one = (to: string) => ({ id: newListId(), player: to, carrier: draft.carrier, prize: draft.prize, ...(draft.takeover ? { takeover: true } : {}), errands: errands.map(withoutKeep) });
      if (draft.also && draft.also.length > 0) return sendShared(b, newListId(), [player, ...draft.also].map(one));
      return sendList(b, one(player));
    }).then((ok) => {
      if (ok) state.draft = null;
      render();
    });
  };
  // added errands come after the list's own, which stay as they are
  const before = draft.adding && list ? draftOf(list).errands : [];
  return h('section', {},
    h('h2', {}, draft.board ? `🗒 ${t('home.board.previewTitle')}` : t(draft.adding ? 'home.add.previewTitle' : draft.editing ? 'home.change.previewTitle' : 'home.new.previewTitle')),
    h('div', { class: 'card' },
      h('div', { class: 'row' }, pic(draft.carrier.kind === 'kiur' ? 'kiur' : draft.carrier.id), h('span', { class: 'grow' }, carrierName(draft.carrier))),
      ...before.map((e) => previewErrand(e, false)),
      ...draft.errands.map((e) => previewErrand(e, draft.adding !== undefined)),
      h('div', { class: 'row' }, pic(prizePicture(draft.prize)), h('span', { class: 'grow' }, prizeText(book, draft.prize))),
      (draft.also?.length ?? 0) > 0 && h('p', { class: 'note' }, `👥 ${[state.player, ...(draft.also ?? [])].map((id) => book.players.find((p) => p.id === id)?.name ?? '').join(' · ')}`),
      draft.takeover === true && !draft.adding && h('p', { class: 'note' }, `☑ ${t('home.takeover')}`)),
    h('div', { class: 'bar' },
      h('button', { onclick: () => { draft.previewing = false; render(); } }, t('home.new.edit')),
      h('button', { class: 'primary', onclick: send }, t(draft.board ? 'home.board.send' : draft.adding ? 'home.add.send' : draft.editing ? 'home.change.send' : 'home.new.send'))));
}

function cashIns(book: ErrandBook, player: string): HTMLElement | false {
  const asks = book.cashIns.filter((c) => c.player === player && c.state === 'asked');
  // lean start: nothing asked, nothing shown
  if (asks.length === 0) return false;
  return h('section', {},
    h('h2', {}, t('home.cashIns')),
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

/** m:ss of a time left. */
function minSec(ms: number): string {
  const secs = Math.ceil(ms / 1000);
  return `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
}

/** A deliverer's list on its clock (ft_Y_17.AC26): the time left, the grace period it is in, or that it is up. */
function clockLine(list: ErrandList): HTMLElement | false {
  const clock = clockOf(list, Date.now());
  if (!clock) return false;
  const text = clock.over ? t('home.clock.over') : clock.grace > 0 ? t('home.clock.grace', { n: clock.grace, time: minSec(clock.left) }) : t('home.clock.left', { time: minSec(clock.left) });
  return h('p', { class: clock.over ? 'mismatch' : 'note' }, text);
}

/** An offer's errands as the form edits them. */
function offerDraftOf(deliverer: Offer['deliverer'], offer?: Offer): OfferDraft {
  return {
    deliverer,
    errands: offer ? offer.errands.map(laterErrandDraft) : [blankErrand()],
    minutes: offer?.minutes ?? null, grace: offer?.grace ?? null, autoReject: offer?.autoReject === true, previewing: false, missing: false,
  };
}

/** An errand of an offer or a repeating list as the rules take it: written down once, to be copied onto lists later. */
function laterErrandOut(e: DraftErrand): Offer['errands'][number] {
  const out = errandOut(e);
  const steps = out.steps?.map((st) => ({ words: st.words, ...(st.tick && st.tick !== 'ask' ? { tick: st.tick } : {}) }));
  return {
    ...(out.picture ? { picture: out.picture as NonNullable<Offer['errands'][number]['picture']> } : {}), words: out.words, ...(out.line ? { line: out.line } : {}),
    ...(steps ? { steps } : out.tick && out.tick !== 'ask' ? { tick: out.tick } : {}),
  };
}

/** A written-down errand back in the form. */
function laterErrandDraft(e: Offer['errands'][number]): DraftErrand {
  return { picture: e.picture ?? null, words: e.words, line: e.line ?? '', tick: e.tick ?? 'ask', steps: (e.steps ?? []).map((s) => ({ words: s.words, tick: s.tick ?? 'ask' })) };
}

/** The offer a draft makes, as the rules take it. */
function offerOut(player: string, d: OfferDraft): Offer {
  const errands = d.errands.map(laterErrandOut);
  return stamped({
    player, deliverer: d.deliverer, errands,
    ...(d.minutes !== null ? { minutes: d.minutes, ...(d.grace ? { grace: d.grace } : {}), ...(d.autoReject ? { autoReject: true as const } : {}) } : {}),
  });
}

/** One choice of a row of choices (a time limit, a grace), ringed when picked. */
function pick(label: string, pressed: boolean, onClick: () => void, disabled = false): HTMLElement {
  return h('button', { 'aria-pressed': String(pressed), disabled, onclick: onClick }, label);
}

/** The form of a deliverer's offer: the errands that are the treat's price, then its time limit, grace and what happens at the end. */
function offerForm(book: ErrandBook, d: OfferDraft): HTMLElement {
  const who = t(`home.visitor.${d.deliverer}` as StringKey);
  const asDraft: Draft = { errands: d.errands, carrier: { kind: 'visitor', id: d.deliverer }, prize: { kind: 'none' }, previewing: false, missing: false };
  const timed = d.minutes !== null;
  const clock = d.options ?? timed;
  return h('section', {},
    h('h2', {}, `${placeholderPicture(d.deliverer)} ${who}`),
    ...d.errands.map((e, i) => draftErrand(book, asDraft, e, i)),
    d.errands.length < MAX_ERRANDS && h('div', { class: 'bar' }, h('button', { onclick: () => { d.errands.push(blankErrand()); render(); } }, `+ ${t('home.new.add')}`)),
    // lean: the time limit opens only when asked
    h('div', { class: 'bar left' }, h('button', {
      'aria-pressed': String(clock), 'aria-label': t('home.offer.time'), title: t('home.offer.time'), onclick: () => { d.options = !clock; render(); },
    }, clock ? '⏱ ▴' : timed ? `⏱ ${d.minutes}` : '⏱')),
    clock && h('div', { class: 'tabs scale' },
      pick(t('home.offer.time.none'), !timed, () => { d.minutes = null; render(); }),
      ...TIME_PRESETS.map((m) => pick(t('home.offer.minutes', { n: m }), d.minutes === m, () => { d.minutes = m; render(); }))),
    clock && timed && h('h3', {}, t('home.offer.grace')),
    clock && timed && h('div', { class: 'tabs scale' }, ...GRACE_PRESETS.map((g) => pick(
      g ? t('home.offer.grace.preset', { count: g.count, minutes: g.minutes }) : t('home.offer.time.none'),
      g === null ? d.grace === null : d.grace?.count === g.count && d.grace.minutes === g.minutes,
      () => { d.grace = g ? { ...g } : null; render(); }))),
    clock && timed && h('h3', {}, t('home.offer.autoReject')),
    clock && timed && h('div', { class: 'tabs scale' },
      pick(t('home.offer.autoReject.off'), !d.autoReject, () => { d.autoReject = false; render(); }),
      pick(t('home.offer.autoReject.on'), d.autoReject, () => { d.autoReject = true; render(); })),
    d.missing && h('p', { class: 'trouble' }, t('home.new.missing')),
    h('div', { class: 'bar sticky' },
      h('button', { onclick: () => { state.offer = null; render(); } }, t('home.cancel')),
      h('button', { class: 'primary', onclick: () => {
        d.missing = d.errands.some((e) => e.words.trim() === '' || e.steps.some((s) => s.words.trim() === ''));
        d.previewing = !d.missing;
        render();
      } }, t('home.new.preview'))));
}

/** The offer as the student will be told it: the deliverer, the treat, its errands, and its time (d286). */
function offerPreview(player: string, d: OfferDraft): HTMLElement {
  const treat = treatOf(d.deliverer)!;
  const who = t(`home.visitor.${d.deliverer}` as StringKey);
  const time = d.minutes === null ? null : [
    t('home.offer.minutes', { n: d.minutes }),
    d.grace ? `+ ${t('home.offer.grace.preset', { count: d.grace.count, minutes: d.grace.minutes })}` : '',
    d.autoReject ? `· ${t('home.offer.autoReject.on')}` : `· ${t('home.offer.autoReject.off')}`,
  ].filter(Boolean).join(' ');
  return h('section', {},
    h('h2', {}, t('home.offer.previewTitle', { who, treat: t(`home.token.${treat}` as StringKey) })),
    h('div', { class: 'card' },
      h('div', { class: 'row' }, pic(d.deliverer), h('span', { class: 'grow' }, who), pic(treat)),
      ...d.errands.map((e) => previewErrand(e, false)),
      time !== null && h('p', { class: 'note' }, `⏱ ${time}`)),
    h('div', { class: 'bar' },
      h('button', { onclick: () => { d.previewing = false; render(); } }, t('home.new.edit')),
      h('button', { class: 'primary', onclick: () => void apply((b) => setOffer(b, offerOut(player, d))).then((ok) => { if (ok) state.offer = null; render(); }) }, t('home.offer.save'))));
}

/**
 * The deliverers the student can call from the room's telephone (ft_Y_17.AC25): each offered or not, offered with its errands
 * and time; offered, changed or taken back (asked first).
 */
function offersSection(book: ErrandBook, player: string): HTMLElement {
  if (state.offer) return state.offer.previewing ? offerPreview(player, state.offer) : offerForm(book, state.offer);
  const offers = offersFor(book, player);
  return h('section', {},
    h('h2', {}, t('home.offers')),
    ...DELIVERERS.map((dl) => {
      const offer = offers.find((o) => o.deliverer === dl.id);
      const who = t(`home.visitor.${dl.id}` as StringKey);
      const asking = state.pending?.kind === 'unoffer' && state.pending.saved === dl.id;
      const tag = offer ? theirs(offer.by) : null;
      return h('div', { class: tag ? 'card theirs' : 'card' },
        h('div', { class: 'row' }, pic(dl.id), h('span', { class: 'grow' }, who, ' · ', t(`home.token.${dl.treat}` as StringKey)), pic(dl.treat), tag,
          h('span', { class: offer ? 'done' : 'note' }, t(offer ? 'home.offer.on' : 'home.offer.off'))),
        offer !== undefined && h('p', { class: 'note' }, offer.errands.map((e) => e.words).join(' · ')),
        offer?.minutes !== undefined && h('p', { class: 'note' }, `⏱ ${t('home.offer.minutes', { n: offer.minutes })}${offer.grace ? ` + ${t('home.offer.grace.preset', { count: offer.grace.count, minutes: offer.grace.minutes })}` : ''}`),
        !asking && h('div', { class: 'bar' },
          h('button', { ...(offer ? {} : { class: 'primary' }), onclick: () => { state.offer = offerDraftOf(dl.id, offer); state.pending = null; render(); } }, t(offer ? 'home.offer.edit' : 'home.offer.add')),
          offer !== undefined && h('button', { class: 'danger', onclick: () => { state.pending = { kind: 'unoffer', saved: dl.id }; render(); } }, t('home.offer.remove'))),
        asking && h('div', { class: 'ask' }, h('p', {}, t('home.offer.remove.ask', { who })), h('div', { class: 'bar' },
          h('button', { class: 'danger', onclick: () => void apply((b) => removeOffer(b, player, dl.id)) }, t('home.yes')),
          h('button', { onclick: () => { state.pending = null; render(); } }, t('home.cancel')))));
    }));
}

/** A repeating list's colour (ft_Y_17.AC31) as a square, with an errand's picture on it: as the student sees it on the sheet. */
function tile(colour: number, picture: HTMLElement | null = null): HTMLElement {
  return h('span', { class: `tile c${colour}`, 'aria-hidden': 'true' }, picture);
}

/** hh:mm of a minute of the day. */
function hhmm(minute: number): string {
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}

/** The weekdays of a repeating list, short, Monday first; every day said as such. */
function daysText(days: readonly number[]): string {
  return days.length === 7 ? t('home.repeat.everyDay') : [...days].sort((a, b) => a - b).map((d) => t(`weekday.${(d + 1) % 7}` as StringKey)).join(' ');
}

function repeatDraftOf(schedule?: Schedule): RepeatDraft {
  return schedule
    ? { id: schedule.id, errands: schedule.errands.map(laterErrandDraft), carrier: schedule.carrier, prize: schedule.prize, ...(schedule.takeover ? { takeover: true } : {}), at: schedule.at, days: [...schedule.days], previewing: false, missing: false }
    : { errands: [blankErrand()], carrier: { kind: 'kiur' }, prize: { kind: 'none' }, at: 17 * 60, days: [0, 1, 2, 3, 4, 5, 6], previewing: false, missing: false };
}

/** The form of a repeating list: its errands, the time and the weekdays, the carrier and the prize. */
function repeatForm(book: ErrandBook, d: RepeatDraft): HTMLElement {
  const asDraft: Draft = { errands: d.errands, carrier: d.carrier, prize: d.prize, previewing: false, missing: false };
  return h('section', {},
    h('h2', {}, t(d.id ? 'home.repeat.change' : 'home.repeat.new')),
    ...d.errands.map((e, i) => draftErrand(book, asDraft, e, i)),
    d.errands.length < MAX_ERRANDS && h('div', { class: 'bar' }, h('button', { onclick: () => { d.errands.push(blankErrand()); render(); } }, `+ ${t('home.new.add')}`)),
    h('h3', {}, t('home.repeat.time')),
    h('input', { type: 'time', value: hhmm(d.at), 'aria-label': t('home.repeat.time'), oninput: (ev: Event) => {
      const [hh, mm] = (ev.target as HTMLInputElement).value.split(':').map(Number);
      if (Number.isInteger(hh) && Number.isInteger(mm)) d.at = hh! * 60 + mm!;
    } }),
    h('h3', {}, t('home.repeat.days')),
    h('div', { class: 'tabs scale' }, ...[0, 1, 2, 3, 4, 5, 6].map((day) => pick(t(`weekday.${(day + 1) % 7}` as StringKey), d.days.includes(day), () => {
      // at least one day stays picked
      if (!d.days.includes(day)) d.days.push(day);
      else if (d.days.length > 1) d.days = d.days.filter((x) => x !== day);
      render();
    }))),
    h('div', { class: 'bar left' }, rewardButton(d), lockButton(d)),
    ...carrierAndPrize(book, d),
    d.missing && h('p', { class: 'trouble' }, t('home.new.missing')),
    h('div', { class: 'bar sticky' },
      h('button', { onclick: () => { state.repeat = null; render(); } }, t('home.cancel')),
      h('button', { class: 'primary', onclick: () => {
        d.missing = d.errands.some((e) => e.words.trim() === '' || e.steps.some((s) => s.words.trim() === ''));
        d.previewing = !d.missing;
        render();
      } }, t('home.new.preview'))));
}

/** The repeating list as it will come (d286): when, by whom, its errands and its prize; saved on the parent's yes. */
function repeatPreview(book: ErrandBook, player: string, d: RepeatDraft): HTMLElement {
  const save = () => {
    const schedule = stamped({ id: d.id ?? `r-${newListId().slice(2)}`, player, errands: d.errands.map(laterErrandOut), carrier: d.carrier, prize: d.prize, ...(d.takeover ? { takeover: true as const } : {}), at: d.at, days: [...d.days].sort((a, b) => a - b) });
    void apply((b) => setSchedule(b, schedule)).then((ok) => { if (ok) state.repeat = null; render(); });
  };
  return h('section', {},
    h('h2', {}, t('home.repeat.previewTitle')),
    h('div', { class: 'card' },
      h('p', { class: 'what' }, `⏰ ${hhmm(d.at)} · ${daysText(d.days)}`),
      h('div', { class: 'row' }, pic(d.carrier.kind === 'kiur' ? 'kiur' : d.carrier.id), h('span', { class: 'grow' }, carrierName(d.carrier))),
      ...d.errands.map((e) => previewErrand(e, false)),
      h('div', { class: 'row' }, pic(prizePicture(d.prize)), h('span', { class: 'grow' }, prizeText(book, d.prize))),
      h('p', { class: 'note' }, t('home.repeat.how'))),
    h('div', { class: 'bar' },
      h('button', { onclick: () => { d.previewing = false; render(); } }, t('home.new.edit')),
      h('button', { class: 'primary', onclick: save }, t('home.repeat.save'))));
}

/**
 * Errand lists that repeat (ft_Y_17.AC30): each at its time on its weekdays, the game sends it once that day, or adds its
 * errands to the open list; the student sees the day's on the desk's clock (AC31). Set, changed or taken off (asked first).
 */
function repeatSection(book: ErrandBook, player: string): HTMLElement {
  if (state.repeat) return state.repeat.previewing ? repeatPreview(book, player, state.repeat) : repeatForm(book, state.repeat);
  const mine = book.schedules.filter((s) => s.player === player).sort((a, b) => a.at - b.at);
  const today = todayOf(new Date()).day;
  return h('section', {},
    h('h2', {}, t('home.repeat')),
    h('p', { class: 'note' }, t('home.repeat.note')),
    ...mine.map((s) => {
      const asking = state.pending?.kind === 'unrepeat' && state.pending.saved === s.id;
      const tag = theirs(s.by);
      return h('div', { class: tag ? 'card theirs' : 'card' },
        h('div', { class: 'row' }, s.colour !== undefined && tile(s.colour), h('span', { class: 'grow what' }, `⏰ ${hhmm(s.at)} · ${daysText(s.days)}`), pic(s.carrier.kind === 'kiur' ? 'kiur' : s.carrier.id), pic(prizePicture(s.prize)), tag,
          s.last === today && h('span', { class: 'done' }, t('home.repeat.sentToday'))),
        h('p', { class: 'note' }, s.errands.map((e) => e.words).join(' · ')),
        !asking && h('div', { class: 'bar' },
          h('button', { onclick: () => { state.repeat = repeatDraftOf(s); state.pending = null; render(); } }, t('home.offer.edit')),
          h('button', { class: 'danger', onclick: () => { state.pending = { kind: 'unrepeat', saved: s.id }; render(); } }, t('home.repeat.remove'))),
        asking && h('div', { class: 'ask' }, h('p', {}, t('home.repeat.remove.ask', { time: hhmm(s.at) })), h('div', { class: 'bar' },
          h('button', { class: 'danger', onclick: () => void apply((b) => removeSchedule(b, s.id)) }, t('home.yes')),
          h('button', { onclick: () => { state.pending = null; render(); } }, t('home.cancel')))));
    }),
    mine.length < 32 && h('div', { class: 'bar' }, h('button', { onclick: () => { state.repeat = repeatDraftOf(); state.pending = null; render(); } }, `+ ${t('home.repeat.new')}`)));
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
  // at the desk it is no trouble, only how things stand: a plain note
  return h('p', { class: desk ? 'note' : 'mismatch', role: 'status' }, t(desk ? 'home.record.desk.missing' : 'home.record.missing'));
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
function shareSection(book: ErrandBook): HTMLElement | null {
  if (stand.kind === 'missing' || !keeps) return null;
  const signer = stand.signer;
  // a phone whose own key would start the record shares nothing yet, but may hand the check to the desk (starting the record)
  if (stand.kind === 'own') return deskSection(book, signer);
  if (!sharing) return h('div', {}, h('div', { class: 'bar' }, h('button', { onclick: () => { sharing = true; render(); } }, t('home.record.share'))), deskSection(book, signer));
  const lang = document.documentElement.lang === 'en' ? 'en' : 'et';
  return h('section', { class: 'card' },
    h('h2', {}, t('home.record.share')),
    h('p', { class: 'mismatch' }, t('home.record.share.note')),
    qrSvg(shareAddress(location.origin, location.pathname, lang, signer)),
    h('div', { class: 'bar' }, h('button', { class: 'primary', onclick: () => { sharing = false; render(); } }, t('home.record.share.done'))));
}

/**
 * Whether the player's new errands ring while they play (ft_Y_17.AC29): by default they wait for the end of play and ring in
 * the room; turned on, one rings over practice, a trainer or an exchange at once. Asked before it is kept.
 */
function ringSection(book: ErrandBook, player: string): HTMLElement {
  const on = (book.ringOverPlay ?? []).includes(player);
  // one tick box: the first press paints it red, the second ticks (or unticks) it
  const asking = state.pending?.kind === 'ring-play';
  const label = t('home.ringPlay');
  return h('section', {},
    h('div', { class: 'row' },
      h('button', {
        class: `tickbox${asking ? ' pending' : ''}`, role: 'checkbox', 'aria-checked': String(on), 'aria-label': label, title: label,
        onclick: () => {
          if (asking) void apply((b) => setRingOverPlay(b, player, !on));
          else {
            state.pending = { kind: 'ring-play' };
            render();
            setTimeout(() => { if (state.pending?.kind === 'ring-play') { state.pending = null; render(); } }, CONFIRM_MS);
          }
        },
      }, on ? '☑' : '☐'),
      h('span', { class: 'grow' }, label)));
}

/**
 * Coins on the desk too (ft_Y_17.AC27, the maintainer's choice): a phone with the coin check hands it to the power user's desk
 * on the laptop, asked first with what it means, or takes it back.
 */
function deskSection(book: ErrandBook, signer: string): HTMLElement {
  const on = book.desk === signer;
  const asking = state.pending?.kind === 'desk';
  return h('section', {},
    h('h2', {}, t('home.desk')),
    h('p', { class: 'note' }, t(on ? 'home.desk.on' : 'home.desk.off')),
    !asking && h('div', { class: 'bar' }, h('button', { onclick: () => { state.pending = { kind: 'desk' }; render(); } }, t(on ? 'home.desk.stop' : 'home.desk.let'))),
    asking && h('div', { class: 'ask' }, h('p', {}, t(on ? 'home.desk.stop.ask' : 'home.desk.let.ask')), h('div', { class: 'bar' },
      // letting the desk is the risky way: Cancel is the main button then, as when the record is started again
      h('button', { ...(on ? { class: 'primary' } : {}), onclick: () => void apply((b) => setDeskSigner(b, on ? null : signer)) }, t('home.yes')),
      h('button', { ...(on ? {} : { class: 'primary' }), onclick: () => { state.pending = null; render(); } }, t('home.cancel')))));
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
/** The two presses that wipe an open task off: the first paints ✕ red, the second within a few seconds wipes it. */
let wiping: string | null = null;

/**
 * The whiteboard (ft_Y_17.AC40): the open tasks any player but a power user may take, each on the board's colour with its
 * prize, ✕ to wipe one off; the tasks taken and by whom; one button for a new open task, written as a list is.
 */
function boardParts(book: ErrandBook): Child[] {
  const draft = state.draft;
  if (draft?.board) return [draft.previewing ? draftPreview(book, draft) : draftForm(book, draft)];
  const nameOf = (id: string) => book.players.find((p) => p.id === id)?.name ?? '';
  const taken = book.lists.filter((l) => l.board !== undefined && (l.state === 'sent' || l.state === 'delivered' || l.state === 'complete') && nameOf(l.player) !== '');
  return [taskField(book, undefined, true), h('section', {},
    h('h2', {}, `🗒 ${t('home.board.title')}`),
    h('p', { class: 'note' }, t('home.board.note')),
    book.board.length === 0 && h('p', { class: 'note' }, t('home.board.empty')),
    ...book.board.map((task) => h('div', { class: 'item board' },
      ...task.errands.map((e, i) => h('div', { class: 'errand' },
        tile(BOARD_COLOUR, e.picture ? pic(e.picture) : null),
        h('span', { class: 'words' }, e.words, i === 0 && wipeButton(task.id)),
        i === 0 && theirs(task.by),
        ...(e.steps ?? []).map((st) => h('span', { class: 'note' }, `· ${st.words}`)))),
      h('div', { class: 'row' }, pic(prizePicture(task.prize)), h('span', { class: 'grow' }, prizeText(book, task.prize))))),
    taken.length > 0 && h('h3', {}, t('home.board.takenBy')),
    ...taken.map((l) => h('p', { class: 'note' }, `👤 ${nameOf(l.player)}: ${l.errands.map((e) => e.words).join(', ')}`)))];
}

function wipeButton(id: string): HTMLElement {
  const asking = wiping === id;
  return h('button', {
    class: `remove${asking ? ' pending' : ''}`, 'aria-label': t('home.board.remove'), title: t('home.board.remove'),
    onclick: () => {
      if (asking) { wiping = null; void apply((b) => removeTask(b, id)).then(() => render()); return; }
      wiping = id;
      render();
      setTimeout(() => { if (wiping === id) { wiping = null; render(); } }, CONFIRM_MS);
    },
  }, asking ? '✕?' : '✕');
}

/** A tick waiting for the parent on a list of the player (or of every player): each errand or step ticked, and each cash-in asked. */
function waitingCount(book: ErrandBook, player?: string): number {
  let n = 0;
  for (const l of book.lists) {
    if ((player && l.player !== player) || (l.state !== 'sent' && l.state !== 'delivered')) continue;
    for (const e of l.errands) {
      if (e.state === 'ticked') n++;
      for (const st of e.steps ?? []) if (st.state === 'ticked') n++;
    }
  }
  return n + book.cashIns.filter((c) => c.state === 'asked' && (!player || c.player === player)).length;
}

/**
 * The folders of the page as tabs (ft_Y_17.AC41), each in its own colour, the one open joined to the page below it, with a
 * tag where something is going on: ▶ while a player plays, the ticks waiting for the parent, the deliverers offered, a block on.
 */
function views(book: ErrandBook): HTMLElement {
  const pick = (view: View) => {
    state.view = view;
    state.draft = null;
    state.offer = null;
    state.repeat = null;
    state.pending = null;
    state.lessons = { draft: null, picking: null };
    blockDraft = null;
    quick = null;
    editing = null;
    store(VIEW_STORE, view);
    render();
  };
  const player = state.player;
  const tag = (view: View): string | null => {
    if (view === 'lessons') return (book.now ?? []).some((n) => nowShown(n, Date.now()) === 'live') ? '▶' : null;
    if (view === 'errands') { const n = waitingCount(book); return n > 0 ? String(n) : null; }
    if (view === 'delivery' && player) { const n = offersFor(book, player).length; return n > 0 ? String(n) : null; }
    if (view === 'block' && player) return openListOf(book, player)?.block ? '●' : null;
    return null;
  };
  return h('div', { class: 'views', role: 'tablist' }, ...VIEWS.map((view) => {
    const [icon, ...words] = t(`home.view.${view}` as StringKey).split(' ');
    const mark = tag(view);
    return h('button', {
      class: `view f-${view}`, role: 'tab', 'aria-selected': String(state.view === view), 'aria-pressed': String(state.view === view), onclick: () => pick(view),
    }, h('span', { class: 'icon', 'aria-hidden': 'true' }, icon ?? ''), h('span', { class: 'label' }, words.join(' ')), mark && h('span', { class: `tag t-${view}` }, mark));
  }));
}

/** The width from which the desk lays a folder's subtabs side by side (ft_Y_17.AC45); a phone never does. */
const WIDE_DESK = '(min-width: 1000px)';
/** The desk in a window wide enough for columns (ft_Y_17.AC45). */
function wideDesk(): boolean {
  return desk && window.matchMedia(WIDE_DESK).matches;
}

/** The errands folder's subtabs (ft_Y_17.AC41): the list, the ring, the settings; the one open joined to its page. */
function errandsSubtabs(): HTMLElement {
  const subs: readonly ErrandsSub[] = ['list', 'ring', 'settings'];
  return h('div', { class: 'subtabs', role: 'tablist' }, ...subs.map((sub) => h('button', {
    role: 'tab', 'aria-selected': String(errandsSub === sub), 'aria-pressed': String(errandsSub === sub),
    onclick: () => { errandsSub = sub; state.draft = null; state.pending = null; render(); },
  }, t(`home.sub.${sub}` as StringKey))));
}

/** A player's errands on the page: their list (or the form of one), cash-ins, repeating lists, deliverers and ringing. */
function errandParts(book: ErrandBook, player: string): Child[] {
  // a repeating list being written is the page's one task: the rest comes back with Cancel or the save
  if (state.repeat) return [repeatSection(book, player)];
  const list = openListOf(book, player);
  // the list being changed was closed meanwhile (taken back elsewhere, or its last errand confirmed and its prize given)
  const open = state.draft?.editing ?? state.draft?.adding;
  if (open && open !== list?.id) state.draft = null;
  const first = list && state.draft && (state.draft.editing ?? state.draft.adding) === list.id ? (state.draft.previewing ? draftPreview(book, state.draft, list) : draftForm(book, state.draft, list))
    : list ? openList(book, list)
    : state.draft && !state.draft.editing && !state.draft.adding ? (state.draft.previewing ? draftPreview(book, state.draft) : draftForm(book, state.draft))
    : null;
  // the task field above the list, or in its place (ft_Y_17.AC43); a list being written in full has the page to itself
  const field = state.draft || (list && list.errands.length >= MAX_ERRANDS) || list?.block ? null : taskField(book, list, false);
  return [field, first, cashIns(book, player)];
}

/**
 * Block the game (ft_Y_17.AC38): the text laid over the student's screen, the button's words (empty: nothing to press, only
 * the parent unblocks), the press confirmed before or not, and a time after which it ends by itself; shown as the screen
 * will look before it is sent (d286).
 */
function blockSection(player: string, d: BlockDraft): HTMLElement {
  const cancel = () => { blockDraft = null; render(); };
  if (d.previewing) {
    const send = () => {
      void apply((b) => sendList(b, blockList({ id: newListId(), player, text: d.text, button: d.button, confirmed: d.confirmed, ...(d.minutes ? { minutes: d.minutes } : {}) }))).then((ok) => {
        if (ok) blockDraft = null;
        render();
      });
    };
    const button = d.button.trim();
    return h('section', {},
      h('h2', {}, `⛔ ${t('home.block')}`),
      // the student's screen as it will look: the words over it, and the button, or none
      h('div', { class: 'blockPreview' },
        h('p', { class: 'blockText' }, d.text.trim()),
        button && h('span', { class: 'blockButton' }, button)),
      h('p', { class: 'note' }, button ? t(d.confirmed ? 'home.block.freesAtOnce' : 'home.block.waitsForYou') : t('home.block.onlyYou')),
      d.minutes !== null && h('p', { class: 'note' }, `⏱ ${t('home.block.endsAfter', { n: d.minutes })}`),
      h('div', { class: 'bar sticky' },
        h('button', { onclick: () => { d.previewing = false; render(); } }, t('home.new.edit')),
        // red, apart from the main buttons' green, so a block is not sent by a mis-tap for Edit (ergonomics review)
        h('button', { class: 'danger', onclick: send }, t('home.block.send'))));
  }
  const text = h('textarea', { rows: '3', maxlength: String(BLOCK_RULES.text), 'aria-label': t('home.block.text'), placeholder: t('home.block.text') });
  text.value = d.text;
  text.addEventListener('input', () => { d.text = text.value; });
  const button = h('input', { type: 'text', maxlength: String(BLOCK_RULES.button), 'aria-label': t('home.block.button') });
  button.value = d.button;
  button.addEventListener('input', () => { d.button = button.value; });
  // what the button's words decide (the press's choices, the hint) follows once the field is left
  button.addEventListener('change', () => render());
  const hasButton = d.button.trim() !== '';
  return h('section', {},
    h('h2', {}, `⛔ ${t('home.block')}`),
    h('label', { class: 'what' }, t('home.block.text')), text,
    h('label', { class: 'what' }, t('home.block.button')), button,
    h('p', { class: 'note' }, hasButton ? t('home.block.buttonHint') : t('home.block.onlyYou')),
    hasButton && h('div', { class: 'tabs scale' },
      pick(`${d.confirmed ? '' : '✓ '}${t('home.block.waits')}`, !d.confirmed, () => { d.confirmed = false; render(); }),
      pick(`${d.confirmed ? '✓ ' : ''}${t('home.block.preConfirmed')}`, d.confirmed, () => { d.confirmed = true; render(); })),
    h('h3', {}, `⏱ ${t('home.block.time')}`),
    h('div', { class: 'tabs scale even' },
      pick(t('home.block.untilUnblocked'), d.minutes === null, () => { d.minutes = null; render(); }),
      ...BLOCK_TIMES.map((m) => pick(m < 60 ? t('home.offer.minutes', { n: m }) : t('home.block.hours', { n: m / 60 }), d.minutes === m, () => { d.minutes = m; render(); }))),
    h('div', { class: 'bar sticky' },
      h('button', { onclick: cancel }, t('home.cancel')),
      h('button', { class: 'primary', disabled: d.text.trim() === '', onclick: () => { d.previewing = true; render(); } }, t('home.new.preview'))));
}

/**
 * The block folder (ft_Y_17.AC38, AC41): a block on shows as its list (Take back there); another list open says so; else the
 * block is written at once.
 */
function blockParts(book: ErrandBook, player: string): Child[] {
  const list = openListOf(book, player);
  if (list?.block) return [openList(book, list)];
  // the button stands greyed, so the parent sees that a block is made here, with what to do first
  if (list) {
    blockDraft = null;
    return [h('section', {}, h('h2', {}, `⛔ ${t('home.block')}`), h('p', { class: 'note' }, t('home.block.listOpen')),
      h('div', { class: 'bar' }, h('button', { disabled: true }, t('home.block.send'))))];
  }
  blockDraft ??= { text: '', button: t('home.block.buttonDefault'), confirmed: false, minutes: null, previewing: false };
  return [blockSection(player, blockDraft)];
}

/**
 * A block on, for any player, holds the whole game (ft_Y_17.AC44): said on every folder in one thin red line under the
 * players, with whose it is, so a forgotten one is seen wherever the parent is.
 */
function blockedLine(book: ErrandBook): HTMLElement | null {
  const list = gameBlock(book, Date.now());
  const name = list && book.players.find((p) => p.id === list.player)?.name;
  return name === undefined ? null : h('p', { class: 'blocked', role: 'status' }, `⛔ ${t('home.block.on', { name })}`);
}

/** The folder open, under its tab: what it holds for the player picked. */
function folderParts(book: ErrandBook, player: string | null): Child[] {
  // the lesson being taught is nobody's in particular
  const teaching = state.view === 'lessons' ? liveCard({ h }, book) : null;
  if (!player && !(state.view === 'errands' && state.board)) return [teaching, h('p', { class: 'note' }, t('home.noPlayers'))];
  switch (state.view) {
    case 'lessons': {
      const notice = state.notice ? h('p', { class: 'note', role: 'status' }, state.notice) : null;
      const page = { h, render, apply, state: state.lessons, notice };
      // a sheet photo is for the whole family, not one player; at the desk the manager's own piece maker reads sheets
      return [teaching, player && nowCard(page, book, player), player && lessonsSection(page, book, player), !desk && photoSection()];
    }
    case 'delivery': return [offersSection(book, player!)];
    case 'routines': return [repeatSection(book, player!)];
    case 'stats': return [weekBlock(book, player!)];
    case 'block': return blockParts(book, player!);
    case 'errands': {
      // the desk on a wide screen (ft_Y_17.AC45): the subtabs open side by side as columns, nothing behind a subtab
      if (wideDesk()) {
        const list = state.board ? [recordMissing(), ...boardParts(book)] : [recordMissing(), recordWarning(book, player!), ...errandParts(book, player!)];
        const column = (sub: ErrandsSub, ...parts: Child[]) => h('div', { class: `column c-${sub}` },
          h('h2', { class: 'columnHead' }, t(`home.sub.${sub}` as StringKey)), h('div', { class: 'subpage' }, ...parts));
        return [h('div', { class: 'columns' },
          column('list', ...list),
          column('ring', player && ringSection(book, player)),
          column('settings', coinValue(book), shareSection(book)))];
      }
      const sub = errandsSubtabs();
      if (errandsSub === 'ring') return [sub, h('div', { class: 'subpage' }, player && ringSection(book, player))];
      if (errandsSub === 'settings') return [sub, h('div', { class: 'subpage' }, coinValue(book), shareSection(book))];
      const parts = state.board ? [recordMissing(), ...boardParts(book)] : [recordMissing(), recordWarning(book, player!), ...errandParts(book, player!)];
      return [sub, h('div', { class: 'subpage' }, ...parts)];
    }
  }
}

function render(): void {
  const page = document.getElementById('page')!;
  const parts: Child[] = [h('h1', {}, t('home.page')), trouble()];
  if (state.read?.ok) {
    const book = state.read.book;
    // whose phone this is (SEC-09): the power user it was paired for; none for one paired before phones had owners
    const me = whoAmI()?.name;
    if (me) parts.push(h('p', { class: 'note me' }, t(desk ? 'home.me.desk' : 'home.me', { name: me })));
    parts.push(tabs(book), blockedLine(book), views(book));
    parts.push(h('div', { class: `folder f-${state.view}`, role: 'tabpanel' }, ...folderParts(book, state.player)));
  }
  if (state.notice && state.view !== 'lessons') parts.push(h('p', { class: 'note', role: 'status' }, state.notice));
  if (!desk) parts.push(h('p', { class: 'note' }, t('home.plainHttp')));
  // the whole page takes the shade of the folder open (ft_Y_17.AC41)
  document.documentElement.dataset['folder'] = state.view;
  // the desk's own wide layout (ft_Y_17.AC45) hangs on this mark, so a phone never takes it
  if (desk) document.documentElement.dataset['desk'] = '1';
  page.replaceChildren(...parts.filter((p): p is Node | string => p !== null && p !== false));
}

void (desk ? Promise.resolve(null) : takeKey()).then((key) => {
  client = key === null ? createHomeClient({ kind: 'game' }) : createHomeClient({ kind: 'parent', key });
  if (key === null) {
    { const v = stored(VIEW_STORE); state.view = isView(v) ? v : 'errands'; }
    return refresh();
  }
  ownKey = key;
  { const v = stored(VIEW_STORE); state.view = isView(v) ? v : 'errands'; }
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
// the desk's window made wider or narrower: the errands folder changes between columns and subtabs (ft_Y_17.AC45)
if (desk) window.matchMedia(WIDE_DESK).addEventListener('change', () => render());
// the student's ticks show up while the page is open; not while the parent is in the middle of something
const idle = () => mayRefresh([state.draft, quick, editing, state.offer, state.repeat, state.pending, state.photo, sharing, leavingTo, state.lessons.draft, state.lessons.picking, document.hidden], document.activeElement?.tagName);
let read = 0;
setInterval(() => {
  // a lesson being taught turns its step at any time, so its notes are read more often
  const every = state.view === 'lessons' && state.read?.ok && liveShown(state.read.book, Date.now()) ? 1500 : 5000;
  if (Date.now() - read < every || !idle()) return;
  read = Date.now();
  void refresh(idle);
}, 500);
