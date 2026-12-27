import type { MetronomePlan, Transport } from '../../core/transport';

/**
 * The click across a fermata (core_09.AC110): its plan ends where the beat stops (`Transport.metronome`), and once the student
 * has played on this gives the plan it joins again with. Ask every frame, whether it clicks or not; null when nothing changed.
 */
export class ClickAfterHold {
  private seen: { transport: Transport; over: number } | null = null;

  update(transport: Transport, nowMs: number): MetronomePlan | null {
    const over = transport.holdsOver, before = this.seen;
    this.seen = { transport, over };
    return before?.transport === transport && over > before.over ? transport.clickAgain(nowMs) : null;
  }
}
