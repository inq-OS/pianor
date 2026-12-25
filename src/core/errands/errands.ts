/**
 * Errands from home (ft_Y_17, d313): a parent's list of real-life errands, the states each errand goes through, the carrier who
 * brings the list, the prize a finished list pays, cash-in requests and the history of errand coins. The game and the parent's
 * page both change the book only through these rules; the local servers only store it (`homeFile.ts`). Errands never give XP
 * and touch nothing in play (AX-0, d098). Pure.
 * AX-3 provisional: at most 8 errands a list and 6 steps an errand, one open list per player, an errand coin worth 50 cents
 * by default, a tick waiting for the parent unless the parent lets it count at once.
 */
import { z } from 'zod';
import { MAX_WEEKS, weekSchema } from './week.ts';
import { lessonAsksSchema, pieceChoicesSchema } from './lessons.ts';
import { nowListSchema } from './nowPlaying.ts';
import { liveNotesSchema } from './liveNotes.ts';
import { idSchema } from '../contracts.ts';
import { goalReached, snippetAfterLap, snippetProgressSchema, snippetSchema, startProgress, type Snippet } from './snippet.ts';

export const MAX_ERRANDS = 8;
/** At most this many steps an errand is split into (ft_Y_17.AC23). AX-3 provisional. */
export const MAX_STEPS = 6;
/** At most this many lines a list (an errand and each of its steps a line), so the student's sheet fits the screen. AX-3 provisional. */
export const MAX_LINES = 12;
/** Whether errands with their steps fit one list: what is kept to be sent later (a repeating list, an offer, a task on the board) must, or it would never come. */
export const fitsList = (errands: readonly { readonly steps?: readonly unknown[] }[]): boolean => errands.reduce((n, e) => n + 1 + (e.steps?.length ?? 0), 0) <= MAX_LINES;
/** The pictures a parent picks an errand by, the treats a token stands for, and the custom visitors (ids of the painter's pictures). */
export const ERRAND_PICTURES = ['bed', 'dishes', 'teeth', 'tidy-room', 'trash', 'homework', 'pet', 'shoes', 'laundry', 'clothes', 'table', 'plants', 'other'] as const;
/** The picture of a snippet mission (ft_Y_21): sent from the teacher's screen on the laptop, never picked on the parent's page. */
export const SNIPPET_PICTURE = 'snippet';
export const TOKENS = ['movie-cassette', 'ice-cream', 'ticket', 'pizza'] as const;
export const VISITORS = ['cinema-operator', 'ice-cream-seller', 'pizza-courier'] as const;
export const DEFAULT_COIN_CENTS = 50;
/** The values the parent picks an errand coin's worth from, in cents (the parent's page offers only these). */
export const COIN_PRESETS = [50, 100, 150, 200] as const;
/**
 * Ready lines the parent picks at the moment of a reminder or a send-back, beside the line written with the list (string
 * keys `errands.ready.<id>`, said by the carrier in the game's language). AX-3 provisional.
 */
export const READY_LINES = ['not-yet', 'today', 'help'] as const;
export type ReadyLine = (typeof READY_LINES)[number];

/** Text the parent typed: shown as text only, never as markup (Security in the feature file); no control characters. */
function parentText(max: number) {
  return z.string().min(1).max(max).refine((text) => ![...text].some((c) => c.charCodeAt(0) < 0x20 || c.charCodeAt(0) === 0x7f), 'no control characters');
}

/** The power user who set an item (ft_Y_17.AC28): their profile id and name, as their phone or the desk says. */
export const setBySchema = z.strictObject({ owner: z.string().min(1).max(64), name: parentText(40) });
export type SetBy = z.infer<typeof setBySchema>;

/** The student ticks (and may untick), the parent confirms (sealed) or sends back (open again). */
export const errandStateSchema = z.enum(['open', 'ticked', 'confirmed', 'sent-back']);
export type ErrandState = z.infer<typeof errandStateSchema>;

/**
 * Who may tick an errand or a step (ft_Y_17.AC22), the parent's pick: `ask` the student's tick waits for the parent (shown
 * as a question until confirmed; the default, kept as no field), `free` the tick counts at once, `locked` the student
 * cannot tick it until the parent allows it.
 */
export const TICK_RULES = ['ask', 'free', 'locked'] as const;
export type TickRule = (typeof TICK_RULES)[number];
const storedTickSchema = z.enum(['free', 'locked']);

/** One step of an errand split into steps (ft_Y_17.AC23): the student ticks the steps, the errand follows them. */
export const errandStepSchema = z.strictObject({
  /** `p1`, `p2`, ... in the errand's order. */
  id: idSchema,
  words: parentText(60),
  state: errandStateSchema,
  tick: z.exactOptional(storedTickSchema),
});
export type ErrandStep = z.infer<typeof errandStepSchema>;

/** An errand's state from its steps: done when all are, sent back when one is, ticked when all wait or are done, else open. */
export function stepsState(steps: readonly Pick<ErrandStep, 'state'>[]): ErrandState {
  if (steps.every((s) => s.state === 'confirmed')) return 'confirmed';
  if (steps.some((s) => s.state === 'sent-back')) return 'sent-back';
  return steps.every((s) => s.state === 'ticked' || s.state === 'confirmed') ? 'ticked' : 'open';
}

/** How many colours repeating lists take turns in (ft_Y_17.AC31): a list's mark on the clock and its errands share one. */
export const REPEAT_COLOURS = 6;
/** The colour of an open task from the whiteboard (ft_Y_17.AC40), right after the repeating lists' colours (a test holds it so): its errands keep it once claimed. */
export const BOARD_COLOUR = 6;
const colourSchema = z.int().min(0).max(BOARD_COLOUR);

export const errandSchema = z.strictObject({
  /** `e1`, `e2`, ... in the list's order. */
  id: idSchema,
  /** The errand's picture, attached by the parent or none (the painter draws them; TODO(painter) in ft_Y_17); `snippet` for a snippet mission. */
  picture: z.exactOptional(z.enum([...ERRAND_PICTURES, SNIPPET_PICTURE])),
  words: parentText(60),
  /** The follow-up line the carrier says once after a send-back; a plain default when the parent wrote none. */
  line: z.exactOptional(parentText(120)),
  state: errandStateSchema,
  /** Sent back or reminded, and the carrier has not yet come with the line. */
  lineOwed: z.boolean(),
  /** The ready line the parent picked for the owed line, said instead of the written one; none means the written one. */
  ready: z.exactOptional(z.enum(READY_LINES)),
  /** A snippet mission (ft_Y_21): the bars and the goal, and where the student is; only under the snippet picture. */
  snippet: z.exactOptional(snippetSchema),
  progress: z.exactOptional(snippetProgressSchema),
  /** Who may tick it (none: `ask`); an errand split into steps has none of its own, each step has its own. */
  tick: z.exactOptional(storedTickSchema),
  /** The steps it is split into (ft_Y_17.AC23); its state then follows theirs (`stepsState`). */
  steps: z.exactOptional(z.array(errandStepSchema).min(1).max(MAX_STEPS)),
  /** Who set it (ft_Y_17.AC28); none for one set before stamps or by the game. A change keeps it. */
  by: z.exactOptional(setBySchema),
  /** The colour of the repeating list it came from (ft_Y_17.AC31), matching that list's mark on the desk's clock. */
  colour: z.exactOptional(colourSchema),
}).refine((e) => (e.picture === SNIPPET_PICTURE) === (e.snippet !== undefined) && (e.snippet !== undefined) === (e.progress !== undefined), 'a snippet has its picture and its progress')
  .refine((e) => !e.steps || (e.snippet === undefined && e.tick === undefined && e.state === stepsState(e.steps)), 'an errand of steps is no snippet, has no rule of its own and follows its steps');
