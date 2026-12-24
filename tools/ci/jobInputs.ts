import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, posix } from 'node:path';

/** A type-only import or export: gone when the code runs. */
const TYPES_ONLY = /^\s*(?:import|export)\s+type\s+(?:\{[^}]*\}|[\w$*\s]+?)\s*from\s*['"][^'"]+['"]/gm;
/** What any other import or export of a file of ours names. Read by its end alone, so nothing between the braces can hide one. */
const IMPORT = /\bfrom\s*['"](\.[^'"]+)['"]|\bimport\s*\(?\s*['"](\.[^'"]+)['"]/g;
/** A content file or folder a source or script names. A comment's mention counts too: rather one play too many. */
const CONTENT = /content\/[a-z]+(?:\/[a-z-]+(?:\.[a-z]+)*)?/g;

/** The file an import of `from` means, or null when there is none. */
function resolved(from: string, specifier: string): string | null {
  const path = posix.normalize(posix.join(dirname(from), specifier));
  return [path, `${path}.ts`, `${path}/index.ts`].find((p) => existsSync(p) && statSync(p).isFile()) ?? null;
}

export interface JobInputs {
  /** Every file the job runs, from the repository's root. */
  files: Set<string>;
  /** The content files and folders those files or the job's scripts name. */
  content: Set<string>;
  /** Imports that led to no file, as `from: specifier`; none while this reading is right. */
  lost: string[];
}

const scriptOf = (name: string): string => (JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> }).scripts[name] ?? '';

/** Follows the imports from `roots`, so what a job reads never has to be listed by hand and never goes stale. */
function follow(roots: readonly string[], scripts: string): JobInputs {
  const files = new Set<string>(), content = new Set<string>(), lost: string[] = [];
  const names = (text: string) => { for (const [name] of text.matchAll(CONTENT)) content.add(name); };
  names(scripts);
  const left = [...roots];
  for (let file = left.pop(); file !== undefined; file = left.pop()) {
    if (files.has(file)) continue;
    files.add(file);
    if (!file.endsWith('.ts')) continue;
    const text = readFileSync(file, 'utf8');
    names(text);
    for (const match of text.replace(TYPES_ONLY, '').matchAll(IMPORT)) {
      const specifier = (match[1] ?? match[2])!, target = resolved(file, specifier);
      if (target) left.push(target);
      else lost.push(`${file}: ${specifier}`);
    }
  }
  return { files, content, lost };
}

/**
 * What the CI `auto-player check` job reads: the sweep and the report of the grades beside the base. Run from the
 * repository's root; Node built-ins only (both run before `npm ci`).
 */
export function musicInputs(): JobInputs {
  return follow(['tools/analysis/autoplay-sweep-cli.ts', 'tools/analysis/grade-change-cli.ts'], `${scriptOf('autoplay:check')} ${scriptOf('autoplay:grades')}`);
}

/** What the CI `art rules` job reads: the test files the `test:art` script names (Vitest takes a name's end), all they paint and Vitest's setup file. */
export function artInputs(): JobInputs {
  const ends = scriptOf('test:art').split(/\s+/).filter((word) => word.endsWith('.test.ts'));
  const tests = ['src', 'tools'].flatMap((root) => readdirSync(root, { recursive: true, encoding: 'utf8' }).map((name) => `${root}/${name.replaceAll('\\', '/')}`))
    .filter((file) => ends.some((end) => file.endsWith(end)));
  return follow([...tests, 'tools/test/englishText.ts'], '');
}
