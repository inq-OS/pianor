import { describe, expect, it } from 'vitest';
import { timeStop } from './freeze';

function context(state: string) {
  const c = { state, suspend: async () => void (c.state = 'suspended'), resume: async () => void (c.state = 'running') };
  return c;
}

describe('sound and song time standing still under a bug report (ft_1_16.AC8)', () => {
  it('stops a running clock and starts it again', async () => {
    const c = context('running'), time = timeStop(c);
    await time.stop();
    expect(c.state).toBe('suspended');
    await time.goOn();
    expect(c.state).toBe('running');
  });

  it('leaves a clock that never ran as it was: the first press starts it', async () => {
    const c = context('suspended'), time = timeStop(c);
    await time.stop();
    await time.goOn();
    expect(c.state).toBe('suspended');
  });
});
