/**
 * The plainest forms of a folk tune of eight bars: which bars are the same, said before any note is chosen. A tune made in
 * one is remembered, for how it begins comes back (ft_1_87 "How good the tunes are"; core_21 rule 40). Pure.
 */

/** A bar of the tune: which of its pieces it is, moved by so many letters. */
export interface FormBar { readonly piece: string; readonly by: number }

const barsOf = (bars: string): readonly FormBar[] => bars.split(' ').map((bar) => ({ piece: bar[0]!, by: Number(bar.slice(1)) }));

/** `AX-3 provisional:` the same said three times with other ends, and something else between; and a question of four bars, its beginning moved up a step or not, with its answer, which takes up two bars of it or one. `h` comes home. */
export const FOLK_FORMS = {
  thrice: barsOf('a b a c d d-1 a h'),
  answered: barsOf('a b c d a b e h'),
  lifted: barsOf('a b a1 d a b e h'),
  begins: barsOf('a b c d a e f h'),
} as const;
