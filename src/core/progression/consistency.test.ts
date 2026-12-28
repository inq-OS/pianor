// Covers the ft_0_10 reward signals: the consistency bonus is paid once, when a piece is first retained with clean passes on 3 days.
import { describe, expect, it } from 'vitest';
import { CONSISTENCY_DAYS, firstReachesConsistency, type ConsistencyPass } from './consistency';

const clean = (day: string): ConsistencyPass => ({ day, grade: 1, clean: true });
const sloppy = (day: string): ConsistencyPass => ({ day, grade: 0.5, clean: false });

describe('firstReachesConsistency', () => {
  it('needs clean passes on 3 separate days: many clean passes in one sitting are not enough', () => {
    expect(CONSISTENCY_DAYS).toBe(3);
    expect(firstReachesConsistency(Array.from({ length: 10 }, () => clean('1998-10-01')))).toBe(false);
    expect(firstReachesConsistency([clean('1998-10-01'), clean('1998-10-02')])).toBe(false);
    expect(firstReachesConsistency([clean('1998-10-01'), clean('1998-10-02'), clean('1998-10-03')])).toBe(true);
  });

  it('needs the retained status too: three clean days among many weak passes are not retained', () => {
    const weak = [sloppy('1998-10-01'), sloppy('1998-10-01'), sloppy('1998-10-01'), clean('1998-10-01'), clean('1998-10-02'), clean('1998-10-03')];
    expect(firstReachesConsistency(weak)).toBe(false);
  });

  it('is paid once: a pass after it, or after losing and regaining the status, does not reach it first', () => {
    const passes = [clean('1998-10-01'), clean('1998-10-02'), clean('1998-10-03')];
    expect(firstReachesConsistency([...passes, clean('1998-10-04')])).toBe(false);
    const lost = [...passes, sloppy('1998-10-04'), sloppy('1998-10-04'), sloppy('1998-10-04'), clean('1998-10-05')];
    expect(firstReachesConsistency(lost)).toBe(false);
  });

  it('is still paid once to a piece with one spoiled pass, when that pass has left the last ten', () => {
    const passes = [clean('1998-10-01'), { ...sloppy('1998-10-01'), grade: 0.6 }, ...['02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12', '13'].map((day) => clean(`1998-10-${day}`))];
    const paid = passes.flatMap((_, n) => (firstReachesConsistency(passes.slice(0, n + 1)) ? [n + 1] : []));
    expect(paid).toEqual([12]);
  });
});
