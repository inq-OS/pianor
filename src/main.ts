import Phaser from 'phaser';
import { keyFor } from './core/piano/standIn';
import { StandInKeyboard } from './io/StandInKeyboard';
import { KeyGate } from './io/KeyGate';
import { appConfig } from './appConfig';
import { ArtDemoScene } from './game/ArtDemoScene';
import { KiurDoorScene } from './game/KiurDoorScene';
import { browserLeaving, leaveGame } from './io/leave';
import { GoodbyeScene } from './game/GoodbyeScene';
import { GateChoiceScene } from './game/GateChoiceScene';
import { HomeworkCardScene } from './game/HomeworkCardScene';
import { LearnResumeScene } from './game/LearnResumeScene';
import { TrainerSummaryScene } from './game/TrainerSummaryScene';
import { EarSessionScene } from './game/EarSessionScene';
import { EarStatsScene } from './game/EarStatsScene';
import { EditorLeaveScene } from './game/EditorLeaveScene';
import { Help } from './game/help/Help';
import { HelpScene } from './game/HelpScene';
import { IntroScene } from './game/IntroScene';
import { ReportScene } from './game/ReportScene';
import { Reports } from './game/report/reports';
import { createReportDesk } from './io/report/reportDesk';
import { debugLog } from './core/debug/debugLog';
import { CircleOfFifthsScene } from './game/CircleOfFifthsScene';
import { BootScene } from './game/BootScene';
import { CONTEXT_KEY, MIDI_CHANGED, type GameContext } from './game/context';
import { STAFF_FONT } from './game/ui/staff/staffFont';
import { PlaceSounds } from './game/placeSounds';
import { SoundEffects } from './game/soundEffects';
import { watchErrandsOverPlay } from './game/errandsOverPlay';
import { watchErrandTakeover } from './game/errandTakeover';
import { isOpenOverlay } from './game/scenes';
import { lookNow } from './game/visit/lookNow';
import { createPowerUsers } from './io/admin/powerUsers';
import { createCastDefaults } from './io/admin/castDefaults';
import { createGeneratorMarks } from './io/admin/generatorMarks';
import { createPowerUserLock } from './io/admin/powerUserLock';
import { stopOnEscape } from './io/autoplay/escapeStops';
import { setSceneryStill } from './game/motion';
import { MenuScene } from './game/MenuScene';
import { PracticeScene } from './game/PracticeScene';
import { ResultsScene } from './game/ResultsScene';
import { AnalyzeScene } from './game/AnalyzeScene';
import { LearnStatsScene } from './game/LearnStatsScene';
import { PieceMapReadScene } from './game/PieceMapReadScene';
import { PieceMapScene } from './game/PieceMapScene';
import { StaffDemoScene } from './game/StaffDemoScene';
import { CreditsScene } from './game/CreditsScene';
import { KeriMapScene } from './game/KeriMapScene';
import { adventureScenes } from './game/adventure/adventureScenes';
import { ProfilesScene } from './game/ProfilesScene';
import { ProfileDashboardScene } from './game/ProfileDashboardScene';
import { NoteTrainerScene } from './game/NoteTrainerScene';
import { EarTrainerScene } from './game/EarTrainerScene';
import { BackingScene } from './game/BackingScene';
import { BandScene } from './game/BandScene';
import { OwnChordsScene } from './game/OwnChordsScene';
import { ShapeTrainerScene } from './game/ShapeTrainerScene';
import { TouchTrainerScene } from './game/TouchTrainerScene';
import { ColourRowScene } from './game/ColourRowScene';
import { ColourShelfScene } from './game/ColourShelfScene';
import { FirstSightScene } from './game/FirstSightScene';
import { MendScene } from './game/MendScene';
import { BirdCallScene } from './game/BirdCallScene';
import { SoftScene } from './game/SoftScene';
import { AnswerScene } from './game/AnswerScene';
import { MemoryScene } from './game/MemoryScene';
import { EndingScene } from './game/EndingScene';
import { SteadyScene } from './game/SteadyScene';
import { ByEarScene } from './game/ByEarScene';
import { JoinedScene } from './game/JoinedScene';
import { SlowScene } from './game/SlowScene';
import { RhythmScene } from './game/RhythmScene';
import { ModeScene } from './game/ModeScene';
import { TransposeScene } from './game/TransposeScene';
import { MixedBarsScene } from './game/MixedBarsScene';
import { WrongSignatureScene } from './game/WrongSignatureScene';
import { SpotTheSlipScene } from './game/SpotTheSlipScene';
import { ChordTrainerScene } from './game/ChordTrainerScene';
import { LessonBookScene } from './game/LessonBookScene';
import { OriginalBookScene } from './game/OriginalBookScene';
import { LessonScene } from './game/LessonScene';
import { KiurAsksScene } from './game/KiurAsksScene';
import { KiurTunesScene } from './game/KiurTunesScene';
import { TeacherSightScene } from './game/TeacherSightScene';
import { TeacherStartLevelsScene } from './game/TeacherStartLevelsScene';
import { AdminScene } from './game/AdminScene';
import { AdminPlayersScene } from './game/AdminPlayersScene';
import { AdminPlayerScene } from './game/AdminPlayerScene';
import { LookScene } from './game/LookScene';
import { NameScene } from './game/NameScene';
import { SongScene } from './game/SongScene';
import { SongsScene } from './game/SongsScene';
import { PiecesScene } from './game/PiecesScene';
import { SettingsScene } from './game/SettingsScene';
import { BeatLanesScene } from './game/BeatLanesScene';
import { createSoundAndInput } from './compose';
import { createSystemConfigStore, postConfigBackup } from './io/admin/systemConfigStore';
import { browserConfigChannel, TrialKeeper } from './io/admin/trialKeeper';
import { observe, WEATHER_RULES, WEATHER_SOURCES } from './core/sky/climate';
import { onlineDays } from './io/weather/onlineWeather';
import { exportSystemConfig } from './core/system/systemConfig';
import { pianoKeysOn } from './core/learn/progress';
import { showTrialPrompt } from './trialPrompt';
import { playerRange } from './core/system/systemConfig';
import { CLICK_FROM, keysLateMs } from './core/transport/latency';
import { createTimingStore } from './io/debug/timingStore';
import { postLogFile } from './io/debug/logFiles';
import { diskCopyWatch } from './io/admin/diskCopyWatch';
import type { PlayTimingLog } from './core/timing/midiLog';
import { sessionWorthKeeping } from './core/timing/logFile';
import { startDebug } from './debugSetup';
import { chooseStore, createMemoryProfileService, createProfileService } from './profileSetup';
import { MemoryStore } from './io/storage/MemoryStore';
import { OwnPieces } from './game/editor/OwnPieces';
import { OwnSongs } from './game/OwnSongs';
import { bundledPieceSources, bundledSongFiles } from './game/content';
import { PieceCatalogue } from './game/pieceCatalogue';
import { SongCatalogue } from './game/songCatalogue';
import { browserTextFiles } from './io/files/textFiles';
import { EditorScene } from './game/EditorScene';
import { AdminGateScene } from './game/AdminGateScene';
import { ProfileGateScene } from './game/ProfileGateScene';
import { ProfilePasswordScene } from './game/ProfilePasswordScene';
import { AdminPasswordScene } from './game/AdminPasswordScene';
import { TeacherGateScene } from './game/TeacherGateScene';
import { PowerUserGateScene } from './game/PowerUserGateScene';
import { TeacherPasswordScene } from './game/TeacherPasswordScene';
import { TeacherScene } from './game/TeacherScene';
import { TeacherPieceScene } from './game/TeacherPieceScene';
import { TeacherTestsScene } from './game/TeacherTestsScene';
import { TeacherCalendarScene } from './game/TeacherCalendarScene';
import { TeacherRequestScene } from './game/TeacherRequestScene';
import { TeacherStatsScene } from './game/TeacherStatsScene';
import { TeacherSkillsScene } from './game/TeacherSkillsScene';
import { TeacherNotesScene } from './game/TeacherNotesScene';
import { TeacherPlansScene } from './game/TeacherPlansScene';
import { TeacherMarksScene } from './game/TeacherMarksScene';
import { TeacherCardsScene } from './game/TeacherCardsScene';
import { TestScene } from './game/TestScene';
import { RoadScene } from './game/RoadScene';
import { TeacherHelperScene } from './game/TeacherHelperScene';
import { TeacherSnippetScene } from './game/TeacherSnippetScene';
import { TeacherHomeScene } from './game/TeacherHomeScene';
import { TeacherCastScene } from './game/TeacherCastScene';
import { PianoSetupScene } from './game/PianoSetupScene';
import { AdminCastScene } from './game/AdminCastScene';
import { GeneratorBenchScene } from './game/GeneratorBenchScene';
import { TeacherKeyLightsScene } from './game/TeacherKeyLightsScene';
import { TeacherYoungScene } from './game/TeacherYoungScene';
import { TeacherLearnHelpScene } from './game/TeacherLearnHelpScene';
import { createTeacherDesk } from './io/teacher/teacherDesk';
import { createAdminAccess } from './io/admin/adminAccess';
import { createProfileLocks } from './io/admin/profileLocks';
import { canvasSize } from './core/layout/canvasSize';
import { frameFits } from './core/layout/frame';
import { displayText, setLanguage } from './core/text/language';
import { t } from './core/text/strings';
import { C, css } from './game/ui/pixel/palette';
import { levelWith } from './core/island/company';
import { playingAt } from './core/voices';
import { comingLines, linesFromStudent } from './game/humming';
import { comingPieces } from './game/pieceMap/hand';
import { loadStaffFont } from './game/ui/staff/staffFont';
import { gameLoopConfig, keepStepping } from './game/gameLoop';
import { pageNotices, startOrCover, watchErrors, watchRejections } from './startNotice';
import { SaveSign } from './game/saveSign';
import { createPieceApprovals } from './io/admin/pieceApprovals';
import { createVersionsRecord } from './io/admin/versionsByHand';
import { studioPreview } from './studio/preview';