export type Errand = z.infer<typeof errandSchema>;

/** Who brings the list, its follow-ups and its prize: Kiur, a wanderer (ft_1_37), or a custom visitor drawn for a treat. */
export const carrierSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('kiur') }),
  z.strictObject({ kind: z.literal('wanderer'), id: idSchema }),
  z.strictObject({ kind: z.literal('visitor'), id: z.enum(VISITORS) }),
]);
export type Carrier = z.infer<typeof carrierSchema>;

/** Game coins pile up in the purse (no shop yet); errand coins the parent trades for money; a token for a real-life treat. */
export const prizeSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('game-coins'), count: z.int().min(1).max(99) }),
  z.strictObject({ kind: z.literal('errand-coins'), count: z.int().min(1).max(99) }),
  z.strictObject({ kind: z.literal('token'), token: z.enum(TOKENS), words: z.exactOptional(parentText(60)) }),
  /** No prize: a list of the student's own duties (the parent's choice). */
  z.strictObject({ kind: z.literal('none') }),
]);
export type Prize = z.infer<typeof prizeSchema>;

/**
 * sent: the carrier waits in the doorway; delivered: in the backpack; complete: all confirmed, the prize owed; prized: closed;
 * withdrawn: taken back by the parent before it was complete (closed, nothing granted).
 */
export const listStateSchema = z.enum(['sent', 'delivered', 'complete', 'prized', 'withdrawn']);

/**
 * The time a deliverer's list runs (ft_Y_17.AC26): from `start` (ms since 1970) `minutes`, then `grace.count` periods of
 * `grace.minutes` each; over, with `autoReject` it closes by itself, else it waits for the parent.
 */
export const clockSchema = z.strictObject({
  start: z.int().min(0),
  minutes: z.int().min(1).max(1440),
  grace: z.exactOptional(z.strictObject({ count: z.int().min(1).max(5), minutes: z.int().min(1).max(120) })),
  autoReject: z.exactOptional(z.literal(true)),
});

/** When a clock is over, its grace too (ms since 1970). */
export const clockEnds = ({ start, minutes, grace }: z.infer<typeof clockSchema>): number => start + (minutes + (grace ? grace.count * grace.minutes : 0)) * 60_000;

export const errandListSchema = z.strictObject({
  id: idSchema,
  /** The player's profile id. */
  player: z.string().min(1).max(64),
  carrier: carrierSchema,
  prize: prizeSchema,
  errands: z.array(errandSchema).min(1).max(MAX_ERRANDS).refine(fitsList, 'at most MAX_LINES lines'),
  state: listStateSchema,
  /** A deliverer's list the student called may run on a clock (ft_Y_17.AC26). */
  clock: z.exactOptional(clockSchema),
  /** The parent's pick for this list: once delivered, it is all the student's screen shows until every errand is ticked or confirmed. */
  takeover: z.exactOptional(z.literal(true)),
  /** A shared task sent to several players at once: the prize is handed over only when every list of the group is complete. */
  group: z.exactOptional(idSchema),
  /**
   * The game blocked (ft_Y_17.AC38): the list's one errand is the text laid over the screen, `button` the words on the button
   * the student presses (none: nothing to press, only the parent unblocks). It holds the screen until it is confirmed.
   */
  block: z.exactOptional(z.strictObject({ button: z.exactOptional(parentText(24)) })),
  /** The whiteboard task it was claimed from (ft_Y_17.AC40): taken back, the task goes back on the board. */
  board: z.exactOptional(idSchema),
  /** The highest errand number this list ever gave, once one was removed, so a new errand never takes a removed one's id (ft_Y_17.AC39). */
  lastId: z.exactOptional(z.number().int().nonnegative().max(100_000)),
});
export type ErrandList = z.infer<typeof errandListSchema>;

export const cashInSchema = z.strictObject({
  id: idSchema,
  player: z.string().min(1).max(64),
  item: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('errand-coins'), count: z.int().min(1).max(999) }),
    z.strictObject({ kind: z.literal('token'), list: idSchema }),
  ]),
  state: z.enum(['asked', 'paid']),
  /** Paid before older asks of the player: the coins left for those, which it went past (ft_Y_17.AC17). None: it had the oldest. */
  past: z.exactOptional(z.int().min(1)),
});
export type CashIn = z.infer<typeof cashInSchema>;

/** One line of the errand-coin history: coins granted by a list's prize or paid out by a cash-in, with the running balance. */
export const historyEntrySchema = z.strictObject({
  kind: z.enum(['granted', 'paid']),
  player: z.string().min(1).max(64),
  ref: idSchema,
  coins: z.int().min(1),
  balance: z.int(),
  /** A grant: what one coin was worth the day it was earned, in cents (a coin is cashed at it). None in a grant written before. */
  cents: z.exactOptional(z.int().min(1).max(100_000)),
});
export type HistoryEntry = z.infer<typeof historyEntrySchema>;

/**
 * The phones' own record of errand coins (SEC-12 in docs/home-network-security.md): what a parent's phone made owed (a list it
 * completed whose prize is errand coins) and paid (a cash-in it marked paid). It is signed with a key only the phones hold
 * (`src/io/home/ledgerSeal.ts`), so the laptop can keep it but not change it; `ledger.ts` compares the history with it.
 */
export const ledgerEntrySchema = z.strictObject({
  kind: z.enum(['granted', 'paid']),
  player: z.string().min(1).max(64),
  ref: idSchema,
  coins: z.int().min(1),
  /** A grant: what one coin of it is worth, as the history line will say (the coin value set by a phone). */
  cents: z.exactOptional(z.int().min(1).max(100_000)),
});
export type LedgerEntry = z.infer<typeof ledgerEntrySchema>;
export const ledgerSchema = z.strictObject({
  /** Raised on every change, so a phone that saw a later record notices an older one put back. */
  seq: z.int().min(1),
  entries: z.array(ledgerEntrySchema).max(100_000),
  mac: z.string().regex(/^[0-9a-f]{64}$/u, 'mac is 64 lowercase hex digits'),
});
export type Ledger = z.infer<typeof ledgerSchema>;

