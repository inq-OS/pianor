import { BAND_TUNE, MEETING_RULES, type MeetingTune } from '../../../core/band/meeting';
import type { ScenePlayers } from './ScenePlayers';

/** A tune of the band played by its musicians who stand together (ft_1_82 rule 17): stretch by stretch, to one beat. */
export class TogetherVoice {
  private next = 0;
  private cut = false;
  /** When the last stretch placed ends. */
  end: number;

  constructor(private readonly tune: MeetingTune, private readonly players: ScenePlayers, at: number) {
    this.end = at;
  }

  get id(): string {
    return this.tune.id;
  }

  /** Who plays it alone, a tune of their own; null where several play. */
  get alone(): string | null {
    return this.tune.own ? this.tune.leads : null;
  }

  /** How many tunes they play before a quiet one; none follows one that ended early. */
  get row(): number {
    return this.cut ? 0 : (this.tune.row ?? 1);
  }

  /** Seconds between two of them, where they are to be other than usual. */
  get rest(): number | undefined {
    return this.tune.rest;
  }

  get done(): boolean {
    return this.next >= this.tune.stretches.length;
  }

  /** Places the stretches that begin before `until` for those `present`; without the one who has the tune, or with nobody to play with, it ends there. Returns who begins to play what, and when. */
  schedule(until: number, present: readonly string[]): { readonly character: string; readonly tune: string; readonly at: number }[] {
    const begun: { character: string; tune: string; at: number }[] = [];
    while (!this.done && this.end < until) {
      if (!present.includes(this.tune.leads) || this.tune.who.filter((id) => present.includes(id)).length < (this.tune.own ? 1 : MEETING_RULES.least)) {
        // they end with the stretch they are in
        this.next = this.tune.stretches.length;
        this.cut = true;
        break;
      }
      const { plays, seconds } = this.tune.stretches[this.next]!;
      for (const { character, instrument, notes } of plays) {
        if (!present.includes(character)) continue;
        const turn = { character, instrument, tune: this.tune.own || this.tune.named ? this.tune.id : `${BAND_TUNE}${this.tune.id}`, notes: notes.map((n) => ({ ...n, at: n.at + this.end })) };
        if (this.players.play(turn)) begun.push({ character, tune: turn.tune, at: turn.notes[0]!.at });
      }
      this.end += seconds;
      this.next++;
    }
    return begun;
  }

  fadeOut(seconds: number): void {
    this.players.stop(seconds);
  }

  /** It has no nodes of its own. */
  dispose(): void {}
}
