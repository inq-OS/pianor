import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** The relative module names a file imports or re-exports, and its JSON imports without attributes. */
function imports(file: string): { spec: string; json: boolean; attributes: boolean }[] {
  const text = readFileSync(file, 'utf8');
  const found = [...text.matchAll(/(?:^|\n)\s*(?:import|export)\s+(?:type\s+)?(?:[^;'"]*?\sfrom\s*)?(['"])(\.{1,2}\/[^'"]+)\1([^;\n]*)/g)].map((m) => ({ spec: m[2]!, json: m[2]!.endsWith('.json'), attributes: /\bwith\s*\{/.test(m[3]!) }));
  return [...found, ...[...text.matchAll(/import\(\s*(['"])(\.{1,2}\/[^'"]+)\1\s*\)/g)].map((m) => ({ spec: m[2]!, json: false, attributes: true }))];
}

describe('the Vite config and everything it imports', () => {
  it('imports with file extensions and JSON attributes, as the native config loader asks (vite warns at every start otherwise)', () => {
    const seen = new Set<string>();
    const open = [resolve('vite.config.ts')];
    const problems: string[] = [];
    while (open.length > 0) {
      const file = open.pop()!;
      if (seen.has(file) || !file.endsWith('.ts')) continue;
      seen.add(file);
      for (const { spec, json, attributes } of imports(file)) {
        if (json && !attributes) problems.push(`${file}: JSON import "${spec}" needs \`with { type: 'json' }\``);
        if (!/\.(ts|json)$/.test(spec)) problems.push(`${file}: import "${spec}" needs its file extension (.ts, or /index.ts for a folder)`);
        else open.push(resolve(dirname(file), spec));
      }
    }
    expect(seen.size).toBeGreaterThan(50);
    expect(problems).toEqual([]);
  });
});
