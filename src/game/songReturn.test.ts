// Covers ft_1_83.AC4: from a play with the student's band back to its page, still set up for the host who asked.
// Covers ft_1_59.AC11: from a number of an old teaching book back to its page.
import { describe, expect, it, vi } from 'vitest';

const started = vi.hoisted(() => vi.fn());
vi.mock('./scenes', () => ({ startScene: started }));
import { goBackFrom, originalOf } from './songReturn';

describe('the way back from a play', () => {
  it('ft_1_83.AC4 leads to the page of the band, with the tune and the host whose evening it was open for', () => {
    const scene = {} as Parameters<typeof goBackFrom>[0], band = { bandTune: 'ode-to-joy', seats: {} };
    goBackFrom(scene, { ...band, host: 'fiddler' });
    expect(started).toHaveBeenLastCalledWith(scene, 'band', { tune: 'ode-to-joy', host: 'fiddler' });
    goBackFrom(scene, band);
    expect(started).toHaveBeenLastCalledWith(scene, 'band', { tune: 'ode-to-joy' });
  });

  it('ft_1_59.AC11 leads from a number of an old teaching book to the page it stands on', () => {
    const scene = {} as Parameters<typeof goBackFrom>[0], from = { original: 'czerny-op599', number: 12 };
    expect(originalOf(from)).toEqual(from);
    expect(originalOf('songs')).toBeNull();
    expect(originalOf(undefined)).toBeNull();
    goBackFrom(scene, from);
    expect(started).toHaveBeenLastCalledWith(scene, 'originalBook', { book: 'czerny-op599', number: 12 });
  });
});
