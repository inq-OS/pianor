import { describe, expect, it } from 'vitest';
import { CLOSE_WAIT_MS, leaveGame, type Leaving } from './leave';

function fake(options: { fails?: boolean } = {}) {
  const log: string[] = [];
  const env: Leaving = {
    fetch: async (url, init) => {
      log.push(`${init.method} ${url} ${JSON.stringify(init.headers)}`);
      if (options.fails) throw new Error('offline');
      return null;
    },
    close: () => log.push('close'),
    wait: async (ms) => void log.push(`wait ${ms}`),
  };
  return { env, log };
}

describe('leaving the game through the door', () => {
  it('tells the server to stop, then closes the window, then waits to see whether it went', async () => {
    const { env, log } = fake();
    expect(await leaveGame(env)).toBe('stayed');
    expect(log).toEqual(['POST /home-api/quit {"X-Pianor-Home":"1"}', 'close', `wait ${CLOSE_WAIT_MS}`]);
  });

  it('still closes the window when no server answers', async () => {
    const { env, log } = fake({ fails: true });
    await leaveGame(env);
    expect(log).toContain('close');
  });
});
