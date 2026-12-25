import { AnswerTally } from '../core/knowledge/tally';
import { trainerRound, type TrainerSetting } from '../core/knowledge/trainerTopics';
import type { ProfileService } from './profile/ProfileService';
import { TRAINER_TOPICS } from './lessonContent';

/**
 * One trainer round's answers, kept as one evidence record when it ends (core_14.AC2): the scene says when an item is asked,
 * missed and answered, and when the round is over or left; the rules of what is counted are `AnswerTally`'s. A round is kept
 * once, and one with nothing tried writes nothing. `clock` is the screen's own time in ms (`playNow`), so what goes by under
 * the piano's notes is in no answer.
 */
export class RoundEvidence {
  private readonly tally: AnswerTally;
  private kept = false;

  constructor(private readonly profiles: ProfileService, private readonly setting: TrainerSetting, private readonly clock: () => number, askedAtMs?: number) {
    this.tally = new AnswerTally(clock());
    if (askedAtMs !== undefined) this.tally.ask(askedAtMs);
  }

  /** The next item is asked now (or at `atMs`, on the same clock), when it was not asked at the last answer. */
  ask(atMs = this.clock()): void {
    this.tally.ask(atMs);
  }

  miss(): void {
    this.tally.miss();
  }

  right(firstTry?: boolean): void {
    this.tally.right(this.clock(), firstTry);
  }

  /** The round is over or left: keep its record, once. */
  keep(): void {
    if (this.kept) return;
    this.kept = true;
    const round = trainerRound(TRAINER_TOPICS, this.setting);
    if (!round) return;
    const record = this.tally.evidence({ at: new Date().toISOString(), topics: round.topics, source: 'trainer', ref: round.ref });
    if (record) void this.profiles.addEvidence([record]);
  }
}
