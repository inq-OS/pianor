/**
 * The end-to-end tests in areas (docs/testing.md section 10). Each area is a Playwright project, so
 * `npm run test:e2e -- --project=editor` runs one area, and `npm run test:e2e:affected` runs the areas a change touches.
 *
 * A path pattern is a folder (ends in `/`), a file, or `*.ext` (any file with that ending). `areas.test.ts` checks that
 * every spec file is in exactly one area and that every pattern still names something, so a rename shows up at once.
 */

export interface E2eArea {
  /** Playwright project name. */
  name: string;
  /** Spec files in tests/e2e without `.spec.ts`; each spec belongs to exactly one area. */
  specs: string[];
  /** Paths whose change runs this area again. A path may belong to several areas. */
  sources: string[];
}

export const E2E_AREAS: E2eArea[] = [
  {
    name: 'practice',
    specs: ['practice', 'practice-tools', 'laps-in-a-row', 'teacher-plays', 'homework', 'microphone', 'beat-lane', 'onscreen-keyboard', 'key-lights', 'young-player', 'tempo', 'play-loop', 'analyze', 'kiur-door', 'learn', 'learn-stats', 'staff-focus', 'settings-bubble', 'power-user-autoplay', 'touch-practice', 'autotrainer', 'performance', 'mistakes', 'backing', 'band-room', 'keyboard-sound'],
    sources: [
      'src/game/PracticeScene.ts', 'src/game/BackingScene.ts', 'src/game/BandScene.ts', 'src/game/backing/', 'src/core/backing/', 'src/core/solo/', 'content/solo/', 'public/audio/saxophone/', 'src/game/band/', 'src/core/band/', 'content/backing/', 'src/io/audio/Band.ts', 'src/core/autotrain/', 'src/core/learn/performance.ts', 'src/core/learn/spots.ts', 'src/core/learn/grind.ts', 'src/core/learn/touchQuest.ts', 'src/game/GateChoiceScene.ts', 'src/game/ui/sharp/grindShapes.ts', 'src/game/KiurDoorScene.ts', 'src/game/AnalyzeScene.ts', 'src/core/analysis/', 'src/game/ResultsScene.ts', 'src/game/practice/',
      'src/game/ui/staff/', 'src/core/judge/', 'src/core/scoring/', 'src/core/transport/', 'src/core/layout/',
      'src/core/listen/', 'src/io/audio/mic/', 'src/io/audio/RoutedPiano.ts', 'src/io/audio/Metronome.ts', 'src/io/midi/KeyboardPiano.ts', 'src/core/young/', 'src/game/young/', 'src/game/ui/young/', 'src/game/ColourRowScene.ts', 'src/game/TeacherYoungScene.ts', 'src/game/teacher/youngForm.ts',
    ],
  },
  {
    name: 'staff',
    specs: ['twohands', 'chords', 'settings', 'grace-notes'],
    sources: ['src/game/SettingsScene.ts', 'src/game/StaffDemoScene.ts', 'src/game/ui/staff/', 'src/core/layout/'],
  },
  {
    name: 'menu',
    specs: ['progress', 'player-screens', 'entry', 'icon-buttons', 'room', 'piano-navigation', 'piano-in-play', 'piano-over-scenes', 'piano-bubble', 'kiur-window', 'kiur-alive', 'piece-map', 'next-suggestion', 'skill-chart', 'skills', 'road', 'teacher-plans', 'teacher-week', 'teacher-marks', 'teacher-cards', 'tempo-teacher', 'studio', 'test-screen', 'place-sounds', 'pieces', 'worksets', 'song-versions', 'drafts-bookmark', 'generator-bench', 'piano-setup', 'pieceInfo', 'piece-stats', 'songs', 'keyboard-navigation', 'adventure-script', 'errands-home', 'errands-room', 'snippet-missions', 'intro', 'hotspots', 'lighthouse', 'talk', 'fisherman', 'band-dance', 'band-sight', 'scene-walks', 'power-user-as-student', 'scene-cast', 'tug', 'exchange', 'last-word', 'teach', 'wanderer', 'teachers-helpers', 'estonian', 'note-trainer', 'note-drill', 'ear-trainer', 'shape-trainer', 'touch-trainer', 'chord-trainer', 'trainer-session', 'first-sight', 'teacher-sight', 'spot-the-slip', 'mend', 'mixed-bars', 'wrong-signature', 'transpose', 'endings', 'modes', 'steady', 'rhythm', 'ailments', 'band', 'lessons', 'kiur-asks', 'kiur-tunes', 'profile-password'],
    sources: [
      'src/game/MenuScene.ts', 'src/game/songVersions.ts', 'src/game/KeriMapScene.ts', 'src/game/adventure/', 'content/scenes/', 'content/actors/', 'content/scripts/', 'content/characters/', 'content/conversations/', 'content/challenge/', 'content/items/', 'src/core/item/', 'src/core/dialogue/', 'src/core/exchange/', 'src/core/lastword/', 'src/core/scene/', 'src/game/visit/', 'src/core/visit/', 'src/game/room/', 'src/core/room/', 'src/core/world/', 'content/world/', 'src/game/PiecesScene.ts', 'src/game/SongsScene.ts', 'src/game/SongScene.ts', 'src/game/songCatalogue.ts', 'src/core/song/', 'content/songs/', 'src/game/CreditsScene.ts', 'src/game/menu/', 'src/game/profile/',
      'src/game/ProfilesScene.ts', 'src/game/ProfileDashboardScene.ts', 'src/game/IntroScene.ts', 'src/game/intro/', 'src/core/intro/', 'content/intro/', 'src/game/NoteTrainerScene.ts', 'src/game/EarTrainerScene.ts', 'src/game/ShapeTrainerScene.ts', 'src/game/TouchTrainerScene.ts', 'src/game/FirstSightScene.ts', 'src/game/TeacherSightScene.ts', 'src/game/TransposeScene.ts', 'src/core/transpose/', 'src/game/EndingScene.ts', 'src/game/ModeScene.ts', 'src/game/SteadyScene.ts', 'src/core/steady/', 'src/game/RhythmScene.ts', 'src/core/rhythm/', 'src/game/quests/TuneRoundsScene.ts', 'src/game/quests/TwoLineRoundsScene.ts', 'src/core/ending/', 'src/core/mode/', 'src/core/ailment/', 'src/core/band/', 'content/band/', 'src/game/ui/pixel/ailmentArt.ts', 'src/core/sight/', 'src/core/generate/', 'src/game/ChordTrainerScene.ts', 'src/game/TrainerSummaryScene.ts', 'src/game/trainerSessionKeeper.ts', 'src/game/LessonBookScene.ts', 'src/game/LessonScene.ts', 'src/game/KiurAsksScene.ts', 'src/game/KiurTunesScene.ts', 'src/core/placing/', 'src/game/lessonContent.ts', 'src/core/lessons/', 'src/core/recall/', 'content/lessons/', 'src/core/plans/', 'content/curricula/', 'src/core/knowledge/', 'src/core/trainer/', 'content/trainer/', 'src/game/AdminScene.ts', 'src/game/GeneratorBenchScene.ts', 'src/game/PianoSetupScene.ts', 'src/core/piano/', 'src/io/midi/', 'src/game/bench/', 'src/io/admin/generatorMarks.ts', 'src/core/templates/', 'src/game/NameScene.ts', 'src/game/TeacherHomeScene.ts', 'src/home/', 'src/io/home/', 'tools/home/', 'src/core/errands/',
      'src/game/PieceMapScene.ts', 'src/game/TeacherLearnHelpScene.ts', 'src/game/teacher/learnHelpForm.ts', 'src/game/pieceMap/', 'src/core/suggest/', 'src/core/learn/pieceMap.ts', 'src/core/learn/sideQuests.ts', 'src/core/learn/touchQuest.ts', 'src/core/layout/pieceMap.ts', 'src/game/ui/sharp/pieceMapShapes.ts',
      'src/game/ProfileGateScene.ts', 'src/game/ProfilePasswordScene.ts', 'src/core/admin/profileLocks.ts', 'src/io/admin/profileLocks.ts',
      'src/game/pieceList.ts', 'src/profileSetup.ts', 'src/core/progression/', 'src/core/properties/', 'content/curriculum/', 'src/studio/', 'src/core/studio/', 'studio.html',
    ],
  },
  {
    name: 'story',
    specs: ['story-puzzle'],
    sources: ['src/game/StoryPuzzleScene.ts', 'src/core/story/', 'content/story/', 'src/game/adventure/', 'src/core/steady/', 'src/game/practice/PlaySession.ts'],
  },
  {
    name: 'editor',
    specs: ['editor', 'circle-of-fifths', 'write-by-playing', 'piano-in-maker', 'piano-in-forms'],
    sources: ['src/game/EditorScene.ts', 'src/game/editor/', 'src/core/editor/', 'src/game/CircleOfFifthsScene.ts', 'src/core/layout/circleOfFifths.ts', 'src/core/trainer/scaleChart.ts'],
  },
  {
    name: 'preview',
    specs: ['preview', 'analyse', 'audio-import'],
    sources: ['src/game/PreviewScene.ts', 'src/game/preview/', 'tools/piece/', 'tools/vite-pieces.ts', 'src/core/import/'],
  },
  {
    // Games of music traditions played from one page over a scene (ft_1_86 to ft_1_88).
    name: 'games',
    specs: ['boat-round', 'pass-the-ember', 'two-halves'],
    sources: [
      'src/core/boatround/', 'src/core/ember/', 'src/core/halves/', 'src/core/turns/', 'src/core/lastword/', 'src/core/dialogue/', 'src/game/adventure/', 'src/game/ui/staff/', 'content/scenes/', 'content/conversations/',
    ],
  },
  {
    name: 'dev',
    specs: ['autoplay', 'spike', 'debug-log', 'timing', 'system'],
    sources: ['src/dev/', 'content/dev/', 'src/spike/', 'spike.html', 'src/debugSetup.ts', 'src/core/debug/', 'src/timing/', 'timing.html', 'src/core/timing/', 'src/sysconfig/', 'system.html', 'src/core/system/'],
  },
  {
    // Screenshot tests against the one baseline per screen (d289); a screen without a baseline skips.
    name: 'visual',
    specs: ['visual', 'button-fit', 'toolbar', 'strip', 'bubble', 'screen-guard'],
    sources: ['src/game/'],
  },
];

