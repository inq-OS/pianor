/**
 * Getting around the game with the piano's own keys (ft_1_90), as a small state machine: key events in, one ask out. Pure.
 *
 * Two states. `closed`: the keys are only music; the two lowest keys pressed together, and nothing else, open. `open`: everything the player can
 * press on the screen carries a note on a small staff (`tagPages`), and a key is a mouse button: down points at the thing
 * (its ring and name show), up presses it, and a second key before that takes it back. The lowest key goes back, the
 * highest one turns to the next notes when there are more things than notes.
 */

/** The two end keys of the piano being played, as MIDI numbers. */
export interface EndKeys {
  readonly low: number;
  readonly high: number;
}

/** `AX-3 provisional:` all of them. Read at call time (System config, ft_1_63). */
export const PIANO_NAV_RULES: { on: number; lights: number; callKeys: number; togetherMs: number; callMs: number; notes: number; quietMs: number; settleMs: number; idleS: number; strays: number; strayMs: number; hintPauseS: number; hintS: number; growShare: number; growAsks: number; growMissed: number; growMs: number } = {
  on: 1, lights: 1, callKeys: 2, togetherMs: 250, callMs: 1500, notes: 8, quietMs: 700, settleMs: 250, idleS: 60, strays: 3, strayMs: 1000, hintPauseS: 2, hintS: 4,
  growShare: 0.5, growAsks: 5, growMissed: 0.2, growMs: 4000,
};

/** A key never seen let go (a cable pulled, a lost message) stops counting as held after this long. */
export const LOST_MS = 10_000;

export interface NavState {
  readonly open: boolean;
  /** The page of notes shown (`tagPages`). */
  readonly page: number;
  /** The keys down now, and when each went down. */
  readonly held: ReadonlyMap<number, number>;
  /** The key that may still become a press: it went down by itself. */
  readonly pressed: number | null;
  /** The calling keys went down together and nothing else since: the notes come up when the last of them is let go. */
  readonly called: boolean;
  /** When the last key went down or up. */
  readonly lastMs: number;
  /** When a key other than the calling ones last went down or up: trying the call again is not music. */
  readonly musicMs: number;
  /** Keys in a row that stand on nothing, one soon after another: somebody is playing, not choosing. */
  readonly strays: number;
  /** When the notes shown now came up: a key that went down before it, or just after, chooses nothing. */
  readonly shownMs: number;
}

export const NAV_CLOSED: NavState = { open: false, page: 0, held: new Map(), pressed: null, called: false, lastMs: -Infinity, musicMs: -Infinity, strays: 0, shownMs: -Infinity };

export type NavAsk =
  | { readonly kind: 'none' }
  /** Somebody plays while the notes are away: show for a moment which key opens. */
  | { readonly kind: 'hint' }
  | { readonly kind: 'open' }
  | { readonly kind: 'close' }
  | { readonly kind: 'back' }
  | { readonly kind: 'page' }
  /** Point at the thing on this note of the page, or at nothing. */
  | { readonly kind: 'point'; readonly at: number | null }
  | { readonly kind: 'press'; readonly at: number };

const NONE: NavAsk = { kind: 'none' };

/** What is on the screen: the keys of the page shown, in order, and how many pages there are. */
export interface NavScreen {
  readonly ends: EndKeys;
  readonly keys: readonly number[];
  readonly pages: number;
}

/** The notes up from now on, on their first page. */
export const navOpened = (state: NavState, nowMs: number): NavState => ({ ...state, open: true, page: 0, pressed: null, called: false, strays: 0, shownMs: nowMs });
export const navClosed = (state: NavState): NavState => ({ ...state, open: false, page: 0, pressed: null, called: false, strays: 0 });
/** Whether the notes have been up long enough with no key touched to go away; a key still down keeps them. */
export const navIdle = (state: NavState, nowMs: number): boolean => state.open && ![...state.held.values()].some((at) => nowMs - at < PIANO_NAV_RULES.idleS * 1000) && nowMs - Math.max(state.lastMs, state.shownMs) > PIANO_NAV_RULES.idleS * 1000;

/** A key went down or up at `ms`. */
export function navKey(state: NavState, key: { readonly down: boolean; readonly midi: number; readonly ms: number }, screen: NavScreen): { state: NavState; ask: NavAsk } {
  return key.down ? down(state, key, screen) : up(state, key, screen);
}

function down(state: NavState, { midi, ms }: { midi: number; ms: number }, { ends, keys, pages }: NavScreen): { state: NavState; ask: NavAsk } {
  const calls = callKeys(ends);
  const others = [...state.held].filter(([k, at]) => k !== midi && ms - at < LOST_MS);
  const seen: NavState = { ...state, held: new Map([...others, [midi, ms]]), lastMs: ms, musicMs: calls.includes(midi) ? state.musicMs : ms, pressed: null, called: false };
  const pointed = state.open && state.pressed !== null && keys.includes(state.pressed);
  if (!state.open) {
    // one low key, or the two inside a run of notes, is music
    const all = [...others, [midi, ms] as const];
    const called = all.length === calls.length && all.every(([k, at]) => calls.includes(k) && ms - at <= PIANO_NAV_RULES.togetherMs) && ms - state.musicMs >= PIANO_NAV_RULES.quietMs;
    return { state: { ...seen, called }, ask: called ? NONE : { kind: 'hint' } };
  }
  // two keys together choose nothing, and take back what the first one pointed at
  if (others.length > 0) return { state: seen, ask: pointed ? { kind: 'point', at: null } : NONE };
  if (ms - state.shownMs < PIANO_NAV_RULES.settleMs) return { state: seen, ask: NONE };
  const at = keys.indexOf(midi);
  if (midi === ends.low || (midi === ends.high && pages > 1)) return { state: { ...seen, pressed: midi, strays: 0 }, ask: NONE };
  if (at >= 0) return { state: { ...seen, pressed: midi, strays: 0 }, ask: { kind: 'point', at } };
  const strays = ms - state.lastMs < PIANO_NAV_RULES.strayMs ? state.strays + 1 : 1;
  if (strays >= PIANO_NAV_RULES.strays) return { state: navClosed(seen), ask: { kind: 'close' } };
  return { state: { ...seen, strays }, ask: NONE };
}

