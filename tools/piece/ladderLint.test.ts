// Covers ft_1_50.AC3.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '../..');

describe('piece:lint and the ladder', () => {
  it('prints each piece\'s rung or between which rungs it falls (ft_1_50.AC3)', () => {
    const run = spawnSync(process.execPath, ['--import', 'tsx', 'tools/piece/lint.ts'], { cwd: root, encoding: 'utf-8' });
    const line = (id: string) => run.stdout.split('\n').find((l) => l.startsWith(`${id}:`));
    expect(line('fisherman-1')).toContain(', rung 1,');
    expect(line('fisherman-3')).toContain(', between rungs 2 and 3,');
  }, 60_000);
});
