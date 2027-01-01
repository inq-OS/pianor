/**
 * What the judge takes one press of a key for (ft_0_08, Rules): numbers that hang on the keyboard and the hand, so they are
 * tuned at the real one (ft_1_63). Read at call time, never copied into another constant.
 */
export const PRESS_RULES = {
  /**
   * A press of a key sooner than this after its last press is the same press sent twice (a bounce, a light second touch) and
   * is ignored. A repeat of a key the open step already has, pressed this long after it or later, is kept for the next step
   * when that step has the same key: one hand plays a repeated note before the other hand's key of the step came in.
   * AX-3 provisional, held against play as `press.double` (core_24).
   */
  doubleMs: 80,
  /** A key sent twice comes back this soon or sooner (a contact's bounce): never a note, however fast the music repeats it. */
  bounceMs: 25,
  /** A repeat of a key the music writes again sooner than `doubleMs` allows counts once it comes this share of the written gap after the last press. */
  repeatShare: 0.4,
  /** Keys of a two-hand step count as played together when pressed within this many ms. */
  togetherMs: 300,
  /** The keys of an ornament sign still count as the ornament while they follow each other within this time (core_09.AC65). */
  ornamentPauseMs: 400,
  /**
   * Tempo mode ignores a press of a grace note's pitch this long before its main note's time, or less (d121, core_09.AC33).
   * AX-3 provisional: grading the grace waits for the EZ-220's measured timing (spike ft_0_01).
   */
  graceEarlyMs: 250,
  /**
   * Tempo mode takes a right key this long before its window as its note played early, once the step before is played: at speed the
   * window is cut to half the gap, which the hands' spread and a beat set a little late after a fermata can use up.
   * `AX-3 provisional`.
   */
  earlySlackMs: 40,
  /** How long a held-back key waits to see whether a bash is forming before it goes to the judge (ft_1_15). */
  bashSettleMs: 80,
};