/** The sign left of the gear: a save or a disk copy that failed, and an error nobody caught once the game is up (d286). */
const saveSign = new SaveSign();
let gameUp = false;

/** Takes away the picture the page shows while the game loads (`index.html`). */
function removeSplash(): void {
  document.getElementById('splash')?.remove();
}

async function startGame(): Promise<void> {
  const keyboardHost = document.getElementById('keyboard')!;
  const params = new URLSearchParams(window.location.search);
  // the debug log (ft_Y_15) starts first, so an error while the game starts is in it: bug reports carry it (ft_1_16); a release
  // build, which has no reports, keeps one only with `?debug=1`. Written out here so the bundler drops the reports from it.
  const reporting = import.meta.env.VITE_PIANOR_RELEASE !== '1';
  const debug = appConfig.flags.debug || reporting ? startDebug(appConfig.flags.debug) : null;
  setLanguage(appConfig.flags.language);
  // the page says which language it is in, so the browser (a screen reader, its spelling) reads it right
  document.documentElement.lang = appConfig.flags.language;
  setSceneryStill(appConfig.theme.reducedMotion);

  // Composition root: inputs exist at once (on-screen + computer keyboard); real MIDI joins when the browser allows it.
  const { audio, inputs, midiLog, touch, cast, pianos, time } = createSoundAndInput(keyboardHost, { waitForSound: true });
  // Autoplay (ft_Y_09, dev only) plays with a player and pieces that live in memory only: nothing real is read or written.
  const autoplay = import.meta.env.DEV ? appConfig.flags.autoplay : null;
  const store = autoplay ? new MemoryStore() : (await chooseStore()).store;
  const ownPieces = await OwnPieces.load(store);
  const ownSongs = await OwnSongs.load(store);
  // Drafts: on in a dev server (not `npm run start`), and in `npm run start` only when the admin page turned them on.
  const admin = createAdminAccess(store);
  const adminSettings = await admin.settings();
  await pianos.load(store);
  // the System config page's values (ft_1_63, d368) go into the rules before any of them runs
  // a value being tried (rule 9) is live from the moment the System config page tries it, in this tab too, and the game asks
  // when its time is up; an unanswered question reverts it
  // the lost-save sign (one picture left of the gear on every screen); the game's disk copies report to it once any was kept (d286)
  const diskCopy = diskCopyWatch(store, saveSign);
  const systemConfig = new TrialKeeper({
    store: createSystemConfigStore(store), channel: autoplay ? { announce: () => undefined, listen: () => undefined, close: () => undefined } : browserConfigChannel(),
    onSaved: (config) => void postConfigBackup(exportSystemConfig(config)),
    onAsk: (revertAt) => showTrialPrompt(revertAt, {
      title: t('systemTrial.title'), revert: t('systemTrial.revert', { seconds: '{seconds}' }), more: t('systemTrial.more'),
    }, { font: STAFF_FONT, back: css(C.night), ink: css(C.cream), accent: css(C.orangeLight) }, (answer) => void systemConfig.answer(answer)),
  });
  await systemConfig.start();
  // the real weather over Keri, an experiment a grown-up switches on there (ft_1_14.AC12)
  const online = WEATHER_RULES.source === WEATHER_SOURCES.online && !autoplay ? onlineDays() : null;
  // the MIDI timing log (ft_Y_27 rule 1): on unless the timing page switched it off; every screen's keys and each piece played
  // are saved as sessions, the newest few kept, each with what it was played in
  const timing = createTimingStore(store);
  if (!autoplay && (await timing.logOn())) midiLog.enable();
  const baseContext = (): Record<string, string> => ({
    version: import.meta.env.VITE_PIANOR_COMMIT ?? 'dev',
    keyboard: inputs.midi?.getStatus().name ?? 'none',
    // the keyboard's delay taken off its keys (System config): the judge's times are this much earlier than the MIDI rows'
    midiLateMs: String(keysLateMs()),
    // where the click was heard (ft_0_07.AC7): from the keyboard it comes sooner, so the same playing reads earlier
    click: CLICK_FROM.keyboard ? 'keyboard' : 'computer',
  });
  let label = '';
  let logContext: Record<string, string> = {};
  /** What is open: a screen's own session (its key), a piece's, or none. */
  let open: { screen: string } | 'piece' | null = null;
  const saveSession = () => {
    const session = midiLog.end();
    // a session where no key was played leaves nothing to read
    if (session && sessionWorthKeeping(session)) {
      void timing.saveSession(session).catch(() => undefined);
      void postLogFile(session, (() => { try { return profiles.profile.name; } catch { return ''; } })()).then((written) => diskCopy('disk:playlog', written));
    }
  };
  const timingLog: PlayTimingLog = {
    begin: (name, playContext = {}) => {
      saveSession();
      label = name;
      logContext = { ...baseContext(), ...playContext };
      open = 'piece';
      midiLog.begin(name, logContext);
    },
    judged: (event) => {
      midiLog.judged(event);
      if (event.type !== 'PieceCompleted' || open !== 'piece') return;
      saveSession();
      midiLog.begin(label, logContext);
    },
    end: () => {
      saveSession();
      open = null;
    },
    screen: (key) => {
      if (open === 'piece') return;
      saveSession();
      open = { screen: key };
      midiLog.begin(`screen:${key}`, { ...baseContext(), screen: key });
    },
    leave: (key) => {
      if (open === null || open === 'piece' || open.screen !== key) return;
      saveSession();
      open = null;
    },
  };
  // the piano this computer plays (ft_0_07.AC3, AC4): by itself unless the admin pages chose one; no sample loads before this
  void audio.piano.setSound(adminSettings.pianoSound);
  const showDrafts = appConfig.flags.showDraftContent || (import.meta.env.DEV && (await admin.drafts()));
  // the songs (ft_1_36) find their pieces in the catalogue, and the catalogue finds a whole song by its chart id
  let songs: SongCatalogue | null = null;
  // drafts approved by a superuser in the book (ft_0_11 rule 5): the device's own record, on every player at once
  const pieceApprovals = await createPieceApprovals(store);
  const pieces = new PieceCatalogue({ ...bundledPieceSources(), ownPieces: () => ownPieces.pieces(), showDrafts, approved: () => pieceApprovals.approved(), songPiece: (id) => songs?.pieceFor(id) });
  const { service: profiles, persistent } = autoplay
    ? { service: await createMemoryProfileService(), persistent: false }
    : await createProfileService(pieces, appConfig.flags.testPlayers, () => songs?.pieceIds() ?? new Set());
  profiles.setLateLightShare(adminSettings.lateLightShare);
  // how each character plays in the scenes' music, as the admin's dashboard set it (ft_1_50): read once here, then again as each scene opens
  const castDefaults = createCastDefaults(store);
  void castDefaults.read();
  cast.natureOf = (character) => castDefaults.latest().cast.characters?.[character]?.nature;
  // each press's loudness on the active player's own measured range (core_23), on the keyboard's until measured
  touch.rangeOf = (model) => playerRange(systemConfig.current(), profiles.profile.id, model);
  // the characters hum the tunes the active player has learned, the one they are about to (ft_1_82.AC17, AC20), and those they brought this one (ft_1_95.AC5)
  cast.tunes = (character) => {
    const book = [pieces.all(), profiles.hiddenPieces] as const;
    return [...comingLines(comingPieces(profiles), ...book), ...linesFromStudent(character, profiles.worldSeen, ...book, profiles.profile.learning ?? {})];
  };
  // and each plays for them as much of its music as the two have played together (ft_1_82.AC36)
  cast.playing = (character) => playingAt(levelWith(profiles.playedWith, character));
  songs = new SongCatalogue({ files: bundledSongFiles(), showDrafts, piece: (id) => pieces.find(id), partsOff: (id) => profiles.songPartsOff(id), own: () => ownSongs.list() });
  // power users (ft_Y_20, d317): marked by the admin and protected by their own password (d316)
  const profileLocks = createProfileLocks(store);
  const powerUsers = createPowerUsers(store, { hasActivePassword: (id) => profileLocks.hasActivePassword(id) });
  profiles.onActivePlayer((id) => void powerUsers.refresh(id));
  // the auto-player is a power user's alone (ft_1_57): it never starts for anyone else, and stops when another player comes in
  const autoPlay = {
    grade: () => inputs.autoPlay.grade(), played: () => inputs.autoPlay.played(), onChange: inputs.autoPlay.onChange.bind(inputs.autoPlay),
    setGrade: (grade: number | null) => {
      if (grade === null || powerUsers.fullAccess(profiles.profile.id)) inputs.autoPlay.setGrade(grade);
    },
    roll: (grade: number, seed?: number) => {
      if (powerUsers.fullAccess(profiles.profile.id)) inputs.autoPlay.roll(grade, seed);
    },
    play: (player: Parameters<typeof inputs.autoPlay.play>[0]) => {
      if (powerUsers.fullAccess(profiles.profile.id)) inputs.autoPlay.play(player);
    },
    last: () => inputs.autoPlay.last(),
    tune: (changes: Parameters<typeof inputs.autoPlay.tune>[0]) => inputs.autoPlay.tune(changes),
  };
  profiles.onActivePlayer(() => inputs.autoPlay.setGrade(null));
  profiles.autoPlayedWithin = (ms) => inputs.autoPlay.playedWithin(ms);
  // Esc stops it, ahead of the screen's own Back (ft_1_57 rule 5)
  stopOnEscape(window, inputs.autoPlay);
  // and stops as soon as the active player is no power user any more (a mark or a password taken away)
  profileLocks.onChange((id) => void powerUsers.refresh(id).then(() => {
    if (!powerUsers.fullAccess(profiles.profile.id)) inputs.autoPlay.setGrade(null);
  }));
  await powerUsers.refresh(profiles.profile.id);
  // the errand manager and later power-user tools: the active power user's own password, 30 minutes (ft_Y_20.AC6)
  const powerLock = createPowerUserLock({
    activeId: () => profiles.profile.id, fullAccess: (id) => powerUsers.fullAccess(id),
    check: (id, typed) => profileLocks.check(id, typed), setPassword: (id, old, next, repeat) => profileLocks.setPassword(id, old, next, repeat),
  });
  const { actors, editor, learn, demo, staffDemo, sky } = appConfig.flags;
  // an acoustic piano is heard through the microphone (ft_Y_25): listening starts with the game when the admin chose it
  inputs.microphone?.setOn(adminSettings.keyboard === 'acoustic');
  // the keyboard switch's state, made before the context that hands it to the scenes (the switch rule is further down)
  let keysShown = params.get('keys') === '1';
  const switchListeners = new Set<() => void>();
  // Play this step (ft_1_43): a tab the studio opened starts in its lesson, saving nothing
  const lessonPreview = autoplay ? null : await studioPreview(store, params, sessionStorage, Date.now());
  // live mode (ft_1_43 rule 7): that lesson follows the teacher's window and shows what the pen draws
  const liveRun = lessonPreview ? params.get('live') : null;
  const live = liveRun ? (await import('./studio/liveScreen')).startLiveScreen(liveRun) : null;
  const gate: KeyGate = new KeyGate(inputs.keyboard, () => context.pianoEnds?.() ?? null);
  // the calling keys are the piano's own, so the gate hears those; behind it a short piano's stand-in keys turn into the notes asked (ft_1_89 rule 7)
  const played = new StandInKeyboard(gate);
  const context: GameContext = {
    leave: () => leaveGame(browserLeaving()),
    lessonPreview: lessonPreview && live ? { ...lessonPreview, live } : lessonPreview,
    keyboard: played, lights: inputs.lights, microphone: inputs.microphone, awaited: (step) => { gate.setAsked([...(step?.keys ?? []), ...(step?.strike ?? []), ...(step?.others ?? [])].map((midi) => keyFor(midi))); played.awaits(step); inputs.awaited(step); }, autoPlay, midi: null, audio, profiles, flags: { actors, editor, learn, hearFirst: appConfig.flags.hearFirst, demo, staffDemo, sky, devTools: import.meta.env.DEV, autoplay: autoplay !== null, draftsShown: appConfig.flags.showDraftContent, pageBase: window.location.href, intro: appConfig.flags.intro, newPieceCard: appConfig.flags.newPieceCard, worksetFill: appConfig.flags.worksetFill, kiurAbed: appConfig.flags.kiurAbed, landing: appConfig.flags.landing, evenings: appConfig.flags.evenings }, pieces, songs, ownPieces, ownSongs, files: browserTextFiles, savesPersist: persistent, saveSign, admin, profileLocks, powerUsers, pieceApprovals, versionsByHand: await createVersionsRecord(store), powerLock, castDefaults, generatorMarks: createGeneratorMarks(store), teacher: createTeacherDesk(store), adminSettings, timingLog, connectedLights: () => (context.midi === null || !inputs.keyboardProfile().known ? undefined : inputs.keyboardProfile().lightsKeys), pianos,
    // the on-screen piano's end keys while no piano is connected (the EZ-220's); else those of the piano, null until they are known (ft_1_90)
    // off for a player whose teacher says so (ft_1_90 rule 19)
    pianoEnds: () => {
      const { learnSettings } = profiles, range = pianoKeysOn(learnSettings) ? context.pianoRange?.() : null;
      return range ? { ...range, own: learnSettings?.navKeys } : null;
    },
    pianoRange: () => (inputs.midi?.getStatus().state !== 'connected' ? { low: 36, high: 96 } : context.pianos?.keys() ?? null),
    keyboardSwitch: {
      shown: () => keyboardHost.style.display !== 'none',
      toggle: () => toggleKeyboard(),
      enabled: () => true,
      setKeyColours: (colours, names) => inputs.onScreen.setKeyColours(colours, names),
      setPointed: (keys) => inputs.onScreen.setPointed(keys),
      setPale: (pale) => inputs.onScreen.setPale(pale),
      setRange: (range) => inputs.onScreen.setRange(range),
      keyRect: (midi) => (keysShown ? inputs.onScreen.keyRect(midi) : null),
      onChange: (listener) => {
        switchListeners.add(listener);
        return () => switchListeners.delete(listener);
      },
    },
  };

  // the staff's font is in before the first text is drawn (d288)
  await loadStaffFont();
  if (online) observe(await online);
  gameUp = true;
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: css(C.night),
    pixelArt: true,
    // a right click opens the game's own bubble (ft_1_20); said here once, as each call of a screen's own adds one more listener
    disableContextMenu: true,
    // every step gets its real time, so the game's timers keep real time on a slow or unfocused machine (gameLoop.ts)
    fps: gameLoopConfig(appConfig.flags.timerLoop),
    // a step that throws is reported as an error nobody caught (the mark, the debug log) and the loop goes on, never a black frozen window
    callbacks: { postBoot: (booted) => keepStepping(booted, (error) => window.reportError(error)) },
    // sized by `fitGame` below in physical pixels, not by Phaser's RESIZE mode (which uses CSS pixels)
    scale: { mode: Phaser.Scale.NONE },
    // one a line: several pull requests a day add a scene, and on one line each would conflict with all the others
    scene: [
      BootScene,
      MenuScene,
      ProfilesScene,
      ProfileDashboardScene,
      NoteTrainerScene,
      EarTrainerScene,
      ShapeTrainerScene,
      TouchTrainerScene,
      ColourRowScene,
      ColourShelfScene,
      ChordTrainerScene,
      FirstSightScene,
      SpotTheSlipScene,
      MendScene,
      MixedBarsScene,
      WrongSignatureScene,
      TransposeScene,
      EndingScene,
      BirdCallScene,
      SoftScene,
      MemoryScene,
      AnswerScene,
      ModeScene,
      SteadyScene,
      JoinedScene,
      SlowScene,
      ByEarScene,
      RhythmScene,
      BackingScene,
      BandScene,
      OwnChordsScene,
      LessonBookScene,
      OriginalBookScene,
      RoadScene,
      TestScene,
      LessonScene,
      KiurAsksScene,
      KiurTunesScene,
      AdminScene,
      AdminPlayersScene,
      AdminPlayerScene,
      AdminCastScene,
      PianoSetupScene,
      GeneratorBenchScene,
      AdminGateScene,
      AdminPasswordScene,
      ProfileGateScene,
      ProfilePasswordScene,
      TeacherScene,
      TeacherPieceScene,
      TeacherTestsScene,
      TeacherSkillsScene,
      TeacherStatsScene,
      TeacherCalendarScene,
      TeacherRequestScene,
      TeacherNotesScene,
      TeacherPlansScene,
      TeacherMarksScene,
      TeacherCardsScene,
      TeacherSnippetScene,
      TeacherHelperScene,
      TeacherCastScene,
      TeacherKeyLightsScene,
      TeacherYoungScene,
      TeacherLearnHelpScene,
      TeacherSightScene,
      TeacherStartLevelsScene,
      TeacherHomeScene,
      TeacherGateScene,
      PowerUserGateScene,
      TeacherPasswordScene,
      NameScene,
      LookScene,
      SongScene,
      SongsScene,
      CreditsScene,
      GoodbyeScene,
      SettingsScene,
      BeatLanesScene,
      PiecesScene,
      AnalyzeScene,
      LearnStatsScene,
      PieceMapScene,
      PieceMapReadScene,
      PracticeScene,
      ResultsScene,
      EditorScene,
      StaffDemoScene,
      ArtDemoScene,
      KiurDoorScene,
      LearnResumeScene,
      GateChoiceScene,
      HomeworkCardScene,
      TrainerSummaryScene,
      EarSessionScene,
      EarStatsScene,
      EditorLeaveScene,
      IntroScene,
      HelpScene,
      CircleOfFifthsScene,
      ...(import.meta.env.VITE_PIANOR_RELEASE === '1' ? [] : [ReportScene]),
      KeriMapScene,
      ...adventureScenes(),
    ],
  });
  game.registry.set(CONTEXT_KEY, context);
  // the help of any screen (ft_1_97): the "?" beside the gear, or F1, where the piece maker has its own
  const help = context.help = new Help(game, time);
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'F1' || game.scene.isActive('editor')) return;
    e.preventDefault();
    if (!e.repeat) help.openTop();
  }, true);
  // a bug report from any screen (ft_1_16): the beetle, or F8
  if (import.meta.env.VITE_PIANOR_RELEASE !== '1') {
    const reports = context.reports = new Reports(game, { desk: createReportDesk(), log: debugLog, time, build: import.meta.env.VITE_PIANOR_COMMIT ?? 'dev' });
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'F8' || e.repeat) return;
      e.preventDefault();
      reports.openTop();
    }, true);
  }
  // the place sounds (ft_1_40) follow the screen shown: each screen's start, and the screen under an overlay when it closes
  let heardIn: Phaser.Scene | null = null;
  const enterPlace = (scene: Phaser.Scene): void => {
    heardIn = scene;
    placeSounds.enter(scene.scene.key);
  };
  const placeSounds = new PlaceSounds(audio.ambience, {
    volume: () => profiles.ambienceVolume,
    music: audio.music,
    musicVolume: () => profiles.musicVolume,
    look: () => lookNow(heardIn ?? game.scene.scenes[0]!),
  });
  context.placeSounds = placeSounds;
  context.soundEffects = new SoundEffects(audio.piano, audio.clock, { volume: () => profiles.effectsVolume, quiet: () => placeSounds.quiet });
  // a new errand rings away from the room only when the parent let it ring over play (ft_Y_17.AC29)
  watchErrandsOverPlay(context, () => game.scene.isActive('profile'));
  // a list the parent let take over the screen brings the room back, wherever the student is, from the moment it is sent (ft_Y_17.AC33, AC35)
  watchErrandTakeover(context, () => {
    const scene = game.scene.getScenes(true).find((s) => !isOpenOverlay(s.scene.key));
    return scene ? { key: scene.scene.key, scene, data: scene.sys.settings.data } : null;
  });
  if (live) game.events.on(Phaser.Core.Events.POST_RENDER, () => live.photograph(game.canvas));
  game.events.once(Phaser.Core.Events.READY, () => {
    // the game's first picture is up: the page's own splash (index.html) goes
    game.events.once(Phaser.Core.Events.POST_RENDER, removeSplash);
    for (const scene of game.scene.scenes) {
      const key = scene.scene.key;
      scene.events.on(Phaser.Scenes.Events.START, () => {
        if (!isOpenOverlay(key)) enterPlace(scene);
      });
      scene.events.on(Phaser.Scenes.Events.RESUME, () => enterPlace(scene));
    }
  });
  inputs.keyboard.onNote((event) => {
    if (event.kind === 'on') placeSounds.noteHeard({ midi: event.midi, atMs: event.timeMs });
  });
  debug?.watch(game, inputs.keyboard);
  // Dev only: lets browser checks and e2e tests look at the running game and drive the virtual EZ-220.
  if (import.meta.env.DEV) Object.assign(window, { __game: game, __virtualDevice: inputs.virtualDevice });

  // The on-screen keyboard is a developer's tool now: hidden at first, with or without a piano (the
  // computer keys still play), and `?keys=1` shows it from the start. The switch on the settings screen's toolbar shows or
  // hides it for this visit only (d099, ft_Y_12). Hidden, it takes no room: the game gets its height.
  function applyKeyboardVisibility(): void {
    keyboardHost.style.display = keysShown ? 'block' : 'none';
    switchListeners.forEach((listener) => listener());
  }
  function toggleKeyboard(): void {
    keysShown = !keysShown;
    updateKeyboard();
  }
  // The game fills what the page leaves it: measure the parent again, or Phaser keeps the old height. The canvas has
  // one pixel per screen pixel, so under Windows display scaling (125%, 150%) it stays sharp instead of being stretched.
  const fitGame = () => {
    game.scale.getParentBounds();
    const size = canvasSize(game.scale.parentSize.width, game.scale.parentSize.height, window.devicePixelRatio);
    game.scale.zoom = size.zoom;
    game.scale.resize(size.width, size.height);
    // Phaser leaves the old CSS size when the new one equals the canvas size (back to 100% scaling)
    game.canvas.style.width = `${size.width * size.zoom}px`;
    game.canvas.style.height = `${size.height * size.zoom}px`;
    // a page a few pixels short of the zoom (Chrome's F11 on a 1920x1080 screen gives 1910 x 1070): the canvas keeps its full size, centred,
    // and the page (#game, overflow hidden) trims its edges (d110)
    game.canvas.style.marginLeft = `${size.offsetX * size.zoom}px`;
    game.canvas.style.marginTop = `${size.offsetY * size.zoom}px`;
    game.scale.refresh();
  };
  window.addEventListener('resize', fitGame);
  // a change of the display's scaling alone (the window dragged to a screen of other scaling) fires no resize
  onPixelRatioChange(() => window.dispatchEvent(new Event('resize')));
  if (!appConfig.flags.anySize) guardScreenSize(game, (held) => inputs.hold(held));
  profiles.onKeyboardSettings(() => {
    const before = keyboardHost.style.display;
    applyKeyboardVisibility();
    if (keyboardHost.style.display !== before) fitGame();
  });
  const updateKeyboard = () => {
    applyKeyboardVisibility();
    fitGame();
    game.events.emit(MIDI_CHANGED);
  };
  void inputs.ready.then(() => {
    context.midi = inputs.midi;
    inputs.midi?.onStatus(updateKeyboard);
    updateKeyboard();
  });
  updateKeyboard();

  if (import.meta.env.DEV && autoplay && inputs.virtualDevice) {
    // Dev only: the director plays the scenario once the virtual keyboard is open (it is removed from a production build).
    const device = inputs.virtualDevice;
    void Promise.all([import('./dev/autoplay/scenario'), inputs.ready]).then(([{ DEFAULT_SCENARIO_ID, findScenario, withOverrides }]) => {
      const scenario = withOverrides(findScenario(autoplay.scenario ?? DEFAULT_SCENARIO_ID), autoplay.overrides);
      return import('./dev/autoplay/director').then(({ startAutoplay }) => {
        Object.assign(window, { __autoplay: startAutoplay({ game, device, scenario }) });
      });
    });
  }
}

