# Dependencies

Add an entry before adding any dependency: what it is for, licence, and why the platform API is not enough. Every dependency, tool and asset must have a FOSS-compatible licence (d068): code under MIT, BSD, ISC, Apache-2.0 or MPL-2.0; assets under CC0, CC-BY or CC-BY-SA; never NC, ND or personal-use-only licences. Versions below are as installed at scaffold time.

| Package | Version | Licence | Why |
|---|---|---|---|
| phaser | ^4.2.1 | MIT | Game framework: scenes, sprites, pixel-art scaling. See decision log: v4 chosen over v3 (latest stable line) |
| zod | ^4.6.5 | MIT | Schemas for chart, meta, save data and content |
| fsrs-rs `parameter_initialization.rs` (crate `fsrs` 5.2) | ported, not installed | BSD-3-Clause | The pretrain step of core_15 slice 4 (`src/core/recall/fit.ts`), ported to TypeScript with its licence notice in the file: `ts-fsrs` has no optimizer, and the packages that fit FSRS are in public beta or follow FSRS-7 |
| typescript | ^6.0.3 (dev) | Apache-2.0 | Strict typing |
| typescript-native (npm alias of typescript 7) | ^7.0.2 (dev) | Apache-2.0 | `npm run typecheck`: the native compiler checks the project in about 4 seconds instead of 19 on four cores. TypeScript 6 stays for ESLint (typescript-eslint) and knip, which use its library. Both ship a `tsc` command, so the script names the native one by path |
| vite | ^8.3.3 (dev) | MIT | Dev server and bundler |
| vitest | ^5.0.3 (dev) | MIT | Unit, golden and replay tests |
| @vitest/coverage-v8 | ^5.0.3 (dev) | MIT | Coverage report and 90% gate on src/core and tools/ |
| @vitest/coverage-istanbul | ^5.1.2 (dev) | MIT | The per-test coverage of the weekly test audit (`docs/testing.md` section 12): Istanbul keeps its counters in the test's own process, where a setup file can zero and read them around each test; V8's cannot be read per test |
| @stryker-mutator/core, @stryker-mutator/vitest-runner | ^10.1.1 (dev) | Apache-2.0 | Mutation testing in the weekly test audit (`docs/testing.md` section 12): which small injected bugs each test catches, so overlapping tests and missing checks are found by evidence. Vitest has none; checked against a hand-applied mutant under Vitest 5 |
| eslint, @eslint/js, typescript-eslint, globals (dev) | see package.json | MIT / BSD-2-Clause | Lint and import-boundary rules |
| knip | ^6.41.0 (dev) | ISC | `npm run analyze:unused`: unused files, exports and packages (d063) |
| jscpd | ^5.4.1 (dev) | MIT | `npm run analyze:dupes`: copy-paste detection (d063) |
| fast-check | ^4.10.2 (dev) | MIT | Property tests for tick math, staff positions and schema round-trips (added in ft_0_02) |
| @playwright/test | ^1.63.0 (dev) | Apache-2.0 | End-to-end and screenshot tests in a real Chromium (added in ft_0_09b). Downloads browsers to `%LOCALAPPDATA%\ms-playwright` (about 700 MB with the headless shell and ffmpeg) |
| tsx | ^4.23.15 (dev) | MIT | Runs the `tools/` scripts |
| esbuild | ^0.28.2 (dev) | MIT | Already in the tree under tsx and Vite's tools; `tools/vite-keri.ts` bundles and tree-shakes each picture's painting code to key its cache on what that picture really uses, so an unrelated edit to a shared file repaints nothing |
| @types/node (dev) | see package.json | MIT | Types for tools and config |
| remark, remark-frontmatter, remark-validate-links, vfile | ^15, ^5, ^13, ^6 (dev) | MIT | `docs:check` (d041): a real markdown syntax tree, and the check that links point at files and headings that exist. Used through their API from `tools/docs/` (no CLI) |
| jpeg-js | ^0.4.4 (dev) | BSD-3-Clause | Decodes a phone photo of a sheet for the photo cleaning of `npm run piece:photo` (ft_Y_04 slice 3, `tools/import/clean.ts`); Node has no image decoder, and ImageMagick would be a second program to install |
| fast-png | ^8.0.0 (dev) | MIT | Reads a scanned PNG and writes the cleaned picture Audiveris reads (same use as jpeg-js) |
| pdfjs-dist | ^6.5.438 | Apache-2.0 | Shows the pages of a sheet-music PDF in the piece maker's import and renders the chosen ones as pictures for each part's strip behind the staff (ft_Y_04 slice 6); a browser cannot draw a PDF page to a canvas by itself. Loaded only when a PDF is chosen, in its own chunk |
| @noble/hashes | 2.4.0 | MIT | SHA-256 and HMAC-SHA256 for the signed calls of the home port (SEC-07, `src/io/home/sign.ts`): the phone page runs on plain HTTP, where browsers give no `crypto.subtle`; audited, no dependencies, and the Node server uses the same module so both sides sign alike |
| @noble/ciphers | 2.4.0 | MIT | AES-256-CBC for the sealed bodies of the home port (SEC-08, `src/io/home/seal.ts`): a page on plain HTTP has no `crypto.subtle`; audited, by the author of @noble/hashes, no dependencies, and the Node server uses the same module so both sides seal alike |
| uqr | 0.1.3 | MIT | Encodes the pairing code of errands from home (ft_Y_17) as a QR code the teacher's Home page draws (`src/game/teacher/homeQr.ts`); no dependencies, about 10 KB, and its encoder is Project Nayuki's well-tested one. A browser has no QR encoder, and writing one (Reed-Solomon, masks) is more to test than to import |
| ts-fsrs | 6.0.1 | MIT | The FSRS schedule of the recall cards (core_15, d327): each card's stability and difficulty at a 90 percent recall target, from the rating and the days since the last review. The platform has no scheduler, and FSRS's formulas and fitted default parameters are a model to import, not to rewrite and test by hand; one dependency. Only `src/core/recall/fsrs.ts` imports it (a test keeps that). Needs Node 24, as the project does; it brings `@open-spaced-repetition/srs-kit` (BSD-3-Clause) |
| onnxruntime-web | ^1.31.1 (dev) | MIT | Runs the Basic Pitch model in the browser for the audio source of the import studio (ft_Y_23, ft_Y_24): `src/io/audio/transcribe.ts`, imported only by the audio import utility (`npm run audio-import`, `tools/audio-import/`), so its WebAssembly (about 15 MB) is in no production build or release zip. The platform has no neural-network runtime |
| guitarpro-parser | 2.0.0 (dev) | Apache-2.0 | Reads Guitar Pro 3 to 8 tabs (`.gp3`, `.gp4`, `.gp5`, `.gpx`, `.gp`) for the tab reader (ft_1_58 rule 7, `tools/import/guitarpro.ts`), only in `tools/`; brings `fflate` (MIT). Read 149 of 176 open test tabs as is, 169 with the reader's two forgiving retries; the 7 left are effects files that use marks it does not know. alphaTab (MPL-2.0) reads the same but is a whole renderer and player, about twenty times the size |
| Audiveris (Java program, optional, not in package.json; installed separately by hand) | 5.11 | AGPL-3.0 | Optical music recognition for `npm run piece:photo` (ft_Y_04 slice 3): a separate program the menu starts and whose MusicXML it reads; never bundled, linked or copied, so the AGPL does not reach this repo. |
| homr (Python program, optional, not in package.json; installed separately by hand) | 0.6 | AGPL-3.0 | Optical music recognition for single photos when `HOMR` names it (ft_Y_04.AC34): a separate program the importer starts and whose MusicXML it reads; never bundled, linked or copied, so the AGPL does not reach this repo. |
| abcjs (not in package.json; loaded by the review board page from the jsdelivr CDN, pinned) | 6.7.2 | MIT | Draws a draft piece's ABC as a sheet on the phone review board (`npm run piece:board`, au10); the game's own staff needs Phaser and a build, too much for a page in the Claude app. Never used by the game |

Assets (not packages): the piano samples are CC BY 3.0, listed with credit in `docs/assets.md`. No new npm packages were added for sound; it uses the Web Audio API directly.

Licence of Pianor itself: MIT (code). Original pieces: CC0 or CC-BY, recorded per piece. ft_0_12 added no packages (seeded random numbers are a few lines in `src/core/random.ts`; the command line uses Node's `util.parseArgs`). A local-only, gitignored `private/` folder may use code under other licences; nothing committed may import it (see `docs/decisions/workflow.md#d026`).

## TODO

Work tags ([how-we-work.md](how-we-work.md)); the closed issue in brackets keeps the earlier discussion.

- TODO(R2): clear the 18 moderate `npm audit` advisories in the dev tooling (eslint, `@eslint/js`, typescript-eslint, remark-validate-links and their `minimatch` and `glob`) by upgrading one at a time with `npm run check` green after each; decide on any without a fix; never `npm audit fix --force`, and no TypeScript major.
