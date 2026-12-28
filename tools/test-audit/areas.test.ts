import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AUDIT_AREAS, areaOf, mutateGlobs } from './areas.ts';

/** Every TypeScript source file under a folder, test files left out, with forward slashes. */
const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name).replaceAll('\\', '/');
    if (entry.isDirectory()) return sources(path);
    return entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts') ? [path] : [];
  });

describe('the areas the weekly mutation run is split into (docs/testing.md section 12)', () => {
  it('puts every source file of src/core, src/io and tools/ into exactly one area, or leaves it out on purpose', () => {
    for (const file of [...sources('src/core'), ...sources('src/io'), ...sources('tools')]) {
      const area = areaOf(file);
      if (area === null) expect(file).toMatch(/(^|\/)(index|cli|[\w.-]+-cli|vite-[\w-]+|strings(\.\w+)?)\.ts$|^tools\/test-audit\/|^tools\/import\/clean\.ts$/);
      else expect(AUDIT_AREAS.map((a) => a.id)).toContain(area);
    }
  });

  it('names a folder only in one area, and every named folder exists', () => {
    const named = AUDIT_AREAS.flatMap((a) => (a.lines ? [] : a.folders));
    expect(new Set(named).size).toBe(named.length);
    const all = [...sources('src/core'), ...sources('src/io'), ...sources('tools')];
    for (const folder of named) expect(all.some((f) => f === folder || f.startsWith(`${folder}/`))).toBe(true);
  });

  it('gives the rest of a root to its catch-all area, so a new folder is mutated without a change here', () => {
    expect(areaOf('src/core/some-new-folder/rule.ts')).toBe('core-others');
    expect(areaOf('tools/some-new-tool/run.ts')).toBe('tools-rest');
    expect(areaOf('src/core/layout/staff.ts')).toBe('layout');
    expect(areaOf('src/core/layout/staff.test.ts')).toBeNull();
    expect(areaOf('src/game/PracticeScene.ts')).toBeNull();
  });

  it('keeps a catch-all area small enough for one job: past this, name some of its folders in an area of their own', () => {
    const files = [...sources('src/core'), ...sources('src/io'), ...sources('tools')];
    for (const { id } of AUDIT_AREAS.filter((a) => a.catchAll)) {
      const lines = files.filter((f) => areaOf(f) === id).reduce((sum, f) => sum + readFileSync(f, 'utf8').split('\n').length, 0);
      expect(lines, id).toBeLessThan(14_000);
    }
  });

  it('gives a file named on its own to that area only, not to the area of its folder too', () => {
    expect(areaOf('src/core/piece/abc.ts')).toBe('piece-abc-1');
    expect(areaOf('src/core/piece/compile.ts')).toBe('piece-errands');
    expect(mutateGlobs('piece-abc-1')).not.toContain('!src/core/piece/abc.ts');
    expect(mutateGlobs('piece-errands')).toContain('!src/core/piece/abc.ts');
    expect(mutateGlobs('layout')).not.toContain('!src/core/piece/abc.ts');
  });

  it('shares a file too large for one job by lines, with no line in two parts and none left out', () => {
    const parts = AUDIT_AREAS.filter((a) => a.folders[0] === 'src/core/piece/abc.ts').map((a) => a.lines!);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts[0]![0]).toBe(1);
    parts.slice(1).forEach(([from], i) => { expect(from).toBe(parts[i]![1] + 1); });
    expect(parts.at(-1)![1]).toBeGreaterThan(readFileSync('src/core/piece/abc.ts', 'utf8').split('\n').length);
    expect(mutateGlobs('piece-abc-1')[0]).toBe(`src/core/piece/abc.ts:1-${parts[0]![1]}`);
  });

  it('turns an area into globs that name its folders, and a catch-all into its root without the named folders', () => {
    expect(mutateGlobs('layout')).toEqual(expect.arrayContaining(['src/core/layout/**/*.ts', '!**/*.test.ts']));
    const rest = mutateGlobs('core-others');
    expect(rest).toContain('src/core/**/*.ts');
    expect(rest).toContain('!src/core/layout/**');
    expect(rest).not.toContain('!src/core/**');
    expect(() => mutateGlobs('nowhere')).toThrow(/nowhere/);
  });
});
