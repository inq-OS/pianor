/**
 * The areas the weekly mutation run is split into (docs/testing.md section 12): one GitHub job each, of a similar size
 * (about 4,000 to 10,000 lines), so the whole of src/core, src/io and tools/ is mutated in parallel within a few hours.
 * The last area of each root (`core-rest`, `tools-rest`) takes every folder no other area names, so a new folder is
 * mutated without a change here.
 */
export interface AuditArea {
  readonly id: string;
  /** The folders (or single files, taken out of the area of their folder) this area mutates; a catch-all area names its root and takes what the other areas of that root leave. */
  readonly folders: readonly string[];
  readonly catchAll?: boolean;
}

export const AUDIT_AREAS: readonly AuditArea[] = [
  { id: 'layout', folders: ['src/core/layout'] },
  { id: 'editor-text', folders: ['src/core/editor', 'src/core/text'] },
  { id: 'import-trainer', folders: ['src/core/import', 'src/core/trainer'] },
  // progression, piece, errands and chart together (about 8,800 lines) did not finish within GitHub's six-hour job limit.
  { id: 'progression-chart', folders: ['src/core/progression', 'src/core/chart'] },
  // The notation reader alone: nearly every test of a piece runs it, so its changes cost twice the rest of the folder.
  { id: 'piece-abc', folders: ['src/core/piece/abc.ts'] },
  { id: 'piece-errands', folders: ['src/core/piece', 'src/core/errands'] },
  { id: 'judge-play', folders: ['src/core/judge', 'src/core/autoplay', 'src/core/templates', 'src/core/learn', 'src/core/timing'] },
  { id: 'world', folders: ['src/core/plans', 'src/core/generate', 'src/core/island', 'src/core/song', 'src/core/knowledge', 'src/core/exchange', 'src/core/recall', 'src/core/lessons'] },
  { id: 'core-rest', folders: ['src/core'], catchAll: true },
  { id: 'io', folders: ['src/io'] },
  { id: 'tools-import', folders: ['tools/import', 'tools/analysis', 'tools/corpus'] },
  { id: 'tools-rest', folders: ['tools'], catchAll: true },
];

/**
 * Files no area mutates: tests, the folders' index files, command-line entry points and Vite plugins (left out of the
 * coverage gate too: no unit test runs them), the UI text tables (data, not rules) and this audit's own tools.
 */
const LEFT_OUT = [/\.test\.ts$/, /(^|\/)index\.ts$/, /(^|\/)(cli|[\w.-]+-cli)\.ts$/, /^tools\/vite-[\w-]+\.ts$/, /^src\/core\/text\/strings(\.\w+)?\.ts$/, /^tools\/test-audit\//];
const LEFT_OUT_GLOBS = ['!**/*.test.ts', '!**/index.ts', '!**/cli.ts', '!**/*-cli.ts', '!tools/vite-*.ts', '!src/core/text/strings*.ts', '!tools/test-audit/**'];

const isFile = (path: string): boolean => path.endsWith('.ts');
const inFolder = (file: string, folder: string): boolean => file === folder || file.startsWith(`${folder}/`);

/** The area that mutates a source file (forward slashes, relative to the repository), or null when none does. */
export const areaOf = (file: string): string | null => {
  if (!file.endsWith('.ts') || LEFT_OUT.some((re) => re.test(file))) return null;
  const alone = AUDIT_AREAS.find((a) => a.folders.includes(file));
  if (alone) return alone.id;
  const named = AUDIT_AREAS.find((a) => !a.catchAll && a.folders.some((f) => inFolder(file, f)));
  if (named) return named.id;
  return AUDIT_AREAS.find((a) => a.catchAll && a.folders.some((f) => inFolder(file, f)))?.id ?? null;
};

/** StrykerJS `mutate` globs for an area: its folders, less the files left out and, for a catch-all, the other areas' folders. */
export const mutateGlobs = (id: string): string[] => {
  const area = AUDIT_AREAS.find((a) => a.id === id);
  if (!area) throw new Error(`no audit area "${id}"; the areas are ${AUDIT_AREAS.map((a) => a.id).join(', ')}`);
  const others = area.catchAll
    ? AUDIT_AREAS.filter((a) => !a.catchAll).flatMap((a) => a.folders).filter((f) => area.folders.some((root) => inFolder(f, root))).map((f) => (isFile(f) ? `!${f}` : `!${f}/**`))
    : [];
  const filesOfOthers = area.catchAll
    ? []
    : AUDIT_AREAS.filter((a) => a.id !== id).flatMap((a) => a.folders).filter((f) => isFile(f) && area.folders.some((own) => inFolder(f, own))).map((f) => `!${f}`);
  return [...area.folders.map((f) => (isFile(f) ? f : `${f}/**/*.ts`)), ...others, ...filesOfOthers, ...LEFT_OUT_GLOBS];
};
