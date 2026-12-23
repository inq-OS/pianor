import { describe, expect, it } from 'vitest';
import { exportSystemConfig } from '../../src/core/system/systemConfig';
import { newestConfig } from './numbersSet';

const config = (file: string, clean: number, writtenMs = 0) => ({ file, text: exportSystemConfig({ values: { 'learn.noteLoop.clean': clean }, touch: {} }), writtenMs });

describe('the numbers set on the System config page (core_24)', () => {
  it('core_24.AC3 takes the newest record whatever the order given: by the server\'s name, else by when the file was written', () => {
    const old = config('b/logs/system-config/1999-01-02T10-00-00-000Z.json', 1, 9e12), newer = config('a/1999-03-02T10-00-00-000Z.json', 2, 0);
    const own = { ...config('pianor-system-config.json', 3), writtenMs: Date.UTC(1999, 1, 1) };
    const backup = { file: 'player.json', text: '{"format":"pianor-profile"}', writtenMs: 0 };
    expect(newestConfig([newer, own, old, backup])).toEqual({ config: { file: newer.file, values: { 'learn.noteLoop.clean': 2 } }, others: [backup] });
    expect(newestConfig([old, own]).config!.file).toBe(own.file);
    expect(newestConfig([backup]).config).toBeNull();
  });
});