function up(state: NavState, { midi, ms }: { midi: number; ms: number }, { ends, keys, pages }: NavScreen): { state: NavState; ask: NavAsk } {
  const held = new Map(state.held);
  held.delete(midi);
  const seen: NavState = { ...state, held, lastMs: ms, musicMs: callKeys(ends).includes(midi) ? state.musicMs : ms, pressed: null };
  // a hand that rests on the two low keys calls nothing
  const short = ms - Math.min(...state.held.values()) <= PIANO_NAV_RULES.callMs;
  if (!state.open) return state.called && short && held.size === 0 ? { state: navOpened(seen, ms), ask: { kind: 'open' } } : { state: seen, ask: NONE };
  if (state.pressed !== midi) return { state: { ...seen, pressed: state.pressed }, ask: NONE };
  if (midi === ends.low) return { state: seen, ask: { kind: 'back' } };
  const at = keys.indexOf(midi);
  if (at >= 0) return { state: seen, ask: { kind: 'press', at } };
  // the highest key: the next notes, round to the first again
  return { state: { ...seen, page: (state.page + 1) % Math.max(1, pages), shownMs: ms }, ask: { kind: 'page' } };
}

const WHITE = [0, 2, 4, 5, 7, 9, 11];

/** The keys that call the notes up when pressed together: the lowest one and the next white one above it (`callKeys` 1: the lowest alone). */
export function callKeys(ends: EndKeys): number[] {
  let next = ends.low + 1;
  while (!WHITE.includes(next % 12)) next++;
  return PIANO_NAV_RULES.callKeys > 1 ? [ends.low, next] : [ends.low];
}

/** The keys that choose: up to `notes` white keys up from middle C, between the two end keys (a short keyboard has fewer). */
export function chooseKeys(ends: EndKeys, notes = PIANO_NAV_RULES.notes): number[] {
  const middle = ends.low < 60 && ends.high > 60 ? 60 : ends.low + 1;
  return whiteKeysUp(middle, ends.high, notes);
}

/** `count` white keys from `from` up, below `high`. */
export function whiteKeysUp(from: number, high: number, count: number): number[] {
  const keys: number[] = [];
  for (let midi = from; midi < high && keys.length < count; midi++) if (WHITE.includes(midi % 12)) keys.push(midi);
  return keys;
}

/** The keys of a page of `count` things out of `keys`: up to four stand a third or more apart (C, E, G, C), easier to tell on the staff and to hit. */
export function spaced(keys: readonly number[], count: number): number[] {
  const apart = [0, 2, 4, 7].flatMap((i) => keys[i] ?? []);
  return (count <= apart.length ? apart : keys).slice(0, count);
}

/**
 * Which thing stands on which note, a page at a time: the things in the order the screen made them (what matters most comes
 * first) are cut into pages of `perPage`, and on a page the notes go up as the things go right, as the keys do. Each entry
 * is the thing's index in `things`; one that takes no press is left out. `first`: a screen with much on it keeps the first
 * page to its few most wanted things.
 */
export function tagPages(things: readonly { readonly x: number; readonly y: number; readonly width: number; readonly height: number; readonly disabled?: boolean }[], perPage: number, first = perPage): number[][] {
  const able = things.flatMap((t, i) => (t.disabled ? [] : [i]));
  if (perPage <= 0 || able.length === 0) return [];
  const middle = (i: number) => things[i]!.x + things[i]!.width / 2;
  const head = Math.min(first, perPage), rest = Math.max(0, able.length - head);
  return Array.from({ length: 1 + Math.ceil(rest / perPage) }, (_, p) =>
    able.slice(p === 0 ? 0 : head + (p - 1) * perPage, head + p * perPage).sort((a, b) => middle(a) - middle(b) || things[a]!.y - things[b]!.y || a - b));
}

/**
 * Tags in one row over things that stand close together: each as near its own thing as it can (`centres`, rising), `gap`
 * apart at least, between `from` and `to`. More of them than fit are spread evenly.
 */
export function spreadRow(centres: readonly number[], gap: number, from: number, to: number): number[] {
  const last = centres.length - 1;
  if (last > 0 && last * gap >= to - from) return centres.map((_, i) => from + ((to - from) * i) / last);
  // tags that would touch stand as one group over the middle of their things, so none is pushed far to one side
  const groups: { sum: number; count: number }[] = [];
  centres.forEach((c, i) => {
    let group = { sum: c - i * gap, count: 1 };
    for (let before = groups.at(-1); before && before.sum / before.count > group.sum / group.count; before = groups.at(-1)) {
      group = { sum: group.sum + before.sum, count: group.count + before.count };
      groups.pop();
    }
    groups.push(group);
  });
  return groups.flatMap(({ sum, count }) => Array<number>(count).fill(sum / count)).map((at, i) => Math.max(from, Math.min(to - last * gap, at)) + i * gap);
}

/** Whether a changed screen is still the one the notes were given for (a word turned from Off to On), so its page of notes stays. */
export function samePage(before: readonly string[], after: readonly string[]): boolean {
  return before.length === after.length && 2 * after.filter((name, i) => name === before[i]).length > after.length;
}
