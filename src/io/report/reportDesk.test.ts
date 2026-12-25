import { describe, expect, it } from 'vitest';
import type { PlayReport } from '../../core/report/playReport';
import { createReportDesk } from './reportDesk';

const report = (id: string, text = ''): PlayReport => ({
  schemaVersion: 1, id, at: '1999-01-02T03:04:05.000Z', screen: 'menu', under: [], build: 'dev', page: '', devServer: true, language: 'en', browser: '',
  window: { width: 1, height: 1 }, keyboard: 'none', kinds: [], text, marks: [], picked: [], things: [], sent: false,
});

function server() {
  const posts: { report: PlayReport; page: string; picture?: string }[] = [];
  const state = { up: true };
  const send = (async (_url: string, init?: RequestInit) => {
    await Promise.resolve();
    if (!state.up) throw new TypeError('no server');
    if (init?.method === 'POST') posts.push(JSON.parse(init.body as string));
    return { ok: true, json: async () => ['b', 'a'], text: async () => JSON.stringify(report('a', 'kept')) } as Response;
  }) as typeof fetch;
  return { posts, state, desk: createReportDesk(send) };
}

describe('the bug reports kept by the game\'s server', () => {
  it('ft_1_16.AC5 a report the server did not take goes along, whole, with the next change', async () => {
    const { posts, state, desk } = server();
    state.up = false;
    expect(await desk.save(report('a'), { page: 'p', picture: 'png' })).toBe(false);
    state.up = true;
    expect(await desk.save(report('a', 'words'), { page: 'q' })).toBe(true);
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ report: { text: 'words' }, page: 'q', picture: 'png' });
  });

  it('ft_1_16.AC5 changes made at once arrive in order, and what is on the disk is not sent again', async () => {
    const { posts, desk } = server();
    await Promise.all([desk.save(report('a', '1'), { page: '1' }), desk.save(report('a', '2'), { page: '2' })]);
    expect(posts.at(-1)!.report.text).toBe('2');
    const before = posts.length;
    await desk.save(report('b'), { page: 'b' });
    expect(posts.slice(before).map((p) => p.report.id)).toEqual(['b']);
  });

  it('ft_1_16.AC9 a deleted report is not sent again, and no call rejects without a server', async () => {
    const { posts, state, desk } = server();
    state.up = false;
    await desk.save(report('a'), { page: 'p' });
    expect(await desk.remove('a')).toBe(false);
    expect(await desk.list()).toBeNull();
    expect(await desk.read('a')).toBeNull();
    state.up = true;
    await desk.save(report('b'), { page: 'b' });
    expect(posts.map((p) => p.report.id)).toEqual(['b']);
    expect(await desk.list()).toEqual(['b', 'a']);
    expect((await desk.read('a'))?.text).toBe('kept');
  });
});
