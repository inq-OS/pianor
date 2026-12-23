import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * Files a line-by-line rule already found nothing in, so the docs check, which runs after every piece of work, reads only
 * what changed. A file is known by its path and text together, and the store by the text of the rules, so a changed file, a
 * changed rule or a changed private word list is always read again. Only a clean result is kept: a finding is never hidden.
 */
export interface CleanFiles {
  /** Runs `check` on a file unless this rule already found this very text clean. */
  once: <T>(rule: string, file: string, text: string, check: () => T[]) => T[];
}

/** No memory: every file is read (the tests, CI, the privacy workflow and the hooks). */
export const READ_ALL: CleanFiles = { once: (_rule, _file, _text, check) => check() };

const hash = (...parts: string[]): string => {
  const h = createHash('sha256');
  for (const p of parts) h.update(`${p.length}:`).update(p);
  return h.digest('base64url');
};

/** A memory kept in the file `at`; `rules` is every text the result depends on besides the file itself. */
export function cleanFilesAt(at: string, rules: string[]): CleanFiles & { save: () => void } {
  const salt = hash(...rules);
  let known = new Set<string>();
  try {
    const stored = JSON.parse(readFileSync(at, 'utf8')) as { salt?: unknown; clean?: unknown };
    if (stored.salt === salt && Array.isArray(stored.clean)) known = new Set(stored.clean as string[]);
  } catch {
    // no store yet, or one cut short: every file is read
  }
  const clean = new Set<string>();
  return {
    once: (rule, file, text, check) => {
      const key = hash(rule, file, text);
      if (known.has(key)) {
        clean.add(key);
        return [];
      }
      const found = check();
      if (found.length === 0) clean.add(key);
      return found;
    },
    save: () => {
      mkdirSync(dirname(at), { recursive: true });
      writeFileSync(at, JSON.stringify({ salt, clean: [...clean] }));
    },
  };
}
