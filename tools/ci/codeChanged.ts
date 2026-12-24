import { artInputs, musicInputs, type JobInputs } from './jobInputs.ts';

/**
 * Whether a change needs the code steps of the CI `static checks` and `unit tests` jobs (typecheck, lint, tests, build) or only the docs steps:
 * `files` is what a pull request changed, null for a run with no pull request (the daily check of `main`, a manual run),
 * which always checks the code. A file under `docs/` or any Markdown file is docs. Node built-ins only: the job runs it
 * with `node --experimental-strip-types` before `npm ci` (d090).
 */
export function codeChanged(files: readonly string[] | null): boolean {
  if (files === null) return true;
  return files.some((file) => !/^docs[\\/]|\.md$/.test(file));
}

/** The game's words: jobs load them, but only a word taken away could stop one, and the unit tests and the typecheck find that. */
const WORDS = /^src\/core\/text\/strings(\.\w+)?\.ts$/;

/** Whether one of `files` is something a job reads, or matches `always`: folders read as data, the job's own tools, the packages. */
function reads(files: readonly string[], { files: run, content }: JobInputs, always: RegExp): boolean {
  return files.map((file) => file.replaceAll('\\', '/')).some((file) =>
    always.test(file) || (run.has(file) && !WORDS.test(file)) || [...content].some((name) => file === name || file.startsWith(`${name}/`)));
}

/**
 * Whether a change can alter what the auto-player check (`autoplay:check`) finds: a file the sweep runs or content it
 * reads (`musicInputs`), its own folder, the packages or the compiler's settings. A deleted file counts by the file that no longer imports it.
 * `null` (no pull request) always plays.
 */
export function musicChanged(files: readonly string[] | null): boolean {
  return files === null || reads(files, musicInputs(), /^(tools\/analysis\/|(package(-lock)?|tsconfig)\.json$)/);
}

/**
 * Whether a change can alter what the art rules test (`test:art`) finds: a painter or other file it runs (`artInputs`),
 * the world content, pictures read as files, the art and test tools, the packages or the settings. `null` (no pull request) always paints.
 */
export function artChanged(files: readonly string[] | null): boolean {
  return files === null || reads(files, artInputs(), /^(content\/world\/|public\/|assets\/|tools\/(art|test)\/|vite\.config\.ts$|(package(-lock)?|tsconfig)\.json$)/);
}
