import { summarise, TrainerSession, type SessionSummary, type TrainerKind } from '../core/trainer/session';
import type { ProfileService } from './profile/ProfileService';

/**
 * One trainer visit as a session (ft_0_10 reward signals): the scene tells it what was asked, missed and paid, and when the
 * student leaves it keeps the session on the profile, once, and gives the summary the end-of-session screen shows. A visit
 * with too few items is no session: nothing is kept and there is no summary. `clock` is the screen's own time in ms (`playNow`).
 */
export class SessionKeeper {
  readonly session: TrainerSession;
  private done = false;
  private summary: SessionSummary | null = null;

  constructor(private readonly profiles: ProfileService, trainer: TrainerKind, private readonly clock: () => number) {
    this.session = new TrainerSession(trainer, clock());
  }

  /** Keep the session and return its summary against the earlier sessions; the same answer every time after the first. */
  finish(): SessionSummary | null {
    if (this.done) return this.summary;
    this.done = true;
    const record = this.session.record(new Date().toISOString(), this.clock());
    if (!record) return null;
    this.summary = summarise(record, this.profiles.trainerSessions);
    void this.profiles.addTrainerSession(record);
    return this.summary;
  }
}