/** `power`: a power user (ft_Y_20), who never sees the whiteboard's open tasks (ft_Y_17.AC40). */
export const playerSchema = z.strictObject({ id: z.string().min(1).max(64), name: z.string().min(1).max(40), power: z.exactOptional(z.literal(true)) });
export type Player = z.infer<typeof playerSchema>;

/** At most this many errands kept for later lists. AX-3 provisional. */
export const MAX_SAVED = 16;

/** An errand the parent saved to pick again for a later list: shown on the page as one more tile. */
export const savedErrandSchema = z.strictObject({
  /** `s1`, `s2`, ... */
  id: idSchema,
  picture: z.exactOptional(z.enum(ERRAND_PICTURES)),
  words: parentText(60),
  line: z.exactOptional(parentText(120)),
});
export type SavedErrand = z.infer<typeof savedErrandSchema>;

/** An errand of a deliverer's offer, kept as the parent wrote it: it becomes an errand of the list when the student calls. */
export const offerErrandSchema = z.strictObject({
  picture: z.exactOptional(z.enum(ERRAND_PICTURES)),
  words: parentText(60),
  line: z.exactOptional(parentText(120)),
  tick: z.exactOptional(storedTickSchema),
  steps: z.exactOptional(z.array(z.strictObject({ words: parentText(60), tick: z.exactOptional(storedTickSchema) })).min(1).max(MAX_STEPS)),
});

/**
 * A deliverer the parent made available to a player (ft_Y_17.AC25): its errands are the treat's price, and its time limit,
 * grace and auto-reject go with the list the student calls.
 */
export const offerSchema = z.strictObject({
  player: z.string().min(1).max(64),
  deliverer: z.enum(VISITORS),
  errands: z.array(offerErrandSchema).min(1).max(MAX_ERRANDS),
  minutes: z.exactOptional(clockSchema.shape.minutes),
  grace: z.exactOptional(clockSchema.shape.grace.unwrap()),
  autoReject: z.exactOptional(z.literal(true)),
  /** Who offered it (ft_Y_17.AC28): the errands it brings are theirs. */
  by: z.exactOptional(setBySchema),
});
export type Offer = z.infer<typeof offerSchema>;

/** At most this many open tasks on the whiteboard. AX-3 provisional. */
export const MAX_BOARD = 16;

/**
 * An open task on the whiteboard (ft_Y_17.AC40): sent to no one in particular, any player who is not a power user may claim
 * it; claimed, it becomes that player's list with its carrier and prize, and leaves the board.
 */
export const boardTaskSchema = z.strictObject({
  id: idSchema,
  errands: z.array(offerErrandSchema).min(1).max(MAX_ERRANDS),
  carrier: carrierSchema,
  prize: prizeSchema,
  /** Who wrote it (ft_Y_17.AC28): the errands it brings are theirs. */
  by: z.exactOptional(setBySchema),
});
export type BoardTask = z.infer<typeof boardTaskSchema>;

/**
 * An errand list that repeats (ft_Y_17.AC30): sent to `player` at `at` (minutes after the laptop's midnight) on each of
 * `days` (0 Monday to 6 Sunday); `last` the day it was last sent (the laptop's date, `YYYY-MM-DD`).
 */
export const scheduleSchema = z.strictObject({
  id: idSchema,
  player: z.string().min(1).max(64),
  errands: z.array(offerErrandSchema).min(1).max(MAX_ERRANDS),
  carrier: carrierSchema,
  prize: prizeSchema,
  /** Each list it sends takes over the student's screen until done (as `takeover` on a list). */
  takeover: z.exactOptional(z.literal(true)),
  at: z.int().min(0).max(1439),
  days: z.array(z.int().min(0).max(6)).min(1).max(7).refine((d) => new Set(d).size === d.length, 'each day once'),
  last: z.exactOptional(z.string().regex(/^\d{4}-\d{2}-\d{2}$/u)),
  by: z.exactOptional(setBySchema),
  /** Its colour (ft_Y_17.AC31): its mark on the desk's clock and the errands it brings; given when it is first set, kept after. */
  colour: z.exactOptional(colourSchema),
});
export type Schedule = z.infer<typeof scheduleSchema>;

export const errandBookSchema = z.strictObject({
  /** The players the game told about (`setPlayers`), so the parent can pick one. */
  players: z.array(playerSchema).max(16),
  /** What one errand coin is worth, in euro cents; only the parent's page shows sums. */
  coinCents: z.int().min(1).max(100_000),
  lists: z.array(errandListSchema),
  cashIns: z.array(cashInSchema),
  history: z.array(historyEntrySchema),
  /** Errands saved for later lists (none in a book written before they existed). */
  saved: z.array(savedErrandSchema).max(MAX_SAVED).default([]),
  /** The errand lists that repeat (ft_Y_17.AC30); none in a book written before them. */
  schedules: z.array(scheduleSchema).max(32).default([]),
  /** The deliverers each player may call (ft_Y_17.AC25); none in a book written before them. */
  offers: z.array(offerSchema).max(64).default([]),
  /** The whiteboard's open tasks any player may claim (ft_Y_17.AC40); none in a book written before them. */
  board: z.array(boardTaskSchema).max(MAX_BOARD).default([]),
  /** The phones' signed record (SEC-12); none until a phone first changes the book. */
  ledger: z.exactOptional(ledgerSchema),
  /** Each player's week for the phone page (ft_Y_18.AC6), written by the game; none until the first. */
  weeks: z.exactOptional(z.array(weekSchema).max(MAX_WEEKS)),
  /** The pieces a teacher can give from the phone (ft_Y_18 step 9), written by the game; none until the first. */
  pieces: z.exactOptional(pieceChoicesSchema),
  /** The teacher's asks from the phone that wait for the game, or that it refused (ft_Y_18 step 9). */
  asks: z.exactOptional(lessonAsksSchema),
  /** Each player's play now or last, written by the game while they practice (ft_Y_18 step 10). */
  now: z.exactOptional(nowListSchema),
  /** The teacher's notes of the lesson taught now in live mode, written by the teacher's window until it ends (ft_1_43 rule 7). */
  live: z.exactOptional(liveNotesSchema),
  /**
   * The coin check handed to the desk by a phone that has it (ft_Y_17.AC27, the maintainer's choice): the power user's
   * desk on the laptop then signs coin changes too. Anyone at the laptop who can read the book can then too (SEC-12).
   */
  desk: z.exactOptional(z.string().regex(/^[0-9a-f]{64}$/u)),
  /** The players whose new errands ring even while they play (ft_Y_17.AC29); by default an errand waits for the room. */
  ringOverPlay: z.exactOptional(z.array(z.string().min(1).max(64)).min(1).max(16)),
});
export type ErrandBook = z.infer<typeof errandBookSchema>;

