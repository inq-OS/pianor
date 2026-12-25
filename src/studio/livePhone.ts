/**
 * Keeps the teacher's notes of the lesson being taught in the home book, for the paired phone's Lessons part (ft_1_43 rule 7):
 * at each step, again every 30 seconds so the phone knows the lesson goes on, and out of the book when it ends. Without a
 * paired phone, or a home server, nothing is written.
 */
import { LIVE_AGAIN_MS, withLive, type LiveNotes } from '../core/errands/liveNotes';
import type { HomeClient } from '../io/home/homeClient';

export class LivePhone {
  private shown: ((at: number) => LiveNotes) | null = null;
  /** Whether a phone is paired, asked once; then each write, one at a time and in order. */
  private paired: Promise<boolean>;
  private writing: Promise<void> = Promise.resolve();
  private readonly again: ReturnType<typeof setInterval>;

  constructor(private readonly home: Pick<HomeClient, 'change' | 'status'>, private readonly clock: () => number = Date.now) {
    this.paired = home.status().then((got) => got.ok && got.value.paired).catch(() => false);
    this.again = setInterval(() => { if (this.shown) this.write(this.shown); }, LIVE_AGAIN_MS);
  }

  /** The step now taught; `notes` as made at a time. */
  show(notes: (at: number) => LiveNotes): void {
    this.shown = notes;
    this.write(notes);
  }

  /** The lesson ended: its notes leave the book. */
  end(): Promise<void> {
    clearInterval(this.again);
    if (this.shown) this.write(null);
    this.shown = null;
    return this.writing;
  }

  private write(notes: ((at: number) => LiveNotes) | null): void {
    this.writing = this.writing.then(async () => {
      // a step passed while an earlier write was still going needs no write of its own
      if ((notes !== null && notes !== this.shown) || !(await this.paired)) return;
      await this.home.change((book) => ({ ok: true, book: withLive(book, notes && notes(this.clock())) }));
    }).catch(() => undefined);
  }
}
