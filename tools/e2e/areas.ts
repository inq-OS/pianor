import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * The end-to-end tests in areas (docs/testing.md section 10). Each area is a Playwright project, so
 * `npm run test:e2e -- --project=editor` runs one area, and `npm run test:e2e:affected` runs the areas a change touches.
 *
 * A path pattern is a folder (ends in `/`), a file, or `*.ext` (any file with that ending). `areas.test.ts` checks that
 * every spec file is in exactly one area and that every pattern still names something, so a rename shows up at once.
 *
 * One name a line, in the order of the alphabet: every pull request that adds a screen used to edit the same few long lines,
 * and this file stood in a quarter of all merge conflicts.
 */

export interface E2eArea {
  /** Playwright project name. */
  name: string;
  /** Spec files in tests/e2e without `.spec.ts`; each spec belongs to exactly one area. */
  specs: string[];
  /** The area of every spec file no other area names. */
  rest?: true;
  /** Runs beside other areas and claims no path: a file only such an area names runs every area. */
  beside?: true;
  /** Paths whose change runs this area again. A path may belong to several areas. */
  sources: string[];
}

const NAMED_AREAS: E2eArea[] = [
  {
    name: 'practice',
    specs: [
      'analyze',
      'autotrainer',
      'backing',
      'band-room',
      'beat-lane',
      'homework',
      'key-lights',
      'keyboard-sound',
      'kiur-door',
      'laps-in-a-row',
      'learn',
      'learn-stats',
      'microphone',
      'mistakes',
      'onscreen-keyboard',
      'performance',
      'play-loop',
      'power-user-autoplay',
      'practice',
      'practice-tools',
      'tempo-slide',
      'settings-bubble',
      'note-colours',
      'staff-focus',
      'teacher-plays',
      'tempo',
      'touch-practice',
      'young-player',
    ],
    sources: [
      'content/backing/',
      'content/solo/',
      'public/audio/saxophone/',
      'src/core/analysis/',
      'src/core/autotrain/',
      'src/core/backing/',
      'src/core/band/',
      'src/core/judge/',
      'src/core/layout/',
      'src/core/learn/grind.ts',
      'src/core/learn/performance.ts',
      'src/core/learn/spots.ts',
      'src/core/learn/steadyOffset.ts',
      'src/core/learn/touchQuest.ts',
      'src/core/listen/',
      'src/core/scoring/',
      'src/core/solo/',
      'src/core/transport/',
      'src/core/young/',
      'src/game/AnalyzeScene.ts',
      'src/game/BackingScene.ts',
      'src/game/BandScene.ts',
      'src/game/ColourRowScene.ts',
      'src/game/GateChoiceScene.ts',
      'src/game/KiurDoorScene.ts',
      'src/game/PracticeScene.ts',
      'src/game/ResultsScene.ts',
      'src/game/TeacherYoungScene.ts',
      'src/game/backing/',
      'src/game/band/',
      'src/game/practice/',
      'src/game/teacher/youngForm.ts',
      'src/game/ui/sharp/grindShapes.ts',
      'src/game/ui/staff/',
      'src/game/ui/young/',
      'src/game/young/',
      'src/io/audio/Band.ts',
      'src/io/audio/Metronome.ts',
      'src/io/audio/RoutedPiano.ts',
      'src/io/audio/mic/',
      'src/io/midi/KeyboardPiano.ts',
    ],
  },
  {
    name: 'staff',
    specs: [
      'chords',
      'grace-notes',
      'settings',
      'signs',
      'twohands',
    ],
    sources: [
      'src/core/layout/',
      'src/game/SettingsScene.ts',
      'src/game/StaffDemoScene.ts',
      'src/game/ui/staff/',
    ],
  },
  {
    // Everything on the way to the piano and round the island. Its specs are all those no other area names, and it runs for
    // every file no other area names, so a new spec, scene or folder needs no line here.
    name: 'menu',
    rest: true,
    specs: [],
    // only what another area names and the menu's tests need as well
    sources: [
      'content/conversations/',
      'content/scenes/',
      'src/core/band/',
      'src/core/dialogue/',
      'src/core/lastword/',
      'src/core/layout/pieceMap.ts',
      'src/core/learn/touchQuest.ts',
      'src/core/slow/',
      'src/core/steady/',
      'src/core/trainer/',
      'src/game/adventure/',
      'src/io/midi/',
    ],
  },
  {
    name: 'story',
    specs: [
      'story-puzzle',
    ],
    sources: [
      'content/story/',
      'src/core/slow/',
      'src/core/steady/',
      'src/core/story/',
      'src/game/StoryPuzzleScene.ts',
      'src/game/adventure/',
      'src/game/practice/PlaySession.ts',
    ],
  },
  {
    name: 'editor',
    specs: [
      'circle-of-fifths',
      'editor',
      'piano-in-forms',
      'piano-in-maker',
      'write-by-playing',
    ],
    sources: [
      'src/core/editor/',
      'src/core/layout/circleOfFifths.ts',
      'src/core/trainer/scaleChart.ts',
      'src/game/CircleOfFifthsScene.ts',
      'src/game/EditorScene.ts',
      'src/game/editor/',
    ],
  },
  {
    name: 'preview',
    specs: [
      'analyse',
      'audio-import',
      'preview',
    ],
    sources: [
      'src/core/import/',
      'src/game/PreviewScene.ts',
      'src/game/preview/',
      'tools/piece/',
      'tools/vite-pieces.ts',
    ],
  },
  {
    // Games of music traditions played from one page over a scene (ft_1_86 to ft_1_88), and bars traded there (ft_1_93).
    name: 'games',
    specs: [
      'boat-round',
      'pass-the-ember',
      'trading-bars',
      'two-halves',
      'what-now',
    ],
    sources: [
      'content/conversations/',
      'content/scenes/',
      'src/core/boatround/',
      'src/core/dialogue/',
      'src/core/ember/',
      'src/core/halves/',
      'src/core/lastword/',
      'src/core/trading/',
      'src/core/turns/',
      'src/game/adventure/',
      'src/game/ui/staff/',
    ],
  },
  {
    name: 'dev',
    specs: [
      'autoplay',
      'debug-log',
      'help',
      'report',
      'spike',
      'system',
      'timing',
    ],
    sources: [
      'content/dev/',
      'spike.html',
      'src/core/debug/',
      'src/core/help/',
      'src/core/report/',
      'src/core/system/',
      'src/core/timing/',
      'src/debugSetup.ts',
      'src/dev/',
      'src/game/ReportScene.ts',
      'src/game/HelpScene.ts',
      'src/game/help/',
      'src/game/report/',
      'src/io/report/',
      'src/spike/',
      'src/sysconfig/',
      'src/timing/',
      'system.html',
      'timing.html',
    ],
  },
  {
    // Screenshot tests against the one baseline per screen (d289); a screen without a baseline skips.
    name: 'visual',
    beside: true,
    specs: [
      'bubble',
      'button-fit',
      'screen-guard',
      'strip',
      'toolbar',
      'visual',
    ],
    sources: [
      'src/game/',
    ],
  },
];

