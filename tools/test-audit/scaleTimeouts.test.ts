import { describe, expect, it } from 'vitest';
import { scaleTimeouts, scaleTimeoutsPlugin } from './scaleTimeouts.ts';

describe('the time limits of tests under mutation testing', () => {
  it('multiplies a limit after a test body, in a timeout option and in a file setting', () => {
    expect(scaleTimeouts("it('a', () => {\n  run();\n}, 60_000);\n", 5)).toBe("it('a', () => {\n  run();\n}, 300000);\n");
    expect(scaleTimeouts("  it('b', async () => {\n    await run();\n  }, 20000);\n", 5)).toBe("  it('b', async () => {\n    await run();\n  }, 100000);\n");
    expect(scaleTimeouts("it('c', { timeout: 60_000 }, () => {});", 5)).toBe("it('c', { timeout: 300000 }, () => {});");
    expect(scaleTimeouts('vi.setConfig({ testTimeout: 60_000 });', 5)).toBe('vi.setConfig({ testTimeout: 300000 });');
  });

  it('leaves numbers that are not time limits, and limits under ten seconds, as they are', () => {
    const code = 'const b = bubblesAt({ x: 520, y: 200 }, 1066);\nconst c = cli({ a: 1 }, 20000);\n}, 5_000);\n';
    expect(scaleTimeouts(code, 5)).toBe(code);
  });

  it('changes only test files as Vite loads them', () => {
    const transform = scaleTimeoutsPlugin(5).transform as (code: string, id: string) => { code: string } | null;
    expect(transform('}, 60_000);', '/repo/src/core/a.test.ts')?.code).toBe('}, 300000);');
    expect(transform('}, 60_000);', '/repo/src/core/a.ts')).toBeNull();
  });
});