export type Refusal =
  | 'bad-list' | 'bad-value' | 'list-open' | 'no-player' | 'same-id' | 'no-list' | 'no-errand' | 'wrong-state' | 'no-token'
  | 'no-cash-in' | 'mismatch' | 'full' | 'locked';
export type Step = { readonly ok: true; readonly book: ErrandBook } | { readonly ok: false; readonly why: Refusal };

export const refuse = (why: Refusal): Step => ({ ok: false, why });
export const done = (book: ErrandBook): Step => ({ ok: true, book });

export function emptyBook(): ErrandBook {
  return { players: [], coinCents: DEFAULT_COIN_CENTS, lists: [], cashIns: [], history: [], saved: [], schedules: [], offers: [], board: [] };
}

/** The parent saves an errand for later lists; the same picture and words are kept once. */
export function saveErrand(book: ErrandBook, errand: Omit<SavedErrand, 'id'>): Step {
  const words = errand.words.trim();
  if (book.saved.some((s) => s.picture === errand.picture && s.words === words)) return done(book);
  if (book.saved.length >= MAX_SAVED) return refuse('full');
  const next = Math.max(0, ...book.saved.map((s) => Number(s.id.slice(1)) || 0)) + 1;
  const line = errand.line?.trim();
  const parsed = savedErrandSchema.safeParse({ id: `s${next}`, ...(errand.picture ? { picture: errand.picture } : {}), words, ...(line ? { line } : {}) });
  return parsed.success ? done({ ...book, saved: [...book.saved, parsed.data] }) : refuse('bad-value');
}

/** The parent forgets a saved errand. */
export function forgetErrand(book: ErrandBook, id: string): Step {
  return book.saved.some((s) => s.id === id) ? done({ ...book, saved: book.saved.filter((s) => s.id !== id) }) : refuse('no-errand');
}

/** The game names its players (id and name) for the parent's page. */
export function setPlayers(book: ErrandBook, players: readonly Player[]): Step {
  const parsed = z.array(playerSchema).max(16).safeParse(players);
  return parsed.success ? done({ ...book, players: parsed.data }) : refuse('bad-value');
}

export function setCoinCents(book: ErrandBook, cents: number): Step {
  return (COIN_PRESETS as readonly number[]).includes(cents) ? done({ ...book, coinCents: cents }) : refuse('bad-value');
}

/** The player's list that is not closed yet (one at most). */
export function openListOf(book: ErrandBook, player: string): ErrandList | undefined {
  return book.lists.find((l) => l.player === player && l.state !== 'prized' && l.state !== 'withdrawn');
}

/** A step as the parent's page sends it; `keep` (a change only): the step of the errand it is, which keeps its state. */
export interface StepDraft { readonly keep?: string; readonly words: string; readonly tick?: TickRule }

/** An errand as the parent's page sends it, without id or state; no picture attached, none. */
export interface ErrandDraft {
  readonly picture?: string;
  readonly words: string;
  readonly line?: string;
  readonly tick?: TickRule;
  readonly steps?: readonly StepDraft[];
  readonly snippet?: Snippet;
  /** Who writes it (ft_Y_17.AC28); a change keeps the stamp the errand has. */
  readonly by?: SetBy;
  /** A repeating list's colour (ft_Y_17.AC31), given by the game when it sends one. */
  readonly colour?: number;
}

/**
 * The list that takes over the student's screen (the parent's pick per list): delivered, marked so, and with an errand or
 * step still open or sent back. Once every one is ticked or confirmed the screen is free again.
 */
export function takeoverList(book: ErrandBook, player: string, now?: number): ErrandList | undefined {
  const list = openListOf(book, player);
  if (!list?.takeover || list.state !== 'delivered') return undefined;
  // a timed block lifts the moment its time is over, before the book says so (ft_Y_17.AC38)
  if (list.block && list.clock && now !== undefined && now >= list.clock.start + list.clock.minutes * 60_000) return undefined;
  // a block holds until the parent confirms the press (ft_Y_17.AC38); any other list until its errands are ticked
  const undone = (x: { state: ErrandState }) => (list.block ? x.state !== 'confirmed' : x.state === 'open' || x.state === 'sent-back');
  return list.errands.some((e) => (e.steps && e.steps.length > 0 ? e.steps.some(undone) : undone(e))) ? list : undefined;
}

/**
 * A list that takes over and still waits to be handed over (ft_Y_17.AC35): the parent's pick is the force over play for this
 * list, so the game hands it over at once, wherever the student is, with no ring to answer.
 */
export function takeoverWaiting(book: ErrandBook, player: string): ErrandList | undefined {
  const list = openListOf(book, player);
  return list?.takeover && list.state === 'sent' ? list : undefined;
}

/** The list that holds the student's screen now: one waiting to be handed over, or a handed-over one not done. */
export function takesOverScreen(book: ErrandBook, player: string): ErrandList | undefined {
  return takeoverWaiting(book, player) ?? takeoverList(book, player);
}

/** What the parent's page sends: the errands without ids or states. */
export interface ListDraft {
  readonly id: string;
  readonly player: string;
  readonly carrier: Carrier;
  readonly prize: Prize;
  /** The list takes over the student's screen until done (the parent's pick for this list). */
  readonly takeover?: boolean;
  /** Set on every list of a shared task. */
  readonly group?: string;
  /** The game blocked (ft_Y_17.AC38): its button's words, none for nothing to press. */
  readonly block?: { readonly button?: string };
  /** A time after which the list closes by itself (`autoReject`), as a block may have. */
  readonly clock?: { readonly start: number; readonly minutes: number; readonly autoReject: true };
  /** A snippet mission comes only from the teacher's screen on the laptop (ft_Y_21), never from the parent's page. */
  readonly errands: readonly ErrandDraft[];
}

/** A stored rule of who may tick: `ask`, the default, is kept as no field. */
function withTick<T extends { tick?: 'free' | 'locked' }>(item: T, rule: TickRule | undefined): T {
  const next = { ...item };
  if (rule === 'free' || rule === 'locked') next.tick = rule;
  else delete next.tick;
  return next;
}

/**
 * A step of a draft as stored: a kept one (`keep` naming one of `old`) keeps its id and state, a new one comes open with
 * the id `next` gives.
 */
function stepOf(s: StepDraft, old: readonly ErrandStep[], next: () => string): ErrandStep {
  const kept = old.find((o) => o.id === s.keep);
  const step: ErrandStep = kept ? { ...kept, words: s.words } : { id: next(), words: s.words, state: 'open' };
  return withTick(step, s.tick);
}

