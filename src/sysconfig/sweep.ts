/**
 * Every module of the game's rules and its input and output, found by Vite's glob import, for the parameter sweep
 * (`src/core/system/parameters.ts`, ft_1_63). The screens' geometry (`core/layout`), text, pictures and the dev pages are
 * not system parameters and are left out, and so are the bug reports, which a release build is without (ft_1_16.AC4).
 */
import { parametersOf, type ParameterRow } from '../core/system/parameters';

// the two lists must stay the same: Vite reads them as literals
const modules = import.meta.glob<Record<string, unknown>>(
  ['/src/core/**/*.ts', '/src/io/**/*.ts', '!**/*.test.ts', '!**/*.d.ts', '!/src/core/layout/**', '!/src/core/text/**', '!/src/{core,io}/report/**', '!/src/io/mock/**'],
  { eager: true },
);
const sources = import.meta.glob<string>(
  ['/src/core/**/*.ts', '/src/io/**/*.ts', '!**/*.test.ts', '!**/*.d.ts', '!/src/core/layout/**', '!/src/core/text/**', '!/src/{core,io}/report/**', '!/src/io/mock/**'],
  { eager: true, query: '?raw', import: 'default' },
);

/** Every parameter, by area, then by file and its order in the file. */
export function sweepParameters(): ParameterRow[] {
  const rows = Object.keys(modules).sort().flatMap((file) => parametersOf(file, modules[file]!, sources[file] ?? ''));
  return rows.sort((a, b) => a.area.localeCompare(b.area) || 0);
}