/** Specs no area names go to the `rest` area. */
export function withRest(areas: E2eArea[], specs: string[]): E2eArea[] {
  const named = new Set(areas.flatMap((a) => a.specs));
  return areas.map((a) => (a.rest ? { ...a, specs: specs.filter((s) => !named.has(s)) } : a));
}

const specFiles = readdirSync(fileURLToPath(new URL('../../tests/e2e/', import.meta.url)));
export const E2E_AREAS: E2eArea[] = withRest(NAMED_AREAS, specFiles.filter((f) => f.endsWith('.spec.ts')).map((f) => f.slice(0, -'.spec.ts'.length)).sort());

/** A change here can break any screen: every area runs. Checked before the areas' own paths, so `src/io/` here wins. */
export const SHARED_PATHS: string[] = [
  '.github/',
  'content/pieces/',
  'index.html',
  'package-lock.json',
  'package.json',
  'playwright.config.ts',
  'public/',
  'src/appConfig.ts',
  'src/compose.ts',
  'src/config.ts',
  'src/core/chart/',
  'src/core/random.ts',
  'src/core/text/',
  'src/game/BootScene.ts',
  'src/game/content.ts',
  'src/game/context.ts',
  'src/game/ui/pixel/',
  'src/io/',
  'src/main.ts',
  'src/virtual-keri.d.ts',
  'src/virtual-pieces.d.ts',
  'src/vite-env.d.ts',
  'tests/e2e/helpers.ts',
  'tests/e2e/servers.ts',
  'tests/e2e/targetView.ts',
  'tools/e2e/',
  'tools/keri-painters.ts',
  'tools/vite-keri-worker.ts',
  'tools/vite-keri.ts',
  'tsconfig.json',
  'vite.config.ts',
];

/** A change here needs no end-to-end test (docs, unit tests and their fixtures, tools the game does not load). */
export const NO_E2E_PATHS: string[] = [
  '*.md',
  '*.test.ts',
  '.claude/',
  '.gitattributes',
  '.githooks/',
  '.gitignore',
  'LICENSE',
  'docs/',
  'eslint.config.js',
  'tests/contracts/',
  'tests/e2e/.gitkeep',
  'tests/fixtures/',
  'tests/golden/',
  'tests/helpers/',
  'tests/replays/',
  'tools/docs/',
  'tools/generate/',
];