/** A new errand of a draft, open, with id `id`; its steps p1, p2, ... */
function newErrand(e: ErrandDraft, id: string): unknown {
  const { steps, tick, snippet, ...rest } = e;
  let n = 0;
  const stored = steps?.map((s) => stepOf({ words: s.words, ...(s.tick ? { tick: s.tick } : {}) }, [], () => `p${++n}`));
  return withTick({
    ...rest, id, state: 'open', lineOwed: false,
    ...(snippet ? { snippet, progress: startProgress(snippet) } : {}),
    ...(stored ? { steps: stored } : {}),
  } as { tick?: 'free' | 'locked' }, stored ? undefined : tick);
}

export function sendList(book: ErrandBook, draft: ListDraft): Step {
  const parsed = errandListSchema.safeParse({
    id: draft.id, player: draft.player, carrier: draft.carrier, prize: draft.prize, state: 'sent', ...(draft.takeover ? { takeover: true } : {}), ...(draft.group ? { group: draft.group } : {}),
    ...(draft.block ? { block: draft.block } : {}), ...(draft.clock ? { clock: draft.clock } : {}),
    errands: draft.errands.map((e, i) => newErrand(e, `e${i + 1}`)),
  });
  if (!parsed.success) return refuse('bad-list');
  if (!book.players.some((p) => p.id === draft.player)) return refuse('no-player');
  if (book.lists.some((l) => l.id === draft.id)) return refuse('same-id');
  if (openListOf(book, draft.player)) return refuse('list-open');
  return done({ ...book, lists: [...book.lists, parsed.data] });
}

/**
 * The same task for several players (all or none): each gets a list of its own, marked as one group; each list is
 * complete on its own, but the prize waits until `groupDone`.
 */
export function sendShared(book: ErrandBook, group: string, drafts: readonly ListDraft[]): Step {
  let next: Step = done(book);
  for (const d of drafts) {
    if (!next.ok) return next;
    next = sendList(next.book, { ...d, group });
  }
  return next;
}

/** Whether a list's whole group is complete (a list with no group is its own group). */
export function groupDone(book: ErrandBook, list: ErrandList): boolean {
  if (!list.group) return true;
  return book.lists.filter((l) => l.group === list.group && l.state !== 'withdrawn').every((l) => l.state === 'complete' || l.state === 'prized');
}

function withList(book: ErrandBook, listId: string, change: (list: ErrandList) => ErrandList | Refusal): Step {
  const list = book.lists.find((l) => l.id === listId);
  if (!list) return refuse('no-list');
  const next = change(list);
  if (typeof next === 'string') return refuse(next);
  return done({ ...book, lists: book.lists.map((l) => (l === list ? next : l)) });
}

/** The carrier's short play was good enough: the list is in the backpack. */
export function deliverList(book: ErrandBook, listId: string): Step {
  return withList(book, listId, (list) => (list.state === 'sent' ? { ...list, state: 'delivered' } : 'wrong-state'));
}

/** A list whose errands changed: a delivered one with every errand confirmed is complete. */
function settled(list: ErrandList, errands: Errand[]): ErrandList {
  return { ...list, errands, state: list.state === 'delivered' && errands.every((e) => e.state === 'confirmed') ? 'complete' : list.state };
}

/** Change one errand of a delivered list, if its state is one of `from`. */
function errandStep(book: ErrandBook, listId: string, errandId: string, from: readonly ErrandState[], change: (e: Errand) => Errand): Step {
  return withList(book, listId, (list) => {
    if (list.state !== 'delivered') return 'wrong-state';
    const errand = list.errands.find((e) => e.id === errandId);
    if (!errand) return 'no-errand';
    if (!from.includes(errand.state)) return 'wrong-state';
    return settled(list, list.errands.map((e) => (e === errand ? change(e) : e)));
  });
}

/** What the student or the parent ticks, confirms or sends back: an errand with no steps, or one step of an errand. */
type Tickable = Pick<Errand, 'state' | 'tick'>;

/**
 * Change one tickable thing of a delivered list: the errand (`stepId` none; refused for an errand of steps) or its step
 * (the errand then follows its steps). `change` gets the thing and gives its new state, or a refusal; `after` changes the
 * errand around it (a line owed).
 */
function tickStep(
  book: ErrandBook, listId: string, errandId: string, stepId: string | undefined,
  change: (t: Tickable) => ErrandState | Refusal, after: (e: Errand) => Errand = (e) => e,
): Step {
  return withList(book, listId, (list) => {
    if (list.state !== 'delivered') return 'wrong-state';
    const errand = list.errands.find((e) => e.id === errandId);
    if (!errand) return 'no-errand';
    let next: Errand;
    if (stepId === undefined) {
      if (errand.steps) return 'wrong-state';
      const state = change(errand);
      if (!errandStateSchema.safeParse(state).success) return state as Refusal;
      next = { ...errand, state: state as ErrandState };
    } else {
      const step = errand.steps?.find((s) => s.id === stepId);
      if (!step) return 'no-errand';
      const state = change(step);
      if (!errandStateSchema.safeParse(state).success) return state as Refusal;
      const steps = errand.steps!.map((s) => (s === step ? { ...s, state: state as ErrandState } : s));
      next = { ...errand, steps, state: stepsState(steps) };
    }
    return settled(list, list.errands.map((e) => (e === errand ? after(next) : e)));
  });
}

/** The errand's list and the errand, when it is a snippet; a chore is refused. */
function isSnippet(book: ErrandBook, listId: string, errandId: string): boolean {
  return book.lists.find((l) => l.id === listId)?.errands.find((e) => e.id === errandId)?.snippet !== undefined;
}

/**
 * The student ticks an open or sent-back errand, or a step of one (ft_Y_17.AC22, AC23): by its rule the tick waits for the
 * parent (`ticked`), counts at once (`confirmed`), or is refused (`locked`). A snippet only ticks itself, by its laps (ft_Y_21.AC7).
 */
export function tickErrand(book: ErrandBook, listId: string, errandId: string, stepId?: string): Step {
  if (isSnippet(book, listId, errandId)) return refuse('wrong-state');
  return tickStep(book, listId, errandId, stepId, (t) => {
    if (t.state !== 'open' && t.state !== 'sent-back') return 'wrong-state';
    return t.tick === 'locked' ? 'locked' : t.tick === 'free' ? 'confirmed' : 'ticked';
  });
}

/**
 * The student unticks: it is open again. A tick waiting for the parent, or a free one while the list is open (it was the
 * student's own); never a locked one, nor one the parent confirmed. A snippet cannot be unticked.
 */