/** A change here can break any screen: every area runs. Checked before the areas' own paths, so `src/io/` here wins. */
export const SHARED_PATHS: string[] = [
  'src/main.ts', 'src/appConfig.ts', 'src/config.ts', 'src/compose.ts', 'src/virtual-pieces.d.ts', 'src/virtual-keri.d.ts', 'src/vite-env.d.ts', 'tools/vite-keri.ts', 'tools/keri-painters.ts', 'tools/vite-keri-worker.ts',
  'src/game/BootScene.ts', 'src/game/context.ts', 'src/game/content.ts', 'src/game/ui/pixel/',
  'src/core/chart/', 'src/core/text/', 'src/core/random.ts', 'src/io/', 'content/pieces/', 'public/', 'index.html',
  'tests/e2e/helpers.ts', 'tests/e2e/targetView.ts', 'tools/e2e/', 'playwright.config.ts', 'vite.config.ts', 'tsconfig.json', 'package.json',
  'package-lock.json', '.github/',
];

/** A change here needs no end-to-end test (docs, unit tests and their fixtures, tools the game does not load). */
export const NO_E2E_PATHS: string[] = [
  'docs/', '*.md', '*.test.ts', 'tests/fixtures/', 'tests/golden/', 'tests/replays/', 'tests/helpers/', 'tests/contracts/',
  'tests/e2e/.gitkeep', 'tools/docs/', 'tools/generate/', '.claude/', '.githooks/', 'LICENSE', '.gitattributes', '.gitignore',
  'eslint.config.js',
];
