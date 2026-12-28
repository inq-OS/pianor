import { existsSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import type { Plugin } from 'vite';
import type { Chart, PieceMeta } from '../src/core/chart/index.ts';
import { formatDiagnostic, type Diagnostic } from '../src/core/piece/diagnostics.ts';
import { checkPieceFolder, listPieceFolders } from './piece/folder.ts';
import { previewHandler } from './piece/previewApi.ts';
import { madeDraftHandler } from './piece/madeDraftApi.ts';
import { loadLevelsFile } from './piece/levels.ts';
import { unlimitedLevels } from '../src/core/piece/levelsTable.ts';
import { staffDraws } from '../src/core/layout/drawable.ts';
import { difficultyOf, shownPoints } from '../src/core/difficulty/index.ts';
import { BAND_DIR, checkBandTune, listBandTunes } from './piece/band.ts';
import { contentStyles } from './piece/styles.ts';
import { approvedNumbers, gameNumber, placedMeta } from './corpus/gameNumber.ts';
import { bookPlace } from '../src/core/books/place.ts';
import { LESSON_TIES_FILE, tiesByPiece } from './corpus/lessonTies.ts';
import { PLACES_FILE, PRIVATE_PLACES_FILE, readPlaces } from './piece/outsidePlaces.ts';

const VIRTUAL_ID = 'virtual:pieces';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

/**
 * Makes `import pieces from "virtual:pieces"` give the game every piece in `content/pieces/`, compiled from ABC and
 * checked by the linter against its level, as `{ meta, chart }`. A piece with any compile or lint error is left out and
 * reported (and fails a production build). Every build carries the drafts too: the game offers them only on the dev server,
 * and to a superuser under the book's Drafts bookmark, where they are approved (ft_0_11 rule 5). `omittedIds` stays
 * for the ids a build leaves out (none today).
 * The pieces of the gitignored `private/pieces/` (imported scores, ft_Y_04 slice 2) come too, on this machine only: like an
 * own piece they are checked without the level limits on chords, accidentals and keys, and kept when they compile, their
 * lint problems only reported, never failing a build; one with the id of a piece above is left out.
 * The parts of the band's tunes (`content/band/`, ft_1_83) come as pieces too.
 * The approved numbers of the old teaching books (`content/corpus/`, ft_1_59 rule 7) come beside the pieces, as `bookNumbers`:
 * they belong to their book's shelf, so nothing that lists the pieces shows them. A number `content/pieces` already holds
 * (by its id, or by the place its meta names) is left out: one number is one piece, and that one is the student's.
 * A number of an old book, in either list, carries the lessons it leads to (`lessons`, ft_1_59 rule 12).
 * Each carries whether the staff can draw it (`drawn`), so the game need not lay out the whole book to list it.
 * The page reloads when a piece file changes. The dev server also answers the preview tool's requests (`previewApi.ts`).
 */
/** The end-to-end tests' own pieces, in their bundle only. */
export const E2E_PIECES = 'tests/fixtures/e2e/pieces';

export function piecesPlugin(piecesDir = 'content/pieces', levelsPath = 'content/curriculum/levels.json', privateDir: string | null = 'private/pieces', corpusDir = 'content/corpus'): Plugin {
  const dir = resolve(piecesDir);
  // the end-to-end tests run without it, so a machine's own pieces never change what they see
  const ownDir = privateDir === null ? null : resolve(privateDir);
  const levelsFile = resolve(levelsPath), bandDir = resolve(BAND_DIR), booksDir = resolve(corpusDir);
  const placesFiles = [...(ownDir === null ? [] : [PRIVATE_PLACES_FILE]), PLACES_FILE].map((p) => resolve(p));
  // a production build fails on a piece with an error; a build in mode development (the end-to-end tests' bundle,
  // playwright.config.ts) only warns, as the dev server does
  let approvedOnly = false;

  const collect = (): { pieces: { chart: Chart; [field: string]: unknown }[]; omittedIds: string[]; diagnostics: Diagnostic[] } => {
    const diagnostics: Diagnostic[] = [];
    const pieces: { chart: Chart; [field: string]: unknown }[] = [];
    const omittedIds: string[] = [];
    if (!existsSync(dir)) return { pieces, omittedIds, diagnostics };
    // the stars follow what exam boards say of a piece too, and on this machine the player's own plays (core_08 rule 26)
    const outside = readPlaces(placesFiles);
    const { levels, diagnostics: levelProblems } = loadLevelsFile(levelsFile);
    diagnostics.push(...levelProblems);
    for (const folder of listPieceFolders(dir)) {
      const check = checkPieceFolder(dir, folder, levels);
      diagnostics.push(...check.diagnostics);
      if (check.ok && check.compiled?.chart && check.compiled.meta) {
        pieces.push({ meta: check.compiled.meta, chart: check.compiled.chart, ...(check.difficulty ? { difficulty: shownPoints(check.compiled.meta.difficulty, check.difficulty, outside.get(check.compiled.meta.id)) } : {}) });
      }
    }
    // The end-to-end tests' own pieces (tests/fixtures/e2e/pieces: a grace-note drill, a song's parts), held to the same
    // rules and shown only in the tests' bundle, never in the game (PIANOR_E2E, playwright.config.ts)
    const testDir = process.env['PIANOR_E2E'] === '1' ? resolve(E2E_PIECES) : null;
    for (const folder of testDir === null ? [] : listPieceFolders(testDir)) {
      const check = checkPieceFolder(testDir!, folder, levels);
      diagnostics.push(...check.diagnostics.map((d) => ({ ...d, file: `${E2E_PIECES}/${d.file}` })));
      if (!check.ok || !check.compiled?.chart || !check.compiled.meta) continue;
      pieces.push({ meta: check.compiled.meta, chart: check.compiled.chart });
    }
    const taken = new Set([...listPieceFolders(dir), ...(testDir === null ? [] : listPieceFolders(testDir))]);
    // the parts of the band's tunes (ft_1_83), each a piece of its own
    for (const tune of listBandTunes(bandDir)) {
      const check = checkBandTune(bandDir, tune, levels);
      diagnostics.push(...check.diagnostics.map((d) => ({ ...d, file: `${BAND_DIR}/${d.file}` })));
      for (const { meta, chart, check: { difficulty } } of check.pieces) {
        taken.add(meta.id);
        pieces.push({ meta, chart, ...(difficulty ? { difficulty: shownPoints(meta.difficulty, difficulty, undefined) } : {}) });
      }
    }
    const free = unlimitedLevels(levels);
    for (const folder of ownDir === null ? [] : listPieceFolders(ownDir)) {
      const check = checkPieceFolder(ownDir!, folder, free);
      const { chart, meta } = check.compiled ?? {};
      if (!chart || !meta || meta.id !== folder) {
        // reported, never failing a build: the private folder is this machine's own
        diagnostics.push(...check.diagnostics.filter((d) => d.severity === 'error').map((d) => ({ ...d, severity: 'warning' as const, file: `${privateDir}/${d.file}` })));
        continue;
      }
      if (taken.has(meta.id)) {
        diagnostics.push({ severity: 'warning', file: `${privateDir}/${folder}`, message: `left out: content/pieces has a piece "${meta.id}" too` });
        continue;
      }
      pieces.push({ meta, chart, ...(check.difficulty ? { difficulty: shownPoints(meta.difficulty, check.difficulty, outside.get(meta.id)) } : {}) });
    }
    return { pieces, omittedIds, diagnostics };
  };

  /** The approved book numbers the pieces do not hold yet, each as the check of the books played it (`gameNumber`). */
  const collectBooks = (pieces: ReturnType<typeof collect>['pieces']): { pieces: { chart: Chart; [field: string]: unknown }[]; diagnostics: Diagnostic[] } => {
    const diagnostics: Diagnostic[] = [];
    const approved = approvedNumbers(booksDir);
    if (approved.length === 0) return { pieces: [], diagnostics };
    const placeKey = (meta: PieceMeta) => JSON.stringify(bookPlace(meta));
    const metas = pieces.map((p) => p['meta'] as PieceMeta);
    const ids = new Set(metas.map((m) => m.id)), places = new Set(metas.filter((m) => bookPlace(m)).map(placeKey));
    const { levels } = loadLevelsFile(levelsFile), outside = readPlaces(placesFiles);
    const ctx = { levels, styles: contentStyles };
    const found: { chart: Chart; [field: string]: unknown }[] = [];
    for (const piece of approved) {
      if (ids.has(piece.folder)) continue;
      const file = `${corpusDir}/${piece.book}/${piece.folder}`;
      const made = gameNumber(piece, ctx);
      if (!made.ok) {
        diagnostics.push(...made.reasons.map((message) => ({ severity: 'error' as const, file, message })));
        continue;
      }
      diagnostics.push(...made.check.diagnostics.map((d) => ({ ...d, file: `${corpusDir}/${piece.book}/${d.file}` })), ...made.left.map((message) => ({ severity: 'warning' as const, file, message })));
      const meta = placedMeta(piece, made, ctx), { chart } = made.check.compiled;
      if (!made.check.ok || !meta || !chart || places.has(placeKey(meta))) continue;
      found.push({ meta, chart, difficulty: shownPoints(meta.difficulty, difficultyOf(chart), outside.get(meta.id)) });
    }
    return { pieces: found, diagnostics };
  };

  const preview = () => previewHandler({ piecesDir: dir, levelsPath: levelsFile, modelsDirs: [resolve('private/models'), resolve('content/models')], privateDir: ownDir });

  return {
    name: 'pianor-pieces',
    configResolved(config) {
      approvedOnly = config.command === 'build' && config.mode !== 'development';
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : null;
    },
    load(id) {
      if (id !== RESOLVED_ID) return null;
      const { pieces, omittedIds, diagnostics } = collect();
      const books = collectBooks(pieces);
      diagnostics.push(...books.diagnostics);
      // the lessons each number of an old book leads to, whichever list holds it (ft_1_59 rule 12)
      const ties = tiesByPiece([...pieces, ...books.pieces].map((p) => ({ meta: p['meta'] as PieceMeta, chart: p.chart })));
      for (const p of [...pieces, ...books.pieces]) {
        const own = ties.get((p['meta'] as PieceMeta).id);
        if (own) p['lessons'] = own.ties;
      }
      let advice = 0;
      for (const d of diagnostics) {
        const text = formatDiagnostic(d);
        if (d.severity === 'error' && approvedOnly) this.error(text);
        // the authoring advice on shipped pieces (no cadence, fingering not checked, ...) is for the piece author: counted here,
        // listed by `npm run piece:lint`, in the build a student starts from only (the dev server lists them all). Errors, and anything about the machine's own private pieces, stay loud.
        else if (approvedOnly && d.severity === 'warning' && !d.file.startsWith(`${privateDir}/`)) advice++;
        else this.warn(text);
      }
      if (advice > 0) this.warn(`${advice} piece advice warning${advice === 1 ? '' : 's'}: \`npm run piece:lint\` lists them`);
      this.addWatchFile(levelsFile);
      this.addWatchFile(resolve(LESSON_TIES_FILE));
      for (const file of placesFiles) if (existsSync(file)) this.addWatchFile(file);
      // the staff's answer is the same on every machine, and laying out the whole book would hold up the start of the game
      const drawn = (all: typeof pieces) => JSON.stringify(all.map((p) => ({ ...p, drawn: staffDraws(p.chart) })));
      return `export default ${drawn(pieces)};\nexport const omittedIds = ${JSON.stringify(omittedIds)};\nexport const bookNumbers = ${drawn(books.pieces)};`;
    },
    configurePreviewServer(server) {
      // the end-to-end tests play a bundle on the preview server (playwright.config.ts), and `npm run start:local` serves the
      // game from it: a superuser's approval in the book is written into the piece's meta file there (ft_0_11 rule 5)
      server.middlewares.use(preview());
      // the generator workbench's drafts (ft_1_69 rule 7), shown after the next start: the bundle holds the pieces it was built with
      server.middlewares.use(madeDraftHandler(ownDir));
    },
    configureServer(server) {
      // The preview tool's two requests (piece list, approve or send back to draft). Dev server only (and the end-to-end
      // tests' preview server, above): a production build has no server to ask.
      server.middlewares.use(preview());
      server.middlewares.use(madeDraftHandler(ownDir));
      server.watcher.add([dir, bandDir, booksDir, ...(ownDir ? [ownDir] : []), levelsFile]);
      const reload = (file: string) => {
        if (!resolve(file).startsWith(dir) && !resolve(file).startsWith(bandDir) && !resolve(file).startsWith(booksDir) && !(ownDir && resolve(file).startsWith(ownDir)) && resolve(file) !== levelsFile) return;
        const module = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (module) server.moduleGraph.invalidateModule(module);
        // a draft the generator workbench just wrote shows on the next page load: reloading now would throw the superuser
        // out of the pairs they are marking (ft_1_69 rule 7)
        if (ownDir && /^made-/.test(relative(ownDir, resolve(file)))) return;
        server.ws.send({ type: 'full-reload' });
      };
      for (const event of ['add', 'change', 'unlink'] as const) server.watcher.on(event, reload);
    },
  };
}