export function untickErrand(book: ErrandBook, listId: string, errandId: string, stepId?: string): Step {
  if (isSnippet(book, listId, errandId)) return refuse('wrong-state');
  return tickStep(book, listId, errandId, stepId, (t) => {
    if (t.tick === 'locked') return 'locked';
    return t.state === 'ticked' || (t.state === 'confirmed' && t.tick === 'free') ? 'open' : 'wrong-state';
  });
}

/**
 * The parent sets who may tick an errand with no steps or one step (ft_Y_17.AC22), while the list is not yet complete and
 * the thing not confirmed. It changes no state: a tick waiting stays waiting for the parent.
 */
export function setTickRule(book: ErrandBook, listId: string, errandId: string, stepId: string | undefined, rule: TickRule): Step {
  return withList(book, listId, (list) => {
    if (list.state !== 'sent' && list.state !== 'delivered') return 'wrong-state';
    const errand = list.errands.find((e) => e.id === errandId);
    if (!errand) return 'no-errand';
    if (errand.snippet) return 'wrong-state';
    let next: Errand;
    if (stepId === undefined) {
      if (errand.steps || errand.state === 'confirmed') return 'wrong-state';
      next = withTick(errand, rule);
    } else {
      const step = errand.steps?.find((s) => s.id === stepId);
      if (!step) return 'no-errand';
      if (step.state === 'confirmed') return 'wrong-state';
      next = { ...errand, steps: errand.steps!.map((s) => (s === step ? withTick(s, rule) : s)) };
    }
    return { ...list, errands: list.errands.map((e) => (e === errand ? next : e)) };
  });
}

/**
 * A lap of a snippet played (ft_Y_21): its tempo and count move by `snippetAfterLap`, and the goal reached ticks it. Only an
 * open or sent-back snippet of a delivered list takes laps.
 */
export function snippetLap(book: ErrandBook, listId: string, errandId: string, clean: boolean): Step {
  if (!isSnippet(book, listId, errandId)) return refuse('wrong-state');
  return errandStep(book, listId, errandId, ['open', 'sent-back'], (e) => {
    const progress = snippetAfterLap(e.snippet!, e.progress!, clean);
    return { ...e, progress, ...(goalReached(e.snippet!, progress) ? { state: 'ticked' as const } : {}) };
  });
}

/** The parent confirms a ticked errand or step: sealed. The last one confirmed makes the list complete. */
export function confirmErrand(book: ErrandBook, listId: string, errandId: string, stepId?: string): Step {
  const step = tickStep(book, listId, errandId, stepId, (t) => (t.state === 'ticked' ? 'confirmed' : 'wrong-state'));
  if (!step.ok) return step;
  // sealed by the parent: its rule goes, so a free rule set after the tick never lets the student untick it
  return withList(step.book, listId, (list) => ({
    ...list,
    errands: list.errands.map((e) => (e.id !== errandId ? e : stepId === undefined || !e.steps ? withTick(e, undefined) : { ...e, steps: e.steps.map((s) => (s.id === stepId ? withTick(s, undefined) : s)) })),
  }));
}

/** The owed line: the ready one picked, or (none picked) the written one. */
function owe(errand: Errand, ready: ReadyLine | undefined): Errand {
  const next: Errand = { ...errand, lineOwed: true };
  if (ready) next.ready = ready;
  else delete next.ready;
  return next;
}

/**
 * The parent sends a ticked errand back: open again, and the carrier owes the follow-up line once (or the ready one picked).
 * A snippet starts again from its start tempo (ft_Y_21.AC6). A step (`stepId`) sent back sends its errand back with it.
 * Ticked in time and sent back once the time is up (`now`), the list no longer closes by itself: it waits for the parent
 * (ft_Y_17.AC26).
 */
export function sendBack(book: ErrandBook, listId: string, errandId: string, ready?: ReadyLine, stepId?: string, now?: number): Step {
  const step = tickStep(book, listId, errandId, stepId, (t) => (t.state === 'ticked' ? 'sent-back' : 'wrong-state'), (e) => ({
    ...owe(e, ready), ...(e.snippet ? { progress: startProgress(e.snippet) } : {}),
  }));
  if (!step.ok || now === undefined) return step;
  return withList(step.book, listId, (list) => waiting(list, now));
}

/** `list` with something to do again: once its time is up it waits for the parent (ft_Y_17.AC26); a block's time always ends it (AC38). */
function waiting(list: ErrandList, now: number): ErrandList {
  if (list.block || !list.clock?.autoReject || now < clockEnds(list.clock)) return list;
  const clock = { ...list.clock };
  delete clock.autoReject;
  return { ...list, clock };
}

/** The parent reminds an errand not ticked (open or sent back): it stays as it is, and the carrier owes a line once. */
export function remindErrand(book: ErrandBook, listId: string, errandId: string, ready?: ReadyLine): Step {
  return errandStep(book, listId, errandId, ['open', 'sent-back'], (e) => owe(e, ready));
}

/**
 * The parent takes back a list not yet complete: it closes with nothing granted (the carrier leaves, it leaves the backpack).
 * A list claimed from the whiteboard goes back on it as an open task, its errands as they were written (ft_Y_17.AC40).
 */
export function takeBack(book: ErrandBook, listId: string): Step {
  const step = withList(book, listId, (list) => (list.state === 'sent' || list.state === 'delivered' ? { ...list, state: 'withdrawn' } : 'wrong-state'));
  if (!step.ok) return step;
  const list = step.book.lists.find((l) => l.id === listId)!;
  if (!list.board || step.book.board.length >= MAX_BOARD || step.book.board.some((t) => t.id === list.board)) return step;
  const back = boardTaskSchema.safeParse({
    id: list.board, carrier: list.carrier, prize: list.prize, ...(list.errands[0]?.by ? { by: list.errands[0].by } : {}),
    errands: list.errands.map((e) => ({
      ...(e.picture && e.picture !== SNIPPET_PICTURE ? { picture: e.picture } : {}), words: e.words, ...(e.line ? { line: e.line } : {}), ...(e.tick ? { tick: e.tick } : {}),
      ...(e.steps ? { steps: e.steps.map((s) => ({ words: s.words, ...(s.tick ? { tick: s.tick } : {}) })) } : {}),
    })),
  });
  return back.success ? done({ ...step.book, board: [...step.book.board, back.data] }) : step;
}

/** What the parent's page sends to change a list: an errand that names `keep` is that errand of the list, state and all. */
export interface ListChange {
  readonly carrier: Carrier;
  readonly prize: Prize;
  readonly takeover?: boolean;
  readonly errands: readonly (Omit<ErrandDraft, 'snippet'> & { readonly keep?: string })[];
}

/**
 * The parent changes a list not yet complete: kept errands keep their id and state and take the new picture and words, new
 * ones come open with the next ids, the rest are dropped. A delivered list whose errands are all confirmed is then complete.
 */
