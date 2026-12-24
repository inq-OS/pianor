/** Dynamic marks a note can carry (core_09.AC14): soft to loud. A mark holds from the note it is written on. */
export const DYNAMICS = ['pp', 'p', 'mp', 'mf', 'f', 'ff'] as const;

export type Dynamic = (typeof DYNAMICS)[number];

export const isDynamic = (value: string): value is Dynamic => (DYNAMICS as readonly string[]).includes(value);

/** `AX-3 provisional:` how loud each mark sounds when the game plays, against a piece with no mark (core_09.AC84): steps the ear tells apart. */
export const DYNAMIC_LOUDNESS: Readonly<Record<Dynamic, number>> = { pp: 0.45, p: 0.6, mp: 0.8, mf: 1, f: 1.2, ff: 1.4 };

interface Marked {
  readonly tick: number;
  readonly track: string;
  readonly dynamic?: Dynamic | undefined;
}

/** The mark in force for each note: the last one written at or before it on its own staff, or, on a staff that has none, on any. */
export function dynamicsInForce(notes: readonly Marked[]): (Dynamic | null)[] {
  const marks = notes.filter((n) => n.dynamic !== undefined).sort((a, b) => a.tick - b.tick), own = new Set(marks.map((m) => m.track));
  if (marks.length === 0) return notes.map(() => null);
  return notes.map((note) => marks.filter((m) => m.tick <= note.tick && (!own.has(note.track) || m.track === note.track)).at(-1)?.dynamic ?? null);
}
