/**
 * The Lessons part of the phone page (ft_Y_18 step 9): a player's pieces to practise with what still waits for the game,
 * a piece added from the pieces the game offers, a piece's deadline and priority changed, or the piece taken off. Each
 * change shows its result before it is sent (d286), then waits in the home book until the game applies it (ft_Y_18.AC9).
 * AX-3 provisional: the deadline steps by 1 and 7 days and the priority by 1, as on the laptop's piece form (ft_1_26).
 */
import type { ErrandBook, Step } from '../core/errands/errands';
import { askLesson, curriculumRows, dropAsk, waitingAsks, type CurriculumRow, type LessonAsk } from '../core/errands/lessons';
import { liveShown, type LiveNotes } from '../core/errands/liveNotes';
import { nowShown } from '../core/errands/nowPlaying';
import { printedSpan } from '../core/errands/printedBars';
import { t, type StringKey } from '../core/text/strings';
import { sharePercent } from '../core/text/sharePercent';

/** A new piece is due in two weeks with priority 5, as on the laptop (`NEW_PIECE_DAYS`, `NEW_PIECE_PRIORITY` in ft_1_26). */
export const NEW_DAYS = 14;
export const NEW_PRIORITY = 5;

/** The piece being added or changed: shown with its result until Send; `removing` asks before taking it off. */
export interface LessonDraft {
  piece: string;
  title: string;
  deadline: string;
  priority: number;
  isNew: boolean;
  removing: boolean;
}

/** Choosing a piece to add, or (`helper`) one to send a helper for: the words typed to narrow the list. */
export interface Picking { filter: string; helper?: boolean }

/** The teacher's helper being made (ft_1_55): the marked bars (from 1), the hand, the clean plays and the days. */
export interface HelperDraft {
  piece: string;
  title: string;
  bars: number;
  /** What the staff prints at the piece's first bar: 0 for a pick-up. */
  first: 0 | 1;
  from: number | null;
  to: number | null;
  hand: 'left' | 'right' | null;
  plays: number;
  days: number;
}

export interface LessonState { draft: LessonDraft | null; picking: Picking | null; helper?: HelperDraft | null }

/** Marked bars 2 to 4, as on the laptop (`HELPER_RULES`); the phone asks, the game checks. */
const HELPER_BARS = { min: 2, max: 4 };
const HELPER_PLAYS = { min: 1, max: 10, start: 3 };
const HELPER_DAYS = { min: 1, max: 14, start: 7 };

type Child = Node | string | null | false;
export interface LessonsPage {
  h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Record<string, unknown>, ...children: Child[]): HTMLElementTagNameMap[K];
  render(): void;
  apply(rule: (book: ErrandBook) => Step): Promise<boolean>;
  state: LessonState;
  /** What became of the last change, shown by the pieces rather than at the page's foot. */
  notice?: HTMLElement | null;
}

