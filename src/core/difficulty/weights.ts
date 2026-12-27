/** The numbers of the difficulty score (core_08 rule 8): what each feature weighs, and where the scale of d157 is cut. */

/**
 * The weights are fitted on the page order of the old books (core_08 rules 18 and 24, `npx tsx
 * tools/analysis/fit-books-cli.ts --accept`), over what each feature adds (`featureLoad`). They stand at the size that keeps
 * the median piece's score where it was before the first fit. Bars are joined by their plain mean, which ordered the
 * held-out books best. Nobody tunes them by hand: a new fit replaces them. `shifts` and `blackKeys` stand near
 * their fit and not at it, to keep the median piece's score and every anchor (rule 24). XP does not read them (`progression/payRuler.ts`).
 */
export const DIFFICULTY_WEIGHTS = {
  bar: {
    onsetsPerSecond: 1.53,
    rhythm: 1.2,
    leapPoints: 0.18,
    shifts: 2.2,
    accidentals: 1.68,
    blackKeys: 7.2,
    chordNotes: 0.66,
    /** The books ask nothing for the first three beyond their notes; they keep a little, so the order of core_08 rule 2 holds. */
    handsParallel: 0.1,
    handsOverHeld: 0.3,
    handsContrary: 0.6,
    handsTwoRhythms: 3.26,
    extraVoices: 3.74,
    graces: 1.88,
  },
  piece: {
    /** How much the hardest bar counts above the mean of the bars: none, the plain mean ordered the held-out books best (4.4). */
    peak: 0,
    /** What one change of each kind counts inside `changesLoad`. */
    meterChanges: 1.28,
    keyChanges: 1.93,
    tempoChanges: 0.64,
    /** Per sharp or flat. Small: the black keys it brings are charged in the bars that play them (`blackKeys`). */
    keySignature: 0.46,
    /** Per semitone beyond a five-finger span (7 semitones). */
    range: 0.22,
    bothClefs: 1.81,
    /** Per doubling of the length beyond 4 bars. */
    length: 1.79,
  },
  /**
   * Score at which each step of the scale from 2 to 10 starts: the Beginner grade (d138, d157). Steps 2 to 6 are
   * set by the anchors (every Beginner anchor lands in its band; a held fifth under a tune is step 5 at most), and steps 7 to
   * 10 take equal ratios up to `beginnerEnd`, since no anchor scores in between yet.
   */
  scaleStarts: [2.5, 3.9, 5.3, 7.1, 10.0, 11.5, 13.3, 15.3, 17.6],
  /** Score at which the Beginner grade ends (20 points) and Intermediate starts. */
  beginnerEnd: 20.3,
  /**
   * How fast the points above Beginner climb towards 100: 20 + 80 (1 - e^(-(score - beginnerEnd) / tail)). Set so
   * the points fitted to the publisher's levels of CIPI's works (core_08 rule 15) stay where they were. AX-3 provisional: the
   * mapping of those levels onto the points.
   */
  tail: 42,
} as const;
