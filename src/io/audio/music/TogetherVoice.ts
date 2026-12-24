import { BAND_TUNE, type MeetingTune } from '../../../core/band/meeting';
import type { ScenePlayers } from './ScenePlayers';

/** A tune of the band played by its musicians who stand together (ft_1_82 rule 17): stretch by stretch, to one beat. */
export class TogetherVoice {
  private next = 0;
  /** When the last stretch placed ends. */
  end: number;

  constructor(private readonly tune: MeetingTune, private readonly players: ScenePlayers, at: number) {
    this.end = at;
  }

  get id(): string {
    return this.tune.id;
  }

  get done(): boolean {
    return this.next >= this.tune.stretches.length;
  }

  /** Places the stretches that begin before `until` for those `present`; with one of them gone and nobody to play with the tune ends there. Returns who begins to play what, and when. */
  schedule(until: number, present: readonly string[]): { readonly character: string; readonly tune: string; readonly at: number }[] {
    const begun: { character: string; tune: string; at: number }[] = [];
    while (!this.done && this.end < until) {
      if (this.tune.who.filter((id) => present.includes(id)).length < 2) {
        this.leave();
        break;
      }
      const { plays, seconds } = this.tune.stretches[this.next]!;
      for (const { character, instrument, notes } of plays) {
        if (!present.includes(character)) continue;
        const turn = { character, instrument, tune: `${BAND_TUNE}${this.tune.id}`, notes: notes.map((n) => ({ ...n, at: n.at + this.end })) };
        if (this.players.play(turn)) begun.push({ character, tune: turn.tune, at: turn.notes[0]!.at });
      }
      this.end += seconds;
      this.next++;
    }
    return begun;
  }

  /** They end with the stretch they are in. */
  leave(): void {
    this.next = this.tune.stretches.length;
  }

  fadeOut(seconds: number): void {
    this.players.stop(seconds);
  }

  /** It has no nodes of its own. */
  dispose(): void {}
}
