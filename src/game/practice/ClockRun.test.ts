// Covers ft_1_72.AC12: the clock of a round in time.
import { expect, it, vi } from 'vitest';
import { ClockRun } from './ClockRun';
import type { PlaySession } from './PlaySession';

function rig(countIn: { inBar: number } | null = null) {
  const metronome = { start: vi.fn(), stop: vi.fn() }, beats: (number | null)[] = [];
  const run = new ClockRun({ clock: { nowMs: () => 0, keysUntilMs: () => 0 }, metronome } as unknown as ConstructorParameters<typeof ClockRun>[0], (beat) => beats.push(beat));
  const session = { advance: vi.fn(), movePlayhead: vi.fn(), transport: { started: true, metronome: () => ({}), countIn: () => countIn } };
  return { run, session, metronome, beats, tick: () => run.tick(session as unknown as PlaySession) };
}

it('ft_1_72.AC12 a tune that ends within a frame leaves no click behind', () => {
  const { run, session, metronome, tick } = rig();
  tick();
  session.advance.mockImplementation(() => run.stop());
  tick();
  tick();
  expect([metronome.start.mock.calls.length, metronome.stop.mock.calls.length]).toEqual([1, 1]);
});

it('ft_1_72.AC12 each beat counted in is told once, from one', () => {
  const at = { inBar: 0 }, { beats, tick } = rig(at);
  tick();
  tick();
  at.inBar = 1;
  tick();
  expect(beats).toEqual([1, 2]);
});