export function changeList(book: ErrandBook, listId: string, change: ListChange, now?: number): Step {
  return withList(book, listId, (list) => {
    if (list.state !== 'sent' && list.state !== 'delivered') return 'wrong-state';
    const kept = change.errands.flatMap((e) => (e.keep === undefined ? [] : [e.keep]));
    if (new Set(kept).size !== kept.length || kept.some((id) => !list.errands.some((e) => e.id === id))) return 'bad-list';
    let next = lastErrandNumber(list);
    const errands = change.errands.map(({ keep, ...e }) => {
      const old = list.errands.find((o) => o.id === keep);
      if (!old) return newErrand(e, `e${++next}`) as Errand;
      // a kept errand takes the new picture (or none), words, line and steps; a snippet keeps its picture or is refused
      const kept: Errand = { ...old, words: e.words };
      if (e.picture === undefined) delete kept.picture;
      else kept.picture = e.picture as NonNullable<Errand['picture']>;
      if (e.line === undefined) delete kept.line;
      else kept.line = e.line;
      if (old.snippet) return kept;
      if (!e.steps || e.steps.length === 0) {
        delete kept.steps;
        // an errand no longer split: done if all its steps were, else open as its own rule says
        if (old.steps) kept.state = old.state === 'confirmed' ? 'confirmed' : 'open';
        // a change that names no rule keeps the errand's own
        return e.tick === undefined ? kept : withTick(kept, e.tick);
      }
      let last = Math.max(0, ...(old.steps ?? []).map((s) => Number(s.id.slice(1)) || 0));
      // an errand done before it was split stays done: its new steps come done too
      const sealed = !old.steps && old.state === 'confirmed';
      const steps = e.steps.map((s) => {
        const step = stepOf(s, old.steps ?? [], () => `p${++last}`);
        return sealed && s.keep === undefined ? { ...step, state: 'confirmed' as const } : step;
      });
      // an errand newly split starts its steps open; one confirmed before stays done
      return { ...withTick(kept, undefined), steps, state: stepsState(steps) };
    });
    const keptSteps = change.errands.flatMap((e) => (e.steps ?? []).flatMap((s) => (s.keep === undefined ? [] : [`${e.keep}:${s.keep}`])));
    if (new Set(keptSteps).size !== keptSteps.length) return 'bad-list';
    const state = list.state === 'delivered' && errands.length > 0 && errands.every((e) => e.state === 'confirmed') ? 'complete' : list.state;
    const plain: Record<string, unknown> = { ...list };
    delete plain['takeover'];
    // a dropped errand's number stays given (ft_Y_17.AC39)
    const given = next > Math.max(0, ...errands.map((e) => Number(e.id.slice(1)) || 0)) ? { lastId: next } : {};
    const parsed = errandListSchema.safeParse({ ...plain, carrier: change.carrier, prize: change.prize, errands, state, ...given, ...(change.takeover ? { takeover: true } : {}) });
    if (!parsed.success) return 'bad-list';
    // the student had done their part: what the change adds is still theirs to do
    return now !== undefined && list.errands.every((e) => e.state === 'ticked' || e.state === 'confirmed') ? waiting(parsed.data, now) : parsed.data;
  });
}

/**
 * The parent removes one errand, or one step of an errand, from the open list with ✕ (ft_Y_17.AC39): the others stay as
 * they are. An errand's last step goes only with its errand; the list's last errand takes the list back; a list whose
 * errands left are all confirmed is complete.
 */
/** The highest errand number the list gave, removed ones included: the next errand's id comes after it. */
function lastErrandNumber(list: ErrandList): number {
  return Math.max(list.lastId ?? 0, ...list.errands.map((e) => Number(e.id.slice(1)) || 0));
}

export function removeErrand(book: ErrandBook, listId: string, errandId: string, stepId?: string): Step {
  return withList(book, listId, (list) => {
    if (list.state !== 'sent' && list.state !== 'delivered') return 'wrong-state';
    const errand = list.errands.find((e) => e.id === errandId);
    if (!errand || (stepId !== undefined && !errand.steps?.some((s) => s.id === stepId))) return 'no-errand';
    let errands: Errand[];
    if (stepId === undefined) errands = list.errands.filter((e) => e.id !== errandId);
    else {
      const steps = (errand.steps ?? []).filter((s) => s.id !== stepId);
      if (steps.length === 0) return 'bad-list';
      errands = list.errands.map((e) => (e.id === errandId ? { ...e, steps, state: stepsState(steps) } : e));
    }
    if (errands.length === 0) return { ...list, state: 'withdrawn' };
    const state = list.state === 'delivered' && errands.every((e) => e.state === 'confirmed') ? 'complete' : list.state;
    return { ...list, errands, state, lastId: lastErrandNumber(list) };
  });
}

/**
 * The parent sends more errands for the open list (ft_Y_17.AC24): they come open with the next ids, after the others,
 * which stay as they are; within the list's limit, while it is not yet complete.
 */
export function addErrands(book: ErrandBook, listId: string, errands: readonly ErrandDraft[], now?: number): Step {
  if (errands.length === 0) return refuse('bad-list');
  return withList(book, listId, (list) => {
    if (list.state !== 'sent' && list.state !== 'delivered') return 'wrong-state';
    let next = lastErrandNumber(list);
    const parsed = errandListSchema.safeParse({ ...list, errands: [...list.errands, ...errands.map((e) => newErrand(e, `e${++next}`))] });
    if (!parsed.success) return 'bad-list';
    return now === undefined ? parsed.data : waiting(parsed.data, now);
  });
}

/** A phone with the coin check hands it to the desk (`signer`, the check's 64 hex), or takes it back (null) (ft_Y_17.AC27). */
export function setDeskSigner(book: ErrandBook, signer: string | null): Step {
  if (signer === null) {
    const rest = { ...book };
    delete rest.desk;
    return done(rest);
  }
  if (!/^[0-9a-f]{64}$/u.test(signer)) return refuse('bad-value');
  return done({ ...book, desk: signer });
}

/** The parent lets a player's new errands ring while they play (`on`), or has them wait for the end of play (ft_Y_17.AC29). */
export function setRingOverPlay(book: ErrandBook, player: string, on: boolean): Step {
  if (!book.players.some((p) => p.id === player)) return refuse('no-player');
  const others = (book.ringOverPlay ?? []).filter((p) => p !== player);
  const next = on ? [...others, player] : others;
  const rest = { ...book };
  delete rest.ringOverPlay;
  return done(next.length > 0 ? { ...rest, ringOverPlay: next } : rest);
}

/** The carrier came and said the follow-up line. */
export function lineSaid(book: ErrandBook, listId: string, errandId: string): Step {
  return withList(book, listId, (list) => {
    const errand = list.errands.find((e) => e.id === errandId);
    if (!errand) return 'no-errand';
    if (!errand.lineOwed) return 'wrong-state';
    const said: Errand = { ...errand, lineOwed: false };
    delete said.ready;
    return { ...list, errands: list.errands.map((e) => (e === errand ? said : e)) };
  });
}

