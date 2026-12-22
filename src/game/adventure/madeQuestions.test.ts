import { describe, expect, it } from 'vitest';
import type { MadeQuestion, MadeRequest } from '../../core/templates';
import { MadeQuestions } from './madeQuestions';

const request = (level: number, levels?: Record<string, number>): MadeRequest => ({ ladder: 'intervals', level, count: 1, seed: 's', ...(levels ? { levels } : {}) });
const question = (level: number) => ({ id: `made-${level}`, level, held: true }) as unknown as MadeQuestion;
const settled = () => new Promise((resolve) => { setTimeout(resolve, 0); });

describe('made questions made ahead (ft_1_52 rule 2)', () => {
  it('ft_1_52.AC2 a request not made yet gives none, so its turn goes to the book; made, it gives the same pairs each time', async () => {
    let idle = 0;
    const asked: number[] = [];
    const made = new MadeQuestions((r) => { asked.push(r.level); return Promise.resolve([question(r.level)]); }, () => { idle += 1; });
    made.prepare([request(3, { a: 1, b: 2 }), request(4)]);
    expect([made.making, made.source(request(3, { a: 1, b: 2 }))]).toEqual([true, []]);
    await settled();
    expect(made.source(request(3, { b: 2, a: 1 })).map((q) => q.level)).toEqual([3]);
    expect([made.making, idle]).toEqual([false, 1]);
    // asked once: a second visit makes nothing again; a level that rose is a new request
    made.prepare([request(3, { a: 1, b: 2 }), request(4)]);
    made.prepare([request(5)]);
    expect(asked).toEqual([3, 4, 5]);
  });

  it('a request that fails gives none and is asked again the next time', async () => {
    let tries = 0;
    const made = new MadeQuestions(() => { tries += 1; return tries === 1 ? Promise.reject(new Error('no worker')) : Promise.resolve([question(3)]); });
    made.prepare([request(3)]);
    await settled();
    expect(made.source(request(3))).toEqual([]);
    made.prepare([request(3)]);
    await settled();
    expect(made.source(request(3))).toHaveLength(1);
  });
});
