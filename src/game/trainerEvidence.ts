import { AnswerTally } from '../core/knowledge/tally';
import { trainerRound, type TrainerSetting } from '../core/knowledge/trainerTopics';
import type { ProfileService } from './profile/ProfileService';
import { TRAINER_TOPICS } from './lessonContent';

/** The clock answer times are measured on: the page's, in ms. */
const clock = () => performance.now();

/**
 * One trainer round's answers, kept as one evidence record when it ends (core_14.AC2): the scene says when an item is asked,
 * missed and answered, and when the round is over or left; the rules of what is counted are `AnswerTally`'s. A round is kept
 * once, and one with nothing tried writes nothing.
 */
export class RoundEvidence {
  private readonly tally = new AnswerTally(clock());
  private kept = false;

  constructor(private readonly profiles: ProfileService, private readonly setting: TrainerSetting, askedAtMs?: number) {
    if (askedAtMs !== undefined) this.tally.ask(askedAtMs);
  }

  /** The next item is asked now (or at `atMs`, on the same clock as `performance.now()`), when it was not asked at the last answer. */
  ask(atMs = clock()): void {
    this.tally.ask(atMs);
  }

  miss(): void {
    this.tally.miss();
  }

  right(firstTry?: boolean): void {
    this.tally.right(clock(), firstTry);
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
