/** Dynamic marks a note can carry (core_09.AC14): soft to loud. A mark holds from the note it is written on. */
export const DYNAMICS = ['pp', 'p', 'mp', 'mf', 'f', 'ff'] as const;

export type Dynamic = (typeof DYNAMICS)[number];

export const isDynamic = (value: string): value is Dynamic => (DYNAMICS as readonly string[]).includes(value);

/** `AX-3 provisional:` how loud each mark sounds when the game plays, against a piece with no mark (core_09.AC85): steps the ear tells apart. */
export const DYNAMIC_LOUDNESS: Readonly<Record<Dynamic, number>> = { pp: 0.45, p: 0.6, mp: 0.8, mf: 1, f: 1.2, ff: 1.4 };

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

/** The mark in force for each note: the last one written at or before it on its own staff or, until that staff has one, on any. `before` are those of the bars before a section, in the order they were written. */
export function dynamicsInForce(notes: readonly Marked[], before: readonly DynamicBefore[] = []): (Dynamic | null)[] {
  const marks = notes.flatMap(({ tick, track, dynamic }) => (dynamic === undefined ? [] : [{ tick, track, dynamic }])).sort((a, b) => a.tick - b.tick);
  const own = new Map<string, Dynamic>(), force: (Dynamic | null)[] = notes.map(() => null);
  let any: Dynamic | null = null, next = 0;
  const write = ({ track, dynamic }: DynamicBefore) => { own.set(track, dynamic); any = dynamic; };
  before.forEach(write);
  for (const index of [...notes.keys()].sort((a, b) => notes[a]!.tick - notes[b]!.tick)) {
    const note = notes[index]!;
    while (next < marks.length && marks[next]!.tick <= note.tick) write(marks[next++]!);
    force[index] = own.get(note.track) ?? any;
  }
  return force;
}

/** The marks still in force where a section begins at `tick`: the last one of each staff, in the order they were written. */
export function dynamicsBefore(notes: readonly Marked[], tick: number, before: readonly DynamicBefore[] = []): DynamicBefore[] {
  const last = new Map<string, Dynamic>();
  const write = ({ track, dynamic }: DynamicBefore) => { last.delete(track); last.set(track, dynamic); };
  before.forEach(write);
  notes.filter((n) => n.tick < tick).sort((a, b) => a.tick - b.tick).forEach(({ track, dynamic }) => { if (dynamic) write({ track, dynamic }); });
  return [...last].map(([track, dynamic]) => ({ track, dynamic }));
}
