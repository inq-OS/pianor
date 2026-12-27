import type { SongRow } from './resolve.ts';

/**
 * The switches of a song's parts (ft_1_36 rule 5): `off` holds the node ids a player turned off. A part that is off, or
 * under a group that is off, is left out of the song. At least one written part (a piece or a link) stays on.
 */

const isOn = (rows: readonly SongRow[], off: ReadonlySet<string>, row: SongRow): boolean => {
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (let r: SongRow | undefined = row; r; r = r.parent === null ? undefined : byId.get(r.parent)) if (off.has(r.id)) return false;
  return true;
};

/** Written parts (pieces and links whose piece is there) that would be on with these switches. */
function writtenOn(rows: readonly SongRow[], off: ReadonlySet<string>): SongRow[] {
  return rows.filter((r) => (r.kind === 'piece' || r.kind === 'link') && r.written && isOn(rows, off, r));
}

/** The row's switch may not be turned off: that would leave no written part on (its switch is drawn faded). */
export function keepsLastPartOn(rows: readonly SongRow[], off: readonly string[], id: string): boolean {
  const set = new Set(off);
  if (set.has(id)) return false;
  const before = writtenOn(rows, set).length;
  set.add(id);
  return before > 0 && writtenOn(rows, set).length === 0;
}

/** The switches with one row turned on or off; turning off the last written part on changes nothing (`changed` false). */
export function setPartOn(rows: readonly SongRow[], off: readonly string[], id: string, on: boolean): { off: string[]; changed: boolean } {
  const has = off.includes(id);
  if (on) return has ? { off: off.filter((x) => x !== id), changed: true } : { off: [...off], changed: false };
  if (has || !rows.some((r) => r.id === id && r.kind !== 'phrase') || keepsLastPartOn(rows, off, id)) return { off: [...off], changed: false };
  return { off: [...off, id], changed: true };
}

/**
 * Every row with `label` turned on or off at once (rule 16), in song order, each by the rule of `setPartOn`: the row
 * that would leave no written part on stays on. A row inside a group that is off keeps its own switch, as its box does.
 */
export function setLabelOn(rows: readonly SongRow[], off: readonly string[], label: string, on: boolean): { off: string[]; changed: boolean } {
  let now = [...off];
  let changed = false;
  for (const row of reachable(rows, off, label)) {
    const step = setPartOn(rows, now, row.id, on);
    now = step.off;
    changed ||= step.changed;
  }
  return { off: now, changed };
}

/** The rows with `label` whose switch does something now: not those inside a group that is off. */
function reachable(rows: readonly SongRow[], off: readonly string[], label: string): SongRow[] {
  const set = new Set(off), byId = new Map(rows.map((r) => [r.id, r]));
  return rows.filter((r) => {
    const parent = r.parent === null ? undefined : byId.get(r.parent);
    return r.labels.includes(label) && (!parent || isOn(rows, set, parent));
  });
}

/** How many of the rows with `label` are in the song (a row under a group that is off is not), and of how many. */
export function labelCount(rows: readonly SongRow[], off: readonly string[], label: string): { on: number; of: number } {
  const labelled = rows.filter((r) => r.labels.includes(label)), set = new Set(off);
  return { on: labelled.filter((r) => isOn(rows, set, r)).length, of: labelled.length };
}

/** A mixed choice of a label's parts that presses on the label have covered: the switches as they were, and as the last press left them. */
export interface LabelMix {
  readonly label: string;
  readonly before: readonly string[];
  readonly now: readonly string[];
  readonly allOff: boolean;
}

/**
 * A press on `label` (rule 16): all on turns off, anything else turns on. A mixed choice comes back by a third press (all
 * on, all off, as it was): `mix` is what the last press returned, forgotten once a switch was changed any other way.
 */
export function pressLabel(rows: readonly SongRow[], off: readonly string[], label: string, mix: LabelMix | null): { off: string[]; changed: boolean; turnedOff: boolean; mix: LabelMix | null } {
  const kept = mix && mix.label === label && mix.now.length === off.length && mix.now.every((id) => off.includes(id)) ? mix : null;
  if (kept?.allOff) return { off: [...kept.before], changed: true, turnedOff: false, mix: null };
  const labelled = reachable(rows, off, label), of = labelled.length, on = labelled.filter((r) => !off.includes(r.id)).length;
  const turnedOff = on === of;
  const step = setLabelOn(rows, off, label, !turnedOff);
  const before = kept?.before ?? (on > 0 && on < of ? off : null);
  // the last written part stays on: when that leaves the choice as it was, there is nothing to bring back
  const asBefore = before !== null && before.length === step.off.length && before.every((id) => step.off.includes(id));
  return { ...step, turnedOff, mix: before && !asBefore ? { label, before, now: step.off, allOff: turnedOff } : null };
}

/**
 * The switches after the song's rows changed (a row removed): when written parts are left but none is on, the first of
 * them is turned on again, with the groups around it, so at least one written part stays on (rule 5).
 */
export function keepOnePartOn(rows: readonly SongRow[], off: readonly string[]): string[] {
  const set = new Set(off);
  if (writtenOn(rows, set).length > 0) return [...off];
  const first = rows.find((r) => (r.kind === 'piece' || r.kind === 'link') && r.written);
  if (!first) return [...off];
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (let r: SongRow | undefined = first; r; r = r.parent === null ? undefined : byId.get(r.parent)) set.delete(r.id);
  return off.filter((id) => set.has(id));
}
