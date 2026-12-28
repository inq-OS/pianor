import { describe, expect, it } from 'vitest';
import { tuneMissed, type TaughtTune } from './tuneMissed';

const tune = (piece: string, taughtOn: string, playedOn: string | null = null): TaughtTune => ({ piece, taughtOn, playedOn });

describe('a character asks for its tune again (ft_1_22.AC17)', () => {
  it('ft_1_22.AC17 once a week has gone by since it was taught or last played, whichever came later', () => {
    expect(tuneMissed([tune('song', '1998-11-01')], '1998-11-07')).toBeNull();
    expect(tuneMissed([tune('song', '1998-11-01')], '1998-11-08')).toBe('song');
    expect(tuneMissed([tune('song', '1998-11-01', '1998-11-05')], '1998-11-11')).toBeNull();
    expect(tuneMissed([tune('song', '1998-11-01', '1998-11-05')], '1998-11-12')).toBe('song');
    // played at the piano before the character taught it: counted from the teaching
    expect(tuneMissed([tune('song', '1998-11-01', '1998-10-01')], '1998-11-07')).toBeNull();
  });

  it('ft_1_22.AC17 of several tunes the one missed longest is asked for', () => {
    const tunes = [tune('fresh', '1998-11-03'), tune('old', '1998-11-01'), tune('played', '1998-10-01', '1998-11-29')];
    expect(tuneMissed(tunes, '1998-12-01')).toBe('old');
    expect(tuneMissed([], '1998-12-01')).toBeNull();
  });

  it('ft_1_22.AC17 a grown-up can turn the asking off, or set the days', () => {
    expect(tuneMissed([tune('song', '1998-11-01')], '1998-12-01', { asks: 0, days: 7 })).toBeNull();
    expect(tuneMissed([tune('song', '1998-11-01')], '1998-12-01', { asks: 1, days: 60 })).toBeNull();
  });
});
