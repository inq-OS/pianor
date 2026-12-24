/** Dynamic marks a note can carry (core_09.AC14): soft to loud. A mark holds from the note it is written on. */
export const DYNAMICS = ['pp', 'p', 'mp', 'mf', 'f', 'ff'] as const;

export type Dynamic = (typeof DYNAMICS)[number];

export const isDynamic = (value: string): value is Dynamic => (DYNAMICS as readonly string[]).includes(value);

/** Sudden accents (core_09.AC86): *sf* and *sfz* strike one note hard, *fp* strikes it loud and goes on soft. */
export const SUDDENS = ['sf', 'sfz', 'fp'] as const;

export type Sudden = (typeof SUDDENS)[number];

export const isSudden = (value: string): value is Sudden => (SUDDENS as readonly string[]).includes(value);
