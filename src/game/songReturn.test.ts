// Covers ft_1_83.AC4: from a play with the student's band back to its page, still set up for the host who asked.
import { describe, expect, it, vi } from 'vitest';

const started = vi.hoisted(() => vi.fn());
vi.mock('./scenes', () => ({ startScene: started }));
import { goBackFrom } from './songReturn';

describe('the way back from a play', () => {
  it('ft_1_83.AC4 leads to the page of the band, with the tune and the host whose evening it was open for', () => {
    const scene = {} as Parameters<typeof goBackFrom>[0], band = { bandTune: 'ode-to-joy', seats: {} };
    goBackFrom(scene, { ...band, host: 'fiddler' });
    expect(started).toHaveBeenLastCalledWith(scene, 'band', { tune: 'ode-to-joy', host: 'fiddler' });
    goBackFrom(scene, band);
    expect(started).toHaveBeenLastCalledWith(scene, 'band', { tune: 'ode-to-joy' });
  });
});
