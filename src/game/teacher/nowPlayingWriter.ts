import type { ErrandBook, Step } from '../../core/errands/errands';
import { WRITE_EVERY_MS, addBars, goOnOrStart, withNow, type NowPlaying } from '../../core/errands/nowPlaying';

/**
 * Writes the practice screen's play into the home book for the phone's playing-now line (ft_Y_18 step 10): at the start, then
 * with the bars played at most every 10 seconds, and ended on leaving. A player the book does not list writes nothing; a
 * book that cannot be reached (no home server) stops the writing for this play.
 */
/** The last play written on this page, so the same piece started again soon goes on as one play (a learning run, a loop). */
let lastPlay: NowPlaying | null = null;

/** The play to write for a practice screen just opened. */
export function playFor(start: Parameters<typeof goOnOrStart>[1]): NowPlaying {
  return goOnOrStart(lastPlay, start);
}

export class NowPlayingWriter {
  private record: NowPlaying;
  private written = Number.NEGATIVE_INFINITY;
  private stopped = false;
  private writing: Promise<void> = Promise.resolve();

  constructor(
    private readonly home: { change(rule: (book: ErrandBook) => Step): Promise<{ readonly ok: boolean; readonly why?: string }> },
    start: NowPlaying,
    private readonly clock: () => number = Date.now,
  ) {
    this.record = start;
    this.write();
  }

  /** The bars the judge has just finished. */
  bars(plays: readonly { notes: number; firstTry: number }[]): void {
    if (this.stopped || plays.length === 0) return;
    this.record = addBars(this.record, plays, this.clock());
    if (this.clock() - this.written >= WRITE_EVERY_MS) this.write();
  }

  /** Leaving the practice screen: the play is marked ended, so the phone shows it as the last play. */
  end(): Promise<void> {
    if (this.stopped) return this.writing;
    this.record = { ...this.record, at: this.clock(), ended: true };
    this.write();
    this.stopped = true;
    return this.writing;
  }

  private write(): void {
    if (this.stopped) return;
    this.written = this.clock();
    const record = this.record;
    lastPlay = record;
    // one write at a time, in order; a book that cannot be reached stops the rest
    this.writing = this.writing.then(async () => {
      const done = await this.home.change((book) => {
        const next = withNow(book, record);
        return next === book ? { ok: false, why: 'no-player' } : { ok: true, book: next };
      }).catch(() => ({ ok: false, why: 'offline' }));
      if (!done.ok && done.why !== 'no-player' && done.why !== 'busy') this.stopped = true;
    });
  }
}
