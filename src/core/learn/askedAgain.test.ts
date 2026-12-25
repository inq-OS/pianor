import { describe, expect, it } from 'vitest';
import { askedAgain } from './askedAgain';

const run = { allowed: 0, startsLoop: false };

describe('why a learning run is asked again (ft_1_32 rule 22)', () => {
  it('ft_1_32.AC32 an uneven run, one stopped for its speed and one with note names shown each have their own cause', () => {
    expect(askedAgain({ ...run, outcome: 'unsteady', verdict: { state: 'perfect' } })).toEqual({ kind: 'uneven' });
    expect(askedAgain({ ...run, outcome: 'unsteady', verdict: { state: 'rushed' } })).toEqual({ kind: 'rushed' });
    expect(askedAgain({ ...run, outcome: 'hinted', verdict: { state: 'perfect' } })).toEqual({ kind: 'names' });
  });

  it('ft_1_32.AC32 a long run with more slips than allowed says how many it had and may have', () => {
    expect(askedAgain({ ...run, outcome: 'stopped', verdict: { state: 'flawed', slips: 3 }, allowed: 1 })).toEqual({ kind: 'slips', slips: 3, allowed: 1 });
  });

  it('ft_1_32.AC32 a run that counts has no cause, nor one a wrong key stopped: that key stays on the staff', () => {
    for (const outcome of ['perfect', 'slipped', 'flawed'] as const) expect(askedAgain({ ...run, outcome, verdict: { state: 'flawed', slips: 1 }, allowed: 1 })).toBeNull();
    expect(askedAgain({ ...run, outcome: 'stopped', verdict: { state: 'going' } })).toBeNull();
  });

  it('ft_1_32.AC32 no cause when a missed note\'s loop comes next: its frame shows what is to be mended', () => {
    expect(askedAgain({ outcome: 'stopped', verdict: { state: 'flawed', slips: 3 }, allowed: 1, startsLoop: true })).toBeNull();
  });
});
