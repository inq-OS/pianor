import type { Chart } from './schema.ts';

/**
 * Articulation marks on a note (core_09 rule on articulations, ft_1_58 rule 5): a staccato dot, an accent and a fermata.
 * Every note of a chord carries the marks written before the chord. The chart keeps them on the note (`articulations`);
 * computer playback sounds a staccato note short and an accented one louder, and the Tempo judge counts a staccato note
 * held in full once it is held for its sounding length.
 */
export const ARTICULATIONS = ['staccato', 'accent', 'fermata'] as const;
export type Articulation = (typeof ARTICULATIONS)[number];

/** ABC 2.1 decoration names (`!staccato!`, `!>!`) for each mark; `.` before a note is the staccato as well. */
export const ABC_ARTICULATIONS: Readonly<Record<string, Articulation>> = {
  staccato: 'staccato',
  accent: 'accent',
  '>': 'accent',
  emphasis: 'accent',
  fermata: 'fermata',
};

/** The decoration the game writes for each mark (the importer writes these). */
export const ARTICULATION_DECORATION: Readonly<Record<Articulation, string>> = { staccato: '.', accent: '!>!', fermata: '!fermata!' };

/**
 * How playback sounds the marks, read at call time so a system config page can tune them:
 * - `staccatoShare`: the share of its written length a staccato note sounds, and the length the Tempo judge counts as its
 *   full hold. AX-3 provisional: TODO(R2) in core_09 (a shorter staccato at slow tempos, a staccatissimo).
 * - `accentVelocity`: how much louder (MIDI velocity) an accented note sounds. AX-3 provisional: TODO(R2) in core_09.
 * - `portatoShare`: the share a portato note (a staccato dot under a slur, `portatoNotes`) sounds, and its full hold in
 *   Tempo mode. AX-3 provisional: between staccato and legato, the teaching books' "half to nearly the full value"; TODO(R2) in ft_1_60.
 */
export const ARTICULATION_PLAYBACK = { staccatoShare: 0.5, portatoShare: 0.75, accentVelocity: 24 };

/**
 * The notes written portato (ft_1_60 rule 6): a staccato dot on a note under a slur of its track and voice, from the
 * slur's first note to its last. A dot with no slur stays a staccato, and a slur with no dot stays legato.
 */
export function portatoNotes(chart: Pick<Chart, 'notes' | 'slurs'>): Set<number> {
  const out = new Set<number>();
  const slurs = chart.slurs ?? [];
  if (slurs.length === 0) return out;
  chart.notes.forEach((n, i) => {
    if (!n.articulations?.includes('staccato')) return;
    if (slurs.some((s) => s.track === n.track && s.voice === n.voice && s.startTick <= n.tick && n.tick <= s.endTick)) out.add(i);
  });
  return out;
}

/** The ticks a note of `dur` with these marks sounds: a share of it under a staccato dot (more when it is `portato`), all of it otherwise. */
export function soundingTicks(dur: number, marks: readonly Articulation[] | undefined, portato = false): number {
  if (!marks?.includes('staccato')) return dur;
  return Math.max(1, Math.round(dur * (portato ? ARTICULATION_PLAYBACK.portatoShare : ARTICULATION_PLAYBACK.staccatoShare)));
}

/** The velocity a note with these marks is played at, from the velocity of playback. */
export function markedVelocity(velocity: number, marks: readonly Articulation[] | undefined): number {
  return marks?.includes('accent') ? Math.min(127, velocity + ARTICULATION_PLAYBACK.accentVelocity) : velocity;
}

/** The marks in the order they are written and drawn (staccato nearest the head, then the accent, the fermata above all). */
export function sortedMarks(marks: Iterable<Articulation>): Articulation[] {
  return ARTICULATIONS.filter((a) => [...marks].includes(a));
}