/**
 * A window too small to play in (d105: less than the tested art area at 2x, `frameFits`) gets a plain cover with one
 * centred line asking for a bigger window and F11, and the game underneath is paused (no state is lost); it comes back by
 * itself when the window is big enough. A normal browser window plays. The whole window counts, not the canvas, so the on-screen keyboard (a developer's tool) never sets it off.
 */
function guardScreenSize(game: Phaser.Game, holdInput: (held: boolean) => void): void {
  const cover = document.createElement('div');
  cover.id = 'screen-guard';
  Object.assign(cover.style, {
    position: 'fixed', inset: '0', zIndex: '10', display: 'none', alignItems: 'center', justifyContent: 'center',
    background: css(C.night), color: css(C.cream), fontWeight: 'bold', fontSize: '48px', fontFamily: STAFF_FONT, textAlign: 'center',
  });
  document.body.appendChild(cover);
  let covered = false;
  // the hidden screen takes no key press while covered: the scenes' window keys (Esc would end a piece) and the computer
  // keyboard's piano; a release still goes through, so a key held when the cover came is let go. F11 still reaches the
  // browser, as nothing prevents its default. The scenes' window keys also listen in the capture phase, so this one
  // must be added first: it is, here at the start, before any scene has been created
  window.addEventListener('keydown', (e) => {
    if (covered) e.stopImmediatePropagation();
  }, { capture: true });
  const check = () => {
    const size = canvasSize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
    const fits = frameFits(size.width, size.height);
    covered = !fits;
    // in capitals (make the window bigger, F11): one loud line, the only thing on the screen, in the open player's language
    cover.textContent = displayText(t('screen.tooSmall'), 'upper');
    cover.style.display = fits ? 'none' : 'flex';
    holdInput(covered);
    if (fits) game.resume();
    else game.pause();
  };
  window.addEventListener('resize', check);
  check();
}

