/** Dynamic marks a note can carry (core_09.AC14): soft to loud. A mark holds from the note it is written on. */
export const DYNAMICS = ['pp', 'p', 'mp', 'mf', 'f', 'ff'] as const;

export type Dynamic = (typeof DYNAMICS)[number];

export const isDynamic = (value: string): value is Dynamic => (DYNAMICS as readonly string[]).includes(value);

/** Sudden accents (core_09.AC87): *sf* and *sfz* strike one note hard, *fp* strikes it loud and goes on soft. */
export const SUDDENS = ['sf', 'sfz', 'fp'] as const;

export type Sudden = (typeof SUDDENS)[number];

export const isSudden = (value: string): value is Sudden => (SUDDENS as readonly string[]).includes(value);

/** `AX-3 provisional:` how loud each mark sounds when the game plays, against a piece with no mark (core_09.AC85): steps the ear tells apart. */
export const DYNAMIC_LOUDNESS: Record<Dynamic, number> = { pp: 0.45, p: 0.6, mp: 0.8, mf: 1, f: 1.2, ff: 1.4 };

interface Marked {
  readonly tick: number;
  readonly track: string;
  readonly dynamic?: Dynamic | undefined;
}

/** A mark written before a section begins, still in force there: which staff it stands on. */
export interface DynamicBefore {
  readonly track: string;
  readonly dynamic: Dynamic;
}

/** The marks still in force where a section begins at `tick`: the last one of each staff, in the order they were written. */
export function dynamicsBefore(notes: readonly Marked[], tick: number, before: readonly DynamicBefore[] = []): DynamicBefore[] {
  const last = new Map<string, Dynamic>();
  const write = ({ track, dynamic }: DynamicBefore) => { last.delete(track); last.set(track, dynamic); };
  before.forEach(write);
  notes.filter((n) => n.tick < tick).sort((a, b) => a.tick - b.tick).forEach(({ track, dynamic }) => { if (dynamic) write({ track, dynamic }); });
  return [...last].map(([track, dynamic]) => ({ track, dynamic }));
}
