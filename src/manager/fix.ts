/**
 * Fix (ft_Y_19.AC4): the manager's page asks the game's tab that opened it to open a read row's piece in the piece maker,
 * or to give the piece it became to a player's curriculum (AC5).
 * The two tabs talk by `postMessage`; the game takes a message only from the page it opened itself, on its own origin.
 */
export interface FixAsk {
  kind: 'pianor-fix';
  row: string;
  /** Fix opens the piece in the piece maker; give opens the teacher's screen to put it on a player's curriculum (AC5). */
  what: 'fix' | 'give';
}

/** What the game says: at once `opening` (or `busy` on another screen), then `opened` or `failed` once the piece is in. */
export type FixState = 'opening' | 'busy' | 'opened' | 'failed';
const STATES: readonly FixState[] = ['opening', 'busy', 'opened', 'failed'];

export interface FixAnswer {
  kind: 'pianor-fixing';
  row: string;
  state: FixState;
}

/** A message the game takes as a Fix: a row id and nothing else. */
export function fixAskOf(data: unknown): FixAsk | null {
  if (typeof data !== 'object' || data === null) return null;
  const { kind, row, what } = data as Record<string, unknown>;
  if (kind !== 'pianor-fix' || typeof row !== 'string' || !/^q-\d{1,6}$/u.test(row)) return null;
  return what === 'fix' || what === 'give' ? { kind, row, what } : null;
}

/** The game's answer, read on the manager's page. */
export function fixAnswerOf(data: unknown): FixAnswer | null {
  if (typeof data !== 'object' || data === null) return null;
  const { kind, row, state } = data as Record<string, unknown>;
  return kind === 'pianor-fixing' && typeof row === 'string' && STATES.includes(state as FixState) ? { kind, row, state: state as FixState } : null;
}

/** The next bar to fix after `bar`, round to the first; null when none is left. */
export function nextFixBar(bars: readonly number[], bar: number): number | null {
  if (bars.length === 0) return null;
  return bars.find((b) => b > bar) ?? bars[0]!;
}
