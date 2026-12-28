/**
 * Keeps the teacher's notes of the lesson being taught in the home book, for the paired phone's Lessons part (ft_1_43 rule 7):
 * at each step, again every 30 seconds so the phone knows the lesson goes on, and out of the book when it ends. Without a
 * paired phone, or a home server, nothing is written.
 */
import { LIVE_AGAIN_MS, liveShown, withLive, type LiveNotes } from '../core/errands/liveNotes';
import type { HomeClient } from '../io/home/homeClient';

export class LivePhone {
  private shown: ((at: number) => LiveNotes) | null = null;
  private paired = false;
  private writing: Promise<void> = Promise.resolve();
  private readonly again: ReturnType<typeof setInterval>;

  /** `found` is told once when a phone is paired, before the lesson or during it. */
  constructor(private readonly home: Pick<HomeClient, 'change' | 'status'>, private readonly found: () => void = () => undefined, private readonly clock: () => number = Date.now) {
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
    if (this.shown) { this.shown = null; this.write(null); }
    return this.writing;
  }

  private write(notes: ((at: number) => LiveNotes) | null): void {
    this.writing = this.writing.then(async () => {
      // a step passed while an earlier write was still going needs no write of its own
      if ((notes !== null && notes !== this.shown) || !(await this.isPaired())) return;
      const put = () => this.home.change((book) => ({ ok: true, book: withLive(book, notes && notes(this.clock())) }));
      // the notes must not stay behind: taking them out is tried twice
      if (!(await put()).ok && notes === null) await put();
    }).catch(() => undefined);
  }

  /** Asked again at each write until a phone is there. */
  private async isPaired(): Promise<boolean> {
    if (this.paired) return true;
    const got = await this.home.status();
    this.paired = got.ok && got.value.paired;
    if (this.paired) this.found();
    return this.paired;
  }
}

/** Takes out the notes of a lesson whose window was closed or reloaded before it could; called as the studio opens. */
export async function clearLeftNotes(home: Pick<HomeClient, 'change' | 'readBook'>, now = Date.now()): Promise<void> {
  const read = await home.readBook();
  if (!read.ok || !read.book.live || liveShown(read.book, now)) return;
  await home.change((book) => ({ ok: true, book: liveShown(book, now) ? book : withLive(book, null) }));
}
