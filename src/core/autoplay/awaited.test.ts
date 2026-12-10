import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { Transport } from '../transport';
import { WaitMode } from '../judge';
import { awaitedStep } from './awaited';

const abc = 'X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\nC D E F|]\n';
const meta = JSON.stringify({ id: 't', title: 'T', level: 1, status: 'draft', hands: ['RH'], phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'manual' } });

describe('awaitedStep tells the auto-player the step awaited (ft_1_57 rules 5-6)', () => {
  const { chart } = compilePiece({ abc, meta });

  it('ft_1_57.AC5 gives the keys, a run-marked id, the written gap and the written length of its note, and null once done', () => {
    expect(chart).toBeTruthy();
    const mode = new WaitMode(chart!);
    expect(awaitedStep(chart!, mode.getState(), 'x')).toEqual({ keys: [60], id: 'x:0', holdMs: 500 });
    expect(awaitedStep(chart!, { ...mode.getState(), stepIndex: 1, awaiting: [1] }, 'x')).toEqual({ keys: [62], id: 'x:1', holdMs: 500, gapMs: 500 });
    expect(awaitedStep(chart!, { ...mode.getState(), done: true }, 'x')).toBeNull();
  });

  it('ft_1_57.AC5 aims a step at its time on a running clock', () => {
    const transport = new Transport(chart!, { countInBars: 0 });
    transport.start(1000);
    const state = { done: false, stepIndex: 2, awaiting: [2] };
    expect(awaitedStep(chart!, state, 'y', (t) => transport.timeOfTick(t))).toEqual({ keys: [64], id: 'y:clock:2', dueAtMs: 2000, holdMs: 500, gapMs: 500 });
  });
});
