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

/**
 * Whether a change can alter how the game plays or judges music, so the auto-player check (`autoplay:check`) has
 * something to find: the core rules, the keyboard layer, the practice and learn sessions, pieces and the sweep itself.
 * `null` (no pull request) always plays. Workflows, docs, pictures and screens do not.
 */
export function musicChanged(files: readonly string[] | null): boolean {
  if (files === null) return true;
  return files.some((file) => /^(src[\\/](core|io)[\\/]|src[\\/]game[\\/](practice|learn)[\\/]|content[\\/]|tools[\\/]analysis[\\/]|package(-lock)?\.json$)/.test(file));
}

/**
 * Whether a change can alter a painted picture, so the art rules test (`test:art`) has something to find: the painters
 * and pixel kit, the layout, sky and world code, the rooms, the world content, the art and test tools and the packages.
 * `null` (no pull request) always paints.
 */
export function artChanged(files: readonly string[] | null): boolean {
  if (files === null) return true;
  return files.some((file) => /^(src[\\/](game[\\/](ui[\\/]pixel|room)|core[\\/](layout|sky|world))[\\/]|content[\\/]world[\\/]|public[\\/]|assets[\\/]|tools[\\/](art|test)[\\/]|package(-lock)?\.json$)/.test(file));
}