/** Calls back each time `devicePixelRatio` changes (a media query for the current ratio, made again after every change). */
function onPixelRatioChange(changed: () => void): void {
  const watch = () => {
    const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    query.addEventListener('change', () => {
      changed();
      watch();
    }, { once: true });
  };
  watch();
}

// The dev pages: `demo` is always null in a production build (src/config.ts), and the `import.meta.env.DEV` test lets the
// build drop them and what they import (a dev sample chart) instead of shipping chunks nothing can open.
const demo = import.meta.env.DEV ? appConfig.flags.demo : null;
// the dev pages have no game whose first picture takes the splash's place
if (demo === 'keys' || demo === 'audio' || demo === 'preview' || demo === 'analyse' || demo === 'profile') removeSplash();
if (demo === 'keys') {
  // Dev page for the input stack: plain DOM, no Phaser game.
  void import('./dev/keysDemo').then((m) => m.startKeysDemo());
} else if (demo === 'audio') {
  // Dev page for sound, the song clock and the metronome: plain DOM.
  void import('./dev/audioDemo').then((m) => m.startAudioDemo());
} else if (demo === 'preview') {
  // Dev page for reviewing pieces: the piece list, lint output, the game's staff, playback and play-along.
  void import('./dev/previewDemo').then((m) => m.startPreview());
} else if (demo === 'analyse') {
  // Dev page to score MusicXML files for difficulty (ft_Y_04 slice 1, core_08): plain DOM.
  void import('./dev/analyseDemo').then((m) => m.startAnalyseDemo());
} else if (demo === 'profile') {
  // Dev page to export and import a player's progress as JSON: plain DOM.
  void import('./dev/profileDemo').then((m) => m.startProfileDemo());
} else {
  // a start that fails covers the page with a line to reload it; a promise nobody handled or an error nobody caught later puts a small mark up
  const notices = pageNotices(document, {
    startFailed: () => displayText(t('screen.startFailed'), 'upper'),
    troubleTip: () => t('screen.troubleTip'),
  }, { back: css(C.night), ink: css(C.cream), warm: css(C.orangeLight) });
  // once the game runs, trouble nobody caught joins the red sign at the top; before it, the small mark on the page
  const trouble = { mark: () => (gameUp ? saveSign.record('trouble', false, 'screen.troubleTip') : notices.mark()) };
  watchRejections(window, trouble);
  watchErrors(window, trouble);
  void startOrCover(startGame, notices);
}
