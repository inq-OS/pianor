import type { Chart } from './schema.ts';

/**
 * Articulation marks on a note (core_09 rule on articulations, ft_1_58 rule 5): a staccato dot, a
 * staccatissimo wedge, a tenuto line, an accent, a marcato hat and a fermata.
 * Every note of a chord carries the marks written before the chord. The chart keeps them on the note (`articulations`);
 * computer playback sounds a staccato note short and an accented one louder, and the Tempo judge counts a staccato note
 * held in full once it is held for its sounding length.
 */
export const ARTICULATIONS = ['staccatissimo', 'staccato', 'tenuto', 'accent', 'marcato', 'fermata'] as const;
export type Articulation = (typeof ARTICULATIONS)[number];

/** Marks that say two different things of one note: how short it is, or how strong. A note takes one of each pair. */
const OPPOSED: readonly (readonly [Articulation, Articulation])[] = [['staccatissimo', 'staccato'], ['staccatissimo', 'tenuto'], ['accent', 'marcato']];

/** The mark among `marks` that cannot stand on one note with `kind`, if any. */
export function opposedMark(kind: Articulation, marks: ReadonlySet<Articulation>): Articulation | undefined {
  for (const [a, b] of OPPOSED) {
    if (kind === a && marks.has(b)) return b;
    if (kind === b && marks.has(a)) return a;
  }
  return undefined;
}

/** ABC 2.1 decoration names (`!staccato!`, `!>!`) for each mark; `.` before a note is the staccato as well. */
export const ABC_ARTICULATIONS: Readonly<Record<string, Articulation>> = {
  staccatissimo: 'staccatissimo',
  wedge: 'staccatissimo',
  staccato: 'staccato',
  tenuto: 'tenuto',
  accent: 'accent',
  '>': 'accent',
  emphasis: 'accent',
  marcato: 'marcato',
  '^': 'marcato',
  fermata: 'fermata',
};

/** The decoration the game writes for each mark (the importer writes these). */
export const ARTICULATION_DECORATION: Readonly<Record<Articulation, string>> = {
  staccatissimo: '!wedge!', staccato: '.', tenuto: '!tenuto!', accent: '!>!', marcato: '!^!', fermata: '!fermata!',
};

/**
 * How playback sounds the marks, read at call time so a system config page can tune them:
 * - `staccatoShare`: the share of its written length a staccato note sounds, and the length the Tempo judge counts as its
 *   full hold. AX-3 provisional: TODO(R2) in core_09 (a shorter staccato at slow tempos).
 * - `staccatissimoShare`: the same for a staccatissimo, a little under the quarter of the value the teaching
 *   books write out, so the touch judge hears it as one (`TOUCH_RULES.staccatoFrom`).
 * - `accentVelocity`: how much louder (MIDI velocity) an accented note sounds. AX-3 provisional: TODO(R2) in core_09.
 * - `marcatoVelocity`: how much louder a marcato note sounds, more than an accent. AX-3 provisional.
 * - `portatoShare`: the share a portato note (a staccato dot under a slur or with a tenuto line, `portatoNotes`) sounds, and its full hold in
 *   Tempo mode. AX-3 provisional: between staccato and legato, the teaching books' "half to nearly the full value"; TODO(R2) in ft_1_60.
 */
export const ARTICULATION_PLAYBACK = { staccatissimoShare: 0.2, staccatoShare: 0.5, portatoShare: 0.75, accentVelocity: 24, marcatoVelocity: 34 };

/**
 * The notes written portato (ft_1_60 rule 6): a staccato dot with a tenuto line, or on a note under a slur of its
 * track and voice, from the slur's first note to its last. A dot with no slur stays a staccato, and a slur with no dot stays legato.
 */
export function portatoNotes(chart: Pick<Chart, 'notes' | 'slurs'>): Set<number> {
  const out = new Set<number>();
  const slurs = chart.slurs ?? [];
  chart.notes.forEach((n, i) => {
    if (!n.articulations?.includes('staccato')) return;
    if (n.articulations.includes('tenuto') || slurs.some((s) => s.track === n.track && s.voice === n.voice && s.startTick <= n.tick && n.tick <= s.endTick)) out.add(i);
  });
  return out;
}

/** Whether a mark makes the note sound shorter than it is written: a dot or a wedge. */
export const isShortened = (marks: readonly Articulation[] | undefined): boolean => marks !== undefined && (marks.includes('staccato') || marks.includes('staccatissimo'));

/** The ticks a note of `dur` with these marks sounds: a share of it under a staccatissimo wedge or a
 * staccato dot (more when it is `portato`), all of it otherwise (a tenuto is held in full). */
export function soundingTicks(dur: number, marks: readonly Articulation[] | undefined, portato = false): number {
  const { staccatissimoShare, staccatoShare, portatoShare } = ARTICULATION_PLAYBACK;
  if (!isShortened(marks)) return dur;
  const share = marks!.includes('staccatissimo') ? staccatissimoShare : portato || marks!.includes('tenuto') ? portatoShare : staccatoShare;
  return Math.max(1, Math.round(dur * share));
}

/** The velocity a note with these marks is played at, from the velocity of playback. */
export function markedVelocity(velocity: number, marks: readonly Articulation[] | undefined): number {
  const more = marks?.includes('marcato') ? ARTICULATION_PLAYBACK.marcatoVelocity : marks?.includes('accent') ? ARTICULATION_PLAYBACK.accentVelocity : 0;
  return Math.min(127, velocity + more);
}

/**
 * The marks in the order they are written and drawn (the wedge or dot nearest the head, then the line, the accent, the hat, the fermata above all). Of two that
 * say opposite things (the marks of a chord's notes put together) the first stays.
 */
export function sortedMarks(marks: Iterable<Articulation>): Articulation[] {
  const all = new Set(marks), kept = new Set<Articulation>();
  for (const a of ARTICULATIONS) if (all.has(a) && !opposedMark(a, kept)) kept.add(a);
  return [...kept];
}

const SHORT_TOUCH: readonly Articulation[] = ['staccato', 'staccatissimo', 'tenuto'];

/** Whether the marks under a slur say that its notes are struck again, each a little apart (portato): then a slur over one pitch is no tie (core_09.AC130). */
export const isPortato = (marks: readonly (readonly Articulation[] | undefined)[]): boolean => marks.every((m) => m?.some((a) => SHORT_TOUCH.includes(a)) ?? false);