/** The player's errand-coin balance: the last history line's running balance. */
export function coinBalance(book: ErrandBook, player: string): number {
  return book.history.filter((h) => h.player === player).at(-1)?.balance ?? 0;
}

function addHistory(book: ErrandBook, kind: HistoryEntry['kind'], player: string, ref: string, coins: number): ErrandBook {
  const balance = coinBalance(book, player) + (kind === 'granted' ? coins : -coins);
  const line: HistoryEntry = { kind, player, ref, coins, balance, ...(kind === 'granted' ? { cents: book.coinCents } : {}) };
  return { ...book, history: [...book.history, line] };
}

/** The carrier gave the prize of a complete list: it closes, and errand coins go into the history. */
export function prizeGiven(book: ErrandBook, listId: string): Step {
  const own = book.lists.find((l) => l.id === listId);
  if (own && !groupDone(book, own)) return refuse('wrong-state');
  const step = withList(book, listId, (list) => (list.state === 'complete' ? { ...list, state: 'prized' } : 'wrong-state'));
  if (!step.ok) return step;
  const list = step.book.lists.find((l) => l.id === listId)!;
  return list.prize.kind === 'errand-coins' ? done(addHistory(step.book, 'granted', list.player, list.id, list.prize.count)) : step;
}

/** The student asks from the backpack to cash errand coins or a token in. A token: of a closed list, asked once. */
export function askCashIn(book: ErrandBook, ask: Omit<CashIn, 'state' | 'past'>): Step {
  const parsed = cashInSchema.safeParse({ ...ask, state: 'asked' });
  if (!parsed.success) return refuse('bad-value');
  if (!book.players.some((p) => p.id === ask.player)) return refuse('no-player');
  if (book.cashIns.some((c) => c.id === ask.id)) return refuse('same-id');
  const item = parsed.data.item;
  if (item.kind === 'token') {
    const list = book.lists.find((l) => l.id === item.list && l.player === ask.player);
    const asked = book.cashIns.some((c) => c.item.kind === 'token' && c.item.list === item.list);
    if (!list || list.state !== 'prized' || list.prize.kind !== 'token' || asked) return refuse('no-token');
  }
  return done({ ...book, cashIns: [...book.cashIns, parsed.data] });
}

/**
 * The parent paid or gave the treat: the items leave the backpack, and paid coins go into the history. A mismatch is never
 * marked paid (ft_Y_17.AC10): the history, not the request, says what the student holds.
 */
export function markPaid(book: ErrandBook, cashInId: string): Step {
  const ask = book.cashIns.find((c) => c.id === cashInId);
  if (!ask) return refuse('no-cash-in');
  if (ask.state !== 'asked') return refuse('wrong-state');
  if (cashInMismatch(book, ask)) return refuse('mismatch');
  const past = coinsBefore(book, ask, (c) => c.state === 'asked');
  const next = { ...book, cashIns: book.cashIns.map((c) => (c === ask ? { ...c, state: 'paid' as const, ...(past > 0 && c.item.kind === 'errand-coins' ? { past } : {}) } : c)) };
  return done(ask.item.kind === 'errand-coins' ? addHistory(next, 'paid', ask.player, ask.id, ask.item.count) : next);
}

/**
 * The parent says not now to a cash-in still asked (a mismatch too): the ask closes and the coins or the token are the
 * student's again, to ask once more. Nothing is paid and no history line is written.
 */
export function declineCashIn(book: ErrandBook, cashInId: string): Step {
  const ask = book.cashIns.find((c) => c.id === cashInId);
  if (!ask) return refuse('no-cash-in');
  if (ask.state !== 'asked') return refuse('wrong-state');
  return done({ ...book, cashIns: book.cashIns.filter((c) => c !== ask) });
}

/** The coins of the player's asks that came before `ask`, those `counts` says. */
const coinsBefore = (book: ErrandBook, ask: CashIn, counts: (before: CashIn) => boolean): number =>
  book.cashIns.slice(0, Math.max(0, book.cashIns.findIndex((c) => c.id === ask.id)))
    .reduce((sum, c) => sum + (c.player === ask.player && c.item.kind === 'errand-coins' && counts(c) ? c.item.count : 0), 0);

/**
 * The sum of a cash-in in euro cents (a token has none). Each coin is worth what it was worth the day it was earned (the
 * maintainer's rule, ft_Y_17): the oldest coins go first, past those of the player's asks that came before and were not paid
 * yet, so two asks come to the same sums whichever is paid first; a grant written before coins kept their value, or a coin
 * past the history (a mismatch), counts at the value set now.
 */
export function cashInCents(book: ErrandBook, ask: CashIn): number {
  if (ask.item.kind !== 'errand-coins') return 0;
  /** The coins held, the oldest first. */
  const coins: number[] = [];
  const paid = new Set<string>();
  const take = (past: number, count: number): number => {
    const taken = coins.splice(past, count);
    return taken.reduce((sum, cents) => sum + cents, 0) + (count - taken.length) * book.coinCents;
  };
  for (const h of book.history) {
    if (h.player !== ask.player) continue;
    if (h.kind === 'granted') {
      for (let i = 0; i < h.coins; i++) coins.push(h.cents ?? book.coinCents);
      continue;
    }
    paid.add(h.ref);
    const of = book.cashIns.find((c) => c.id === h.ref);
    // paid before this was kept: past the asks before it that are paid later or still open
    const sum = take(of?.past ?? (of ? coinsBefore(book, of, (c) => !paid.has(c.id)) : 0), h.coins);
    if (h.ref === ask.id) return sum;
  }
  return take(coinsBefore(book, ask, (c) => !paid.has(c.id)), ask.item.count);
}

/** Whether each history line of the player follows from the one before (a line changed by hand breaks the chain). */
export function historyIntact(book: ErrandBook, player: string): boolean {
  let balance = 0;
  for (const h of book.history) {
    if (h.player !== player) continue;
    balance += h.kind === 'granted' ? h.coins : -h.coins;
    if (h.balance !== balance) return false;
  }
  return true;
}

/**
 * A cash-in asking, with the player's other open asks, for more errand coins than the history granted, or of a player whose
 * history was changed by hand (ft_Y_17.AC10).
 */
export function cashInMismatch(book: ErrandBook, ask: CashIn): boolean {
  if (!historyIntact(book, ask.player)) return true;
  if (ask.item.kind !== 'errand-coins' || ask.state !== 'asked') return false;
  const asked = book.cashIns.reduce((sum, c) => sum + (c.player === ask.player && c.state === 'asked' && c.item.kind === 'errand-coins' ? c.item.count : 0), 0);
  return asked > coinBalance(book, ask.player);
}