/** Today on the phone's own clock, as `YYYY-MM-DD`. */
export function today(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** `day` moved by `days`, never before `floor`. */
export function moveDay(day: string, days: number, floor: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const moved = new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
  return moved < floor ? floor : moved;
}

/** Whole days from `from` to `to`. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** A new ask's id: `a-` and 12 random hex digits. */
function newAskId(): string {
  return `a-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

const lang = () => document.documentElement.lang;
const shortDate = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString(lang(), { weekday: 'short', day: 'numeric', month: 'short' });

function meter(page: LessonsPage, level: number | null, expected: number | null): HTMLElement {
  const fill = page.h('span', { class: 'fill' });
  fill.style.width = `${level ?? 0}%`;
  const parts: Node[] = [fill];
  if (expected !== null) {
    const tick = page.h('span', { class: 'tick' });
    tick.style.left = `${Math.min(100, expected)}%`;
    parts.push(tick);
  }
  return page.h('span', { class: 'meter', 'aria-hidden': 'true' }, ...parts);
}

/** A row's facts in one line: due, priority, level of expected. */
function facts(row: Pick<CurriculumRow, 'deadline' | 'priority' | 'level' | 'expected'>): string {
  const parts = [t('home.lessons.due', { date: shortDate(row.deadline) })];
  if (row.priority !== undefined) parts.push(t('home.lessons.priority', { priority: row.priority }));
  if (row.expected !== null) parts.push(row.level === null ? t('home.lessons.unrated', { expected: row.expected }) : t('home.lessons.level', { level: row.level, expected: row.expected }));
  return parts.join(' · ');
}

function pieceRow(page: LessonsPage, row: CurriculumRow): HTMLElement {
  const { h } = page;
  const waiting = row.waiting && h('span', { class: 'waiting' }, `⏳ ${t(row.waiting === 'remove' ? 'home.lessons.waitingRemove' : 'home.lessons.waiting')}`);
  const body: Child[] = [
    h('span', { class: row.waiting === 'remove' ? 'words gone' : 'words' }, row.title),
    meter(page, row.level, row.expected),
    h('span', { class: 'what' }, facts(row)),
    waiting ?? null,
  ];
  // a line an older game wrote has no piece id: it cannot be changed from here; one waiting to come off is left alone
  if (row.piece === undefined || row.waiting === 'remove') return h('div', { class: 'piece' }, ...body);
  const piece = row.piece;
  return h('button', {
    class: 'piece tap', 'aria-label': t('home.lessons.change', { title: row.title }),
    onclick: () => {
      page.state.picking = null;
      page.state.draft = { piece, title: row.title, deadline: row.deadline, priority: row.priority ?? NEW_PRIORITY, isNew: false, removing: false };
      page.render();
    },
  }, ...body, h('span', { class: 'chev', 'aria-hidden': 'true' }, `${t('home.lessons.edit')} ›`));
}

function refusedRow(page: LessonsPage, ask: LessonAsk, book: ErrandBook): HTMLElement {
  const title = book.pieces?.find((p) => p.id === ask.piece)?.title ?? book.weeks?.flatMap((w) => w.pieces).find((p) => p.piece === ask.piece)?.title ?? ask.piece;
  return page.h('div', { class: 'ask' },
    page.h('p', { class: 'mismatch' }, `✕ ${t(ask.kind === 'remove' ? 'home.lessons.notRemoved' : ask.kind === 'helper' || ask.kind === 'again' ? 'home.helper.notSent' : 'home.lessons.notGiven', { title })}`),
    page.h('p', {}, t(`home.lessons.refused.${ask.refused ?? 'failed'}` as StringKey)),
    page.h('div', { class: 'bar' }, page.h('button', { onclick: () => void page.apply((b) => dropAsk(b, ask.id)) }, t('home.lessons.ok'))));
}

function picker(page: LessonsPage, book: ErrandBook, player: string, picking: Picking): HTMLElement {
  const { h } = page;
  const taken = new Set(curriculumRows(book, player).flatMap((r) => (r.piece ? [r.piece] : [])));
  const input = h('input', { type: 'search', value: picking.filter, placeholder: t('home.lessons.find'), 'aria-label': t('home.lessons.find'), maxlength: '40' });
  input.addEventListener('input', () => {
    picking.filter = input.value;
    const list = document.getElementById('choices');
    if (list) list.replaceWith(choices());
  });
  const choices = () => {
    const now = (book.pieces ?? []).filter((p) => (picking.helper ? p.bars !== undefined && p.bars >= HELPER_BARS.min : !taken.has(p.id)) && (!picking.filter.trim() || p.title.toLocaleLowerCase().includes(picking.filter.trim().toLocaleLowerCase())));
    return h('div', { id: 'choices', class: 'choices' }, ...(now.length === 0
      ? [h('p', { class: 'note' }, t('home.lessons.noMatch'))]
      : now.map((p) => h('button', {
        onclick: () => {
          page.state.picking = null;
          if (picking.helper) page.state.helper = { piece: p.id, title: p.title, bars: p.bars ?? 0, first: p.first ?? 1, from: null, to: null, hand: null, plays: HELPER_PLAYS.start, days: HELPER_DAYS.start };
          else page.state.draft = { piece: p.id, title: p.title, deadline: moveDay(today(), NEW_DAYS, today()), priority: NEW_PRIORITY, isNew: true, removing: false };
          page.render();
        },
      }, p.title))));
  };
  // Cancel in the head, always in reach above the list (d293)
  return h('section', { class: 'card', id: 'lesson' },
    h('div', { class: 'head' }, h('h2', {}, t('home.lessons.pick')), h('button', { onclick: () => { page.state.picking = null; page.render(); } }, t('home.cancel'))),
    (book.pieces ?? []).length === 0 ? h('p', { class: 'note' }, t('home.lessons.noPieces')) : input,
    choices());
}

/** The phone's own calendar for a day further away; a day before today is taken as today. */
function dateInput(page: LessonsPage, draft: LessonDraft, floor: string): HTMLElement {
  const input = page.h('input', { type: 'date', value: draft.deadline, min: floor, 'aria-label': t('home.lessons.dueLabel') });
  input.addEventListener('change', () => {
    if (/^\d{4}-\d{2}-\d{2}$/u.test(input.value)) draft.deadline = input.value < floor ? floor : input.value;
    page.render();
  });
  return page.h('label', { class: 'pickDay' }, t('home.lessons.pickDay'), input);
}

/** A tap on bar `n` of the helper: the first, then the last; a third tap starts again. The span is kept to 2 to 4 bars. */
export function markBar(draft: Pick<HelperDraft, 'from' | 'to'>, n: number): void {
  if (draft.from === null || draft.to !== null) { draft.from = n; draft.to = null; return; }
  const [a, b] = n < draft.from ? [n, draft.from] : [draft.from, n];
  if (b - a + 1 > HELPER_BARS.max) { draft.from = n; return; }
  draft.from = a;
  draft.to = b;
}

/** What the staff prints at the first bar of `piece`: 0 for a pick-up. */
export const firstOf = (book: ErrandBook, piece: string): 0 | 1 => book.pieces?.find((p) => p.id === piece)?.first ?? 1;

/** A bar button whose number needs a word: the pick-up, printed 0. */
export const barName = (printed: number): { 'aria-label'?: string } => (printed === 0 ? { 'aria-label': t('home.bars.pickup') } : {});

/** The ask as symbols, as the game shows it (`helperMark`): the bars, the hand, a slot for each play to make. */
function helperLine(draft: HelperDraft): string {
  const hand = draft.hand === null ? '' : draft.hand === 'left' ? ' L' : ' R';
  const { from, to } = printedSpan({ from: draft.from!, to: draft.to! }, draft.first);
  return `♪${from}-${to}${hand}  ${Array.from({ length: draft.plays }, () => '_').join(' ')}`;
}

function helperCard(page: LessonsPage, book: ErrandBook, player: string, draft: HelperDraft): HTMLElement {
  const { h } = page;
  const name = book.players.find((p) => p.id === player)?.name ?? '';
  const whole = draft.from !== null && draft.to !== null && draft.to - draft.from + 1 >= HELPER_BARS.min;
  const cancel = () => { page.state.helper = null; page.render(); };
  const stepper = (key: 'plays' | 'days', range: { min: number; max: number }, label: string) => h('div', { class: 'row' },
    h('span', { class: 'stepper' },
      h('button', { 'aria-label': '−', disabled: draft[key] <= range.min, onclick: () => { draft[key] -= 1; page.render(); } }, '−'),
      h('output', {}, String(draft[key])),
      h('button', { 'aria-label': '+', disabled: draft[key] >= range.max, onclick: () => { draft[key] += 1; page.render(); } }, '+')),
    h('span', { class: 'what' }, label));
  const hand = (value: 'left' | 'right' | null, label: string) => h('button', { 'aria-pressed': String(draft.hand === value), onclick: () => { draft.hand = value; page.render(); } }, label);
  const send = () => {
    if (!whole) return;
    const ask: LessonAsk = { id: newAskId(), player, piece: draft.piece, kind: 'helper', from: draft.from!, to: draft.to!, ...(draft.hand === null ? {} : { hand: draft.hand }), plays: draft.plays, days: draft.days, sent: Date.now() };
    void page.apply((b) => askLesson(b, ask)).then((ok) => {
      if (ok) page.state.helper = null;
      page.render();
    });
  };
  return h('section', { class: 'card', id: 'lesson' },
    h('h2', {}, `♪ ${draft.title}`),
    h('p', { class: 'what' }, t('home.helper.hint')),
    h('div', { class: 'bars' }, ...Array.from({ length: draft.bars }, (_, i) => i + 1).map((n) => h('button', {
      ...barName(n - 1 + draft.first),
      'aria-pressed': String(draft.from !== null && n >= draft.from && n <= (draft.to ?? draft.from)),
      onclick: () => { markBar(draft, n); page.render(); },
    }, String(n - 1 + draft.first)))),
    draft.first === 0 && h('p', { class: 'what' }, t('home.bars.pickup')),
    h('div', { class: 'row scale' }, hand(null, t('home.helper.both')), hand('right', t('home.helper.right')), hand('left', t('home.helper.left'))),
    stepper('plays', HELPER_PLAYS, t('home.helper.plays')),
    stepper('days', HELPER_DAYS, t('home.helper.days')),
    // d286: the note as the game will hold it, before it is sent
    whole && h('div', { class: 'preview' }, h('p', { class: 'what' }, t('home.helper.preview', { name })), h('p', { class: 'big' }, helperLine(draft)), h('p', { class: 'what' }, t('home.helper.rules'))),
    // Cancel beside Send at the thumb's end, as on the lesson form (d293)
    h('div', { class: 'bar sticky' }, h('button', { onclick: cancel }, t('home.cancel')), h('button', { class: 'primary wide', disabled: !whole, onclick: send }, t('home.lessons.send'))));
}

function form(page: LessonsPage, book: ErrandBook, player: string, draft: LessonDraft): HTMLElement {
  const { h } = page;
  const name = book.players.find((p) => p.id === player)?.name ?? '';
  const floor = today();
  const step = (days: number) => h('button', {
    'aria-label': t('home.lessons.days', { days: days > 0 ? `+${days}` : `−${-days}` }),
    disabled: days < 0 && draft.deadline <= floor,
    onclick: () => { draft.deadline = moveDay(draft.deadline, days, floor); page.render(); },
  }, days > 0 ? `+${days}` : `−${-days}`);
  const prio = (by: number) => h('button', {
    'aria-label': by > 0 ? '+' : '−', disabled: by < 0 ? draft.priority <= 1 : draft.priority >= 10,
    onclick: () => { draft.priority = Math.min(10, Math.max(1, draft.priority + by)); page.render(); },
  }, by > 0 ? '+' : '−');
  const away = daysBetween(floor, draft.deadline);
  const cancel = () => { page.state.draft = null; page.render(); };
  const send = (ask: LessonAsk) => void page.apply((b) => askLesson(b, ask)).then((ok) => {
    if (ok) page.state.draft = null;
    page.render();
  });
  if (draft.removing) {
    return h('section', { class: 'card ask', id: 'lesson' },
      h('p', {}, t('home.lessons.removeAsk', { title: draft.title, name })),
      h('div', { class: 'bar' },
        h('button', { onclick: () => { draft.removing = false; page.render(); } }, t('home.lessons.keep')),
        h('button', { class: 'danger', onclick: () => send({ id: newAskId(), player, piece: draft.piece, kind: 'remove', sent: Date.now() }) }, t('home.lessons.remove'))));
  }
  return h('section', { class: 'card', id: 'lesson' },
    h('h2', {}, draft.title),
    h('label', {}, t('home.lessons.dueLabel')),
    h('p', { class: 'big' }, shortDate(draft.deadline), ' ', h('span', { class: 'what' }, t('home.lessons.inDays', { days: away }))),
    h('div', { class: 'row scale' }, step(-7), step(-1), step(1), step(7)),
    dateInput(page, draft, floor),
    h('label', {}, t('home.lessons.priorityLabel')),
    h('div', { class: 'row' }, h('span', { class: 'stepper' }, prio(-1), h('output', {}, String(draft.priority)), prio(1)), h('span', { class: 'what' }, t('home.lessons.priorityNote'))),
    // d286: the line as the game will hold it, before it is sent
    h('div', { class: 'preview' },
      h('p', { class: 'what' }, t(draft.isNew ? 'home.lessons.previewNew' : 'home.lessons.previewChange', { name })),
      h('p', {}, h('b', {}, draft.title), ' · ', t('home.lessons.due', { date: shortDate(draft.deadline) }), ' · ', t('home.lessons.priority', { priority: draft.priority })),
      draft.isNew && h('p', { class: 'what' }, `☎ ${t('home.lessons.rings')}`)),
    !draft.isNew && h('div', { class: 'bar' }, h('button', { class: 'danger', onclick: () => { draft.removing = true; page.render(); } }, t('home.lessons.remove'))),
    h('div', { class: 'bar sticky' },
      h('button', { onclick: cancel }, t('home.cancel')),
      h('button', {
        class: 'primary wide',
        onclick: () => send({ id: newAskId(), player, piece: draft.piece, kind: 'set', deadline: draft.deadline, priority: draft.priority, sent: Date.now() }),
      }, t('home.lessons.send'))));
}

/**
 * Playing now (ft_Y_18 step 10): the piece, the mode, the minutes since it started and the notes right first try, while the
 * game writes it; after that the last play with its time. Nothing before the first play this build wrote.
 */
export function nowCard(page: LessonsPage, book: ErrandBook, player: string, phoneMs = Date.now()): HTMLElement | null {
  const now = book.now?.find((n) => n.player === player);
  if (!now) return null;
  const { h } = page;
  const live = nowShown(now, phoneMs) === 'live';
  const minutes = Math.max(0, Math.round((now.at - now.since) / 60_000));
  const share = now.notes > 0 ? sharePercent(now.firstTry / now.notes) : null;
  const numbers = [
    t(now.mode === 'tempo' ? 'home.now.tempo' : 'home.now.wait'),
    t('home.now.minutes', { minutes }),
    ...(share === null ? [] : [t('home.now.right', { right: now.firstTry, notes: now.notes, share })]),
  ].join(' · ');
  const when = new Date(now.at).toLocaleString(lang(), { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  return h('section', { class: live ? 'now card live' : 'now card' },
    h('p', { class: 'what' }, live ? `▶ ${t('home.now.live')}` : t('home.now.last', { when })),
    h('p', { class: 'words' }, now.title),
    h('p', {}, numbers));
}

/** The lesson being taught (ft_1_43 rule 7): the teacher's notes of this step, and of the next one small; null while none is. */
export function liveCard({ h }: Pick<LessonsPage, 'h'>, book: ErrandBook, phoneMs = Date.now()): HTMLElement | null {
  const live = liveShown(book, phoneMs);
  if (!live) return null;
  const notes = (step: NonNullable<LiveNotes['now']>) => (step.notes.length > 0 ? step.notes.map((text) => h('p', { class: 'teacherNote' }, text)) : [h('p', { class: 'note' }, t('studio.live.noNotes'))]);
  return h('section', { class: 'now card live teaching' },
    h('p', { class: 'what' }, `🎓 ${live.lesson} · ${Math.min(live.step, live.of)}/${live.of}`),
    ...(live.now ? [h('p', { class: 'words' }, live.now.title), ...notes(live.now)] : [h('p', { class: 'words' }, `✓ ${t('studio.live.done')}`)]),
    live.next && h('div', { class: 'thenStep' }, h('p', {}, `${t('studio.live.then')}: ${live.next.title}`), ...(live.next.notes.length > 0 ? notes(live.next) : [])));
}

/** The helpers of a player as the game last wrote them: ticks to earn, and for one gone home a button that sends it again. */
function helpersList(page: LessonsPage, book: ErrandBook, player: string): HTMLElement | null {
  const { h } = page;
  const items = book.weeks?.find((w) => w.player === player)?.helpers ?? [];
  const again = waitingAsks(book).filter((a) => a.player === player && a.kind === 'again');
  if (items.length === 0) return null;
  return h('section', { class: 'helpers' }, h('h2', {}, t('home.helper.list')), ...items.map((it) => {
    const hand = it.hand === undefined ? '' : it.hand === 'left' ? ' L' : ' R';
    const ticks = Array.from({ length: it.plays }, (_, i) => (i < it.clean ? '✓' : '_')).join(' ');
    const bars = printedSpan(it, firstOf(book, it.piece));
    const waiting = again.some((a) => a.node === it.id);
    return h('div', { class: 'piece' },
      h('span', { class: 'words' }, it.title, ` ♪${bars.from}-${bars.to}${hand}`),
      h('span', { class: 'what' }, `${ticks} · ${t(`home.helper.state.${it.state}` as StringKey, { date: shortDate(it.due) })}`),
      it.state === 'home' && (waiting
        ? h('span', { class: 'waiting' }, `⏳ ${t('home.helper.againWaiting')}`)
        : h('button', {
          class: 'wide',
          onclick: () => void page.apply((b) => askLesson(b, { id: newAskId(), player, piece: it.piece, kind: 'again', node: it.id, sent: Date.now() })).then(() => page.render()),
        }, `${t('home.helper.again')} ↻`)));
  }));
}

/** The Lessons part for one player: their pieces, what the game refused, and adding or changing one. */
export function lessonsSection(page: LessonsPage, book: ErrandBook, player: string): HTMLElement {
  const { h, state } = page;
  const rows = curriculumRows(book, player);
  const refused = (book.asks ?? []).filter((a) => a.player === player && a.refused !== undefined);
  const waitingHelpers = waitingAsks(book).filter((a) => a.player === player && a.kind === 'helper');
  const parts: Child[] = [h('h2', {}, t('home.lessons.pieces'))];
  parts.push(...refused.map((a) => refusedRow(page, a, book)));
  const editing = state.draft && !state.draft.isNew ? state.draft : null;
  if (state.helper) parts.push(helperCard(page, book, player, state.helper));
  else if (state.draft?.isNew) parts.push(form(page, book, player, state.draft));
  else if (state.picking) parts.push(picker(page, book, player, state.picking));
  else if (!editing) {
    parts.push(h('div', { class: 'bar' },
      h('button', { class: 'primary', onclick: () => { state.picking = { filter: '' }; page.render(); } }, `+ ${t('home.lessons.add')}`),
      h('button', { onclick: () => { state.picking = { filter: '', helper: true }; page.render(); } }, `♪ ${t('home.helper.button')}`)));
  }
  parts.push(...waitingHelpers.map((a) => h('p', { class: 'what' }, `⏳ ${t('home.helper.waiting', { title: book.pieces?.find((p) => p.id === a.piece)?.title ?? a.piece, ...printedSpan({ from: a.from!, to: a.to! }, firstOf(book, a.piece)) })}`)));
  if (page.notice) parts.push(page.notice);
  if (rows.length === 0) parts.push(h('p', { class: 'note' }, t('home.week.noPieces')));
  else parts.push(h('p', { class: 'note' }, t('home.lessons.scale')));
  // a piece being changed opens under its own line, where the thumb already is (d293)
  for (const r of rows) parts.push(editing && r.piece === editing.piece ? form(page, book, player, editing) : pieceRow(page, r));
  parts.push(helpersList(page, book, player));
  return h('section', { class: 'lessons' }, ...parts);
}
