/**
 * The areas the weekly mutation run is split into (docs/testing.md section 12): one GitHub job each, of a similar size
 * (about 2,000 to 10,000 lines, fewer where many tests run the code), so the whole of src/core, src/io and tools/ is mutated in parallel within a few hours.
 * The last area of each root (`core-others`, `tools-rest`) takes every folder no other area names, so a new folder is
 * mutated without a change here. An area that gives folders away takes a new id: the report compares and keeps results by id
 * (`report.ts`).
 */
export interface AuditArea {
  readonly id: string;
  /** The folders (or single files, taken out of the area of their folder) this area mutates; a catch-all area names its root and takes what the other areas of that root leave. */
  readonly folders: readonly string[];
  readonly catchAll?: boolean;
  /** Only these lines (first and last) of the area's one file, for a file whose changes take longer than one job may. */
  readonly lines?: readonly [number, number];
}

export const AUDIT_AREAS: readonly AuditArea[] = [
  { id: 'layout', folders: ['src/core/layout'] },
  { id: 'editor-text', folders: ['src/core/editor', 'src/core/text'] },
  { id: 'import-trainer', folders: ['src/core/import', 'src/core/trainer'] },
  { id: 'progression', folders: ['src/core/progression'] },
  { id: 'chart', folders: ['src/core/chart'] },
  // The notation reader alone, in two parts: nearly every test of a piece runs it, so its changes cost twice the rest of the folder.
  { id: 'piece-abc-1', folders: ['src/core/piece/abc.ts'], lines: [1, 690] },
  { id: 'piece-abc-2', folders: ['src/core/piece/abc.ts'], lines: [691, 99_999] },
  { id: 'piece-errands', folders: ['src/core/piece', 'src/core/errands'] },
  { id: 'judge-learn', folders: ['src/core/judge', 'src/core/learn', 'src/core/timing'] },
  { id: 'autoplay', folders: ['src/core/autoplay'] },
  { id: 'templates', folders: ['src/core/templates'] },
  { id: 'world', folders: ['src/core/plans', 'src/core/generate', 'src/core/island', 'src/core/song', 'src/core/knowledge', 'src/core/exchange', 'src/core/recall', 'src/core/lessons'] },
  // Small folders, but every test that grades or fingers a piece runs them.
  { id: 'difficulty', folders: ['src/core/difficulty', 'src/core/analysis'] },
  { id: 'fingering', folders: ['src/core/fingering'] },
  { id: 'phrases', folders: ['src/core/phrases'] },
  { id: 'concepts', folders: ['src/core/concepts'] },
  { id: 'variation', folders: ['src/core/variation', 'src/core/curriculum', 'src/core/listen', 'src/core/transport'] },
  // Taken out of `core-others`, which grows with every new folder: at seven times its size its first run alone ran out of time.
  { id: 'band', folders: ['src/core/backing', 'src/core/band', 'src/core/solo', 'src/core/lastword', 'src/core/scene', 'src/core/sound', 'src/core/musicality'] },
  { id: 'voices', folders: ['src/core/voices', 'src/core/rhythm', 'src/core/sight', 'src/core/young', 'src/core/placing', 'src/core/transpose', 'src/core/story', 'src/core/dialogue'] },
  { id: 'studio', folders: ['src/core/studio', 'src/core/system', 'src/core/autotrain', 'src/core/admin', 'src/core/character', 'src/core/room', 'src/core/save', 'src/core/navigation'] },
  { id: 'core-others', folders: ['src/core'], catchAll: true },
  { id: 'io', folders: ['src/io'] },
  { id: 'tools-import', folders: ['tools/import'] },
  { id: 'tools-analysis', folders: ['tools/analysis', 'tools/corpus'] },
  { id: 'tools-rest', folders: ['tools'], catchAll: true },
];

/**
 * Files no area mutates: tests, the folders' index files, command-line entry points and Vite plugins (left out of the
 * coverage gate too: no unit test runs them), the UI text tables (data, not rules), this audit's own tools and the scan
 * cleaner, whose every test paints and cleans a page.
 */
const LEFT_OUT = [/\.test\.ts$/, /(^|\/)index\.ts$/, /(^|\/)(cli|[\w.-]+-cli)\.ts$/, /^tools\/vite-[\w-]+\.ts$/, /^src\/core\/text\/strings(\.\w+)?\.ts$/, /^tools\/test-audit\//, /^tools\/import\/clean\.ts$/];
const LEFT_OUT_GLOBS = ['!**/*.test.ts', '!**/index.ts', '!**/cli.ts', '!**/*-cli.ts', '!tools/vite-*.ts', '!src/core/text/strings*.ts', '!tools/test-audit/**', '!tools/import/clean.ts'];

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
    : AUDIT_AREAS.flatMap((a) => a.folders).filter((f) => isFile(f) && !area.folders.includes(f) && area.folders.some((own) => inFolder(f, own))).map((f) => `!${f}`);
  return [...area.folders.map((f) => (isFile(f) ? `${f}${area.lines ? `:${area.lines.join('-')}` : ''}` : `${f}/**/*.ts`)), ...others, ...filesOfOthers, ...LEFT_OUT_GLOBS];
};
