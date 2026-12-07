import { describe, expect, it } from 'vitest';
import { emptyBook, type ErrandBook, type Step } from '../../core/errands/errands';
import { startNow } from '../../core/errands/nowPlaying';
import { NowPlayingWriter } from './nowPlayingWriter';

function home(book: ErrandBook, reachable = true) {
  let current = book;
  let writes = 0;
  return {
    change: (rule: (b: ErrandBook) => Step) => {
      if (!reachable) return Promise.resolve({ ok: false, why: 'unavailable' });
      const step = rule(current);
      if (step.ok) {
        current = step.book;
        writes += 1;
      }
      return Promise.resolve(step.ok ? { ok: true } : { ok: false, why: step.why });
    },
    book: () => current,
    writes: () => writes,
  };
}

describe('the practice screen writes playing now for the phone (ft_Y_18 step 10)', () => {
  it('ft_Y_18.AC11 writes at the start, at most every 10 seconds while bars come, and ended on leaving', async () => {
    const h = home({ ...emptyBook(), players: [{ id: 'mia', name: 'M' }] });
    let clock = 0;
    const writer = new NowPlayingWriter(h, startNow({ player: 'mia', title: 'Polka', mode: 'wait', at: 0 }), () => clock);
    clock = 4_000;
    writer.bars([{ notes: 4, firstTry: 4 }]);
    clock = 11_000;
    writer.bars([{ notes: 4, firstTry: 2 }]);
    clock = 12_000;
    await writer.end();
    expect(h.writes()).toBe(3);
    expect(h.book().now).toEqual([{ player: 'mia', title: 'Polka', mode: 'wait', since: 0, at: 12_000, bars: 2, notes: 8, firstTry: 6, ended: true }]);
  });

  it('ft_Y_18.AC11 a player the book does not list writes nothing, and a book out of reach stops the writing', async () => {
    const unlisted = home(emptyBook());
    await new NowPlayingWriter(unlisted, startNow({ player: 'mia', title: 'Polka', mode: 'wait', at: 0 })).end();
    expect(unlisted.writes()).toBe(0);
    let calls = 0;
    const away = { change: () => { calls += 1; return Promise.resolve({ ok: false, why: 'unavailable' }); } };
    let clock = 0;
    const writer = new NowPlayingWriter(away, startNow({ player: 'mia', title: 'Polka', mode: 'wait', at: 0 }), () => clock);
    await new Promise((resolve) => setTimeout(resolve, 0));
    clock = 60_000;
    writer.bars([{ notes: 1, firstTry: 1 }]);
    await writer.end();
    expect(calls).toBe(1);
  });
});
