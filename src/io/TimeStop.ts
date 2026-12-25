/** Stops the game's sound and its clock where they are, and lets them go on from there. */
export interface TimeStop {
  /** Every sound stops mid-note and song time stands still, whatever plays: a piece, a band, a click. */
  stop(): Promise<void>;
  /** Resolves when song time runs again: only then may a screen that reads it go on. */
  goOn(): Promise<void>;
}
