import { describe, expect, it } from 'vitest';
import { TUNABLES } from './tunables';

/**
 * A tunable's field copied into another constant when a module loads keeps the code's value for good, so a value set on the
 * System config page would change nothing there. Found in the source text: a constant at the start of a line that reads a
 * tunable field outside a function.
 */
const SOURCES = import.meta.glob<string>(['/src/**/*.ts', '!**/*.test.ts', '!/src/core/system/**'], { eager: true, query: '?raw', import: 'default' });

/** The game's own names for a rules object. */
const ALIASES: Readonly<Record<string, string>> = { TUG_RULES: 'DEFAULT_TUG_RULES', NOTE_RULES: 'RECORD_RULES' };

const FIELDS = new Set(TUNABLES.map((t) => t.source));
const ROOTS = new Set(TUNABLES.map((t) => /^\w+/.exec(t.source)![0]));

/** The copies in one file's text: `line: the constant`. */
function copiesIn(source: string): string[] {
  const found: string[] = [];
  let inConst = false;
  source.split('\n').forEach((line, i) => {
    if (/^\S/.test(line)) inConst = /^(export )?const \w/.test(line) || (inConst && /^[}\])]/.test(line));
    // an arrow's own parameter list is read at each call
    if (/^(export )?const \w+[^=]* = \(.*=>/.test(line)) inConst = false;
    if (!inConst || /^\s*(\*|\/)/.test(line)) return;
    // what stands before a function's arrow, or a getter, is read at load; what stands after it at each call
    const atLoad = line.split(/=>|\bget \w+\(|\bfunction\b/)[0]!;
    if (atLoad !== line) inConst = false;
    for (const [, root, rest] of atLoad.matchAll(/\b([A-Z][A-Z0-9_]*)((?:\.\w+|\[\d+\])+)/g)) {
      const name = ALIASES[root!] ?? root!;
      if (!ROOTS.has(name)) continue;
      const fields = [...FIELDS].filter((f) => f.startsWith(name));
      if (fields.some((f) => f === name + rest! || f.startsWith(`${name}${rest!}[`)) || /\.levels$/.test(rest!)) found.push(`${i + 1}: ${name}${rest!}`);
    }
    for (const [, root] of atLoad.matchAll(/\.\.\.([A-Z][A-Z0-9_]*)\b(?![.[])/g)) if (ROOTS.has(ALIASES[root!] ?? root!)) found.push(`${i + 1}: ...${root!}`);
  });
  return found;
}

describe('tunables read at call time (ft_1_63 rule 5)', () => {
  it('finds a copy, and lets a function, a getter and a field that is no tunable be', () => {
    expect(copiesIn('const A = 2 * EMBER_RULES.pace;')).toEqual(['1: EMBER_RULES.pace']);
    expect(copiesIn('const A = {\n  pace: EMBER_RULES.pace,\n};')).toEqual(['2: EMBER_RULES.pace']);
    expect(copiesIn('const A = TUG_RULES.levels;')).toHaveLength(1);
    expect(copiesIn('const A = { ...EMBER_RULES };')).toHaveLength(1);
    expect(copiesIn('const a = (pace = EMBER_RULES.pace) => pace;\nconst a = () => EMBER_RULES.pace;\nconst B = EMBER_RULES.rounds;\nfunction f() {\n  return EMBER_RULES.pace;\n}')).toEqual([]);
  });

  it('ft_1_63.AC4 no constant copies a tunable\'s value when the game loads', () => {
    const copies = Object.entries(SOURCES).flatMap(([file, source]) => copiesIn(source).map((c) => `${file}:${c}`));
    expect(Object.keys(SOURCES).length).toBeGreaterThan(500);
    expect(copies).toEqual([]);
  });
});
