/**
 * the student's list of tasks on the desk (ft_Y_17.AC37): each task of the open list by its name, with its box to tick from the
 * desk; a task split into steps shows its steps under it once opened, and its own box is grey while a step is still to do
 * (it is ticked only through its steps). A press on a box asks first: a second press on the same box ticks or unticks it.
 * Pure; the room draws it.
 */
import type { ErrandState } from './errands.ts';
import type { Snippet, SnippetProgress } from './snippet.ts';

/** A step of a task as the desk knows it. */
export interface DeskStep {
  readonly id: string;
  readonly words: string;
  readonly state: ErrandState;
  readonly tick?: 'free' | 'locked';
}

/** A task of the open list as the desk knows it (`studentBoard`'s `open`). */
export interface DeskErrand {
  readonly id: string;
  readonly words: string;
  readonly state: ErrandState;
  readonly picture?: string;
  readonly tick?: 'free' | 'locked';
  readonly steps?: readonly DeskStep[];
  readonly snippet?: Snippet;
  readonly progress?: SnippetProgress;
  readonly colour?: number;
}

/**
 * What a press on a row's box does: tick it, untick it, nothing (`none`: locked, confirmed by the parent, a piece to
 * practice, or a task of steps all done), or nothing and drawn grey (`grey`: a task of steps with a step still to do).
 */
export type DeskBox = 'tick' | 'untick' | 'none' | 'grey';

export interface DeskRow {
  readonly kind: 'errand' | 'step';
  readonly errand: string;
  readonly step?: string;
  readonly words: string;
  readonly state: ErrandState;
  readonly box: DeskBox;
  /** The task's own picture and colour; none on a step. */
  readonly picture?: string;
  readonly colour?: number;
  readonly snippet?: Snippet;
  readonly progress?: SnippetProgress;
  /** A task of steps: how many, and whether they show under it. */
  readonly steps?: number;
  readonly expanded?: boolean;
  /** Whether the row is drawn locked (a padlock in its box). */
  readonly locked: boolean;
}

/** The rows the desk has room for (`ROWS` in the desk's layout). */
export const DESK_ROWS = 8;

const active = (s: { state: ErrandState }) => s.state === 'open' || s.state === 'sent-back';

/** The box of one thing to tick, by the same rule as the list sheet's row. */
function tickable(item: { state: ErrandState; tick?: 'free' | 'locked' }): DeskBox {
  if (item.tick === 'locked') return 'none';
  if (item.state === 'ticked' || (item.state === 'confirmed' && item.tick === 'free')) return 'untick';
  return item.state === 'confirmed' ? 'none' : 'tick';
}

/** The table's rows: each task, and the steps of the one opened (`expanded`, a task's id) under it; at most `rows`, the opened task's steps always among them. */
export function deskTable(errands: readonly DeskErrand[], expanded: string | null, rows = DESK_ROWS): DeskRow[] {
  const out: DeskRow[] = errands.flatMap((e): DeskRow[] => {
    const own = {
      kind: 'errand' as const, errand: e.id, words: e.words, state: e.state,
      ...(e.picture ? { picture: e.picture } : {}), ...(e.colour !== undefined ? { colour: e.colour } : {}),
      ...(e.snippet && e.progress ? { snippet: e.snippet, progress: e.progress } : {}),
    };
    if (e.steps && e.steps.length > 0) {
      const open = expanded === e.id;
      const head: DeskRow = { ...own, box: e.steps.some(active) ? 'grey' : 'none', steps: e.steps.length, expanded: open, locked: false };
      if (!open) return [head];
      return [head, ...e.steps.map((s): DeskRow => ({
        kind: 'step', errand: e.id, step: s.id, words: s.words, state: s.state, box: tickable(s), expanded: true, locked: s.tick === 'locked' && s.state !== 'confirmed',
      }))];
    }
    // a piece to practice ticks only by its clean runs (ft_Y_21)
    return [{ ...own, box: e.snippet ? 'none' : tickable(e), locked: e.tick === 'locked' && e.state !== 'confirmed' }];
  });
  // an opened task keeps its steps in view: when they would run past the last row, the rows start further down
  const last = out.reduce((at, r, i) => (r.kind === 'step' ? i : at), -1);
  const start = last >= rows ? last + 1 - rows : 0;
  return out.slice(start, start + rows);
}

/** A row's key for the box asking: the task, or the task and its step. */
export function rowKey(row: Pick<DeskRow, 'errand' | 'step'>): string {
  return row.step ? `${row.errand}/${row.step}` : row.errand;
}

/** A press on the box `key` while `asking` is the box that asked: the first press asks, a second press on it acts. */
export function boxPress(asking: string | null, key: string): { asking: string | null; act: boolean } {
  return asking === key ? { asking: null, act: true } : { asking: key, act: false };
}
