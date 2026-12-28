import type { StringKey } from '../text/strings';

/** What a thing is found by: the text of its button, `#staff` for the first line of music, `#gap` for the empty box that is asked, or `#name` for a picture of that name. */
export type HelpMark = StringKey | `#${string}`;

/**
 * Every screen and mode with help (ft_1_97), and the things its help tells of, in their order. Several marks are one light round
 * all of them that are there; `null`: the screen says where the thing is (`PixelScene.helpAreas`). A thing not on the screen now
 * is left out. The words are `core/text/help.ts`, which screen is which topic `game/help/screens.ts`.
 */
export const HELP_TOPICS = {
  players: { names: null, new: 'menu.newPlayer', maker: 'menu.pieceMaker', teacher: 'teacher.open' },
  newName: { done: 'name.done' },
  look: { you: '#student', hats: ['look.hat.stocking', 'look.hat.souwester', 'look.hat.kerchief', 'look.hat.tricorn'], shirts: ['look.stripes.navy', 'look.stripes.mustard', 'look.stripes.charcoal'], hair: ['look.hair.short', 'look.hair.plaits'], color: ['look.hairColour.black', 'look.hairColour.blond'], done: 'name.done' },
  room: { piano: 'room.piano', map: ['pieceMap.open', 'pieceMap.empty'], kiur: 'room.kiur', stand: 'room.stand', door: 'room.door', card: 'room.shield' },
  map: { place: ['map.scene.crossroads'], house: 'map.house', bag: 'band.backpack' },
  place: { who: null, ways: null, bag: 'band.backpack', back: null },
  exchange: { staff: '#staff', back: null },
  pieceBook: { piece: null, stars: null, order: ['menu.order', 'menu.composer', 'menu.style'], all: '#bookmark:all', own: '#bookmark:own', teacher: '#bookmark:curriculum', characters: '#bookmark:character', next: 'menu.next' },
  pieceMap: { notes: 'pieceMap.layer.notes', pulse: 'pieceMap.layer.pulse', tempo: 'pieceMap.layer.tempo', performance: 'pieceMap.layer.performance', quests: 'pieceMap.layer.firstSight', swap: 'pieceMap.swap' },
  pieceMapRead: {},
  practiceWait: { staff: '#staff', rings: null, listen: 'practice.listen', mode: ['settings.modeWait', 'settings.modeFollow', 'settings.modeTempo', 'settings.modeTempoFirstNote'], speed: ['practice.slower', 'practice.percent', 'practice.faster'], light: 'settings.keyLights', hints: 'practice.hintsGroup', again: 'practice.restart' },
  practiceTempo: { staff: '#staff', count: null, rings: null, speed: ['practice.slower', 'practice.percent', 'practice.faster'], mode: ['settings.modeWait', 'settings.modeFollow', 'settings.modeTempo', 'settings.modeTempoFirstNote'], beat: 'practice.beatGroup', listen: 'practice.listen', again: 'practice.restart' },
  checkup: { staff: '#staff', rings: null },
  learnNotes: { staff: '#staff', plays: null, rings: null, prizes: null, listen: 'practice.listen', hints: 'practice.hintsGroup' },
  learnPulse: { staff: '#staff', rings: null, prizes: null, listen: 'practice.listen' },
  learnTempo: { staff: '#staff', rings: null, pass: '#passTempo', prizes: null, listen: 'practice.listen' },
  learnPerformance: { staff: '#staff', count: null, plays: null, rings: null, prizes: null, listen: 'practice.listen' },
  learnGrind: { staff: '#staff', rings: null, listen: 'practice.listen' },
  learnTouch: { staff: '#staff', rings: null, runs: '#touchRuns', listen: 'practice.listen' },
  results: { again: ['results.again', 'results.play'], stats: 'results.tab.stats', info: 'results.tab.info', more: ['results.pieces', 'results.song', 'results.songs', 'results.band', 'results.place'] },
  noteTrainer: { staff: '#staff', hearts: '#hearts', xp: '#xpPot', step: ['theory.readingLevelTip', 'theory.stepTip'], waits: '#levelWait', circle: 'circle.open' },
  earTrainer: { listen: 'ear.playAgain', step: 'ear.stepTip', length: 'ear.lengthTip', session: 'ear.sessionTip', xp: '#xpPot' },
  chordTrainer: { step: 'chords.stepTip', hearts: '#hearts', xp: '#xpPot' },
  shapeTrainer: { staff: '#staff', key: 'shapes.keyTip', shape: 'shapes.shapeTip', hand: ['shapes.rh', 'shapes.lh'], hearts: '#hearts' },
  touchTrainer: { staff: '#staff', touch: 'touch.touchTip', hand: ['shapes.rh', 'shapes.lh'], xp: '#xpPot' },
  rhythm: { staff: '#staff', round: '#roundRow', lane: '#lane:student', step: 'rhythm.levelTip', lesson: 'rhythm.lessonTip', new: 'rhythm.newTip' },
  firstSight: { staff: '#staff', count: null, new: 'sight.newTip', tempo: 'sight.tempoTip', cover: 'sight.coverTip', focus: ['sight.focus.any', 'sight.focus.piece', 'sight.focus.rhythm', 'sight.focus.key', 'sight.focus.staves', 'sight.focus.manouche', 'sight.focus.cool', 'sight.focus.blues'], raised: null },
  colorRow: { dots: null, again: 'young.row.again', next: 'young.row.next' },
  colorShelf: { songs: null },
  lessonBook: { lesson: null, areas: ['lessons.area.A', 'menu.next'] },
  originalBook: { chapter: null, book: null, number: null, more: null, lessons: null, next: 'menu.next' },
  lesson: { staff: '#staff', steps: null, listen: 'ear.playAgain' },
  test: { staff: '#staff' },
  road: {},
  kiurAsks: { staff: '#staff' },
  kiurTunes: { staff: '#staff', next: 'kiurTunes.next', pile: '#kiurTunes' },
  spotTheSlip: { staff: '#staff', listen: ['slip.listen', 'slip.listenTime', 'slip.listenWritten'], next: 'slip.next' },
  mend: { staff: '#staff', gap: '#gap', listen: 'mend.listen', next: 'slip.next' },
  mixedBars: { staff: '#staff', listen: ['mend.listen', 'slip.listen'], next: 'slip.next' },
  wrongSignature: { staff: '#staff', listen: 'mend.signListen', next: 'slip.next' },
  transpose: { staff: '#staff', gap: '#gap', listen: ['transpose.listen', 'transpose.moved'], step: 'transpose.stepTip', next: 'slip.next' },
  ending: { staff: '#staff', gap: '#gap', listen: ['ending.listen', 'ending.whole'], step: 'transpose.stepTip', next: 'slip.next' },
  birdCall: { staff: '#staff', gap: '#gap', listen: ['birdCall.listen', 'birdCall.whole'], step: 'transpose.stepTip', next: 'slip.next' },
  soft: { staff: '#staff', listen: ['soft.listen', 'soft.whole'], next: 'slip.next' },
  memory: { staff: '#staff', listen: ['memory.listen', 'memory.whole'], next: 'slip.next' },
  answer: { staff: '#staff', listen: ['answer.listen', 'answer.whole'], next: 'slip.next' },
  modes: { staff: '#staff', gap: '#gap', listen: ['modes.listen', 'modes.whole'], step: 'transpose.stepTip', next: 'slip.next' },
  steady: { staff: '#staff', listen: ['steady.listen', 'steady.whole'], step: 'transpose.stepTip', next: 'slip.next' },
  joined: { staff: '#staff', listen: ['joined.listen', 'joined.whole'], step: 'transpose.stepTip', next: 'slip.next' },
  slow: { staff: '#staff', listen: ['slow.listen', 'slow.whole'], step: 'transpose.stepTip', next: 'slip.next' },
  byEar: { staff: '#staff', gap: '#gap', listen: ['byEar.listen', 'byEar.whole'], step: 'transpose.stepTip', next: 'slip.next' },
  storyPuzzle: { staff: '#staff', start: ['story.fromStart', 'story.fromBookmark'], light: 'story.light' },
  editor: { staff: '#staff', notes: ['editor.entry.note', 'editor.entry.note.tip'], listen: 'editor.listen', try: 'editor.try', undo: 'editor.undo', write: ['editor.write.step', 'editor.write.off', 'editor.write.played'], save: 'editor.save' },
  songs: { new: 'songs.new', stars: null, book: null },
  song: { switch: ['song.switchOn', 'song.switchOff'], play: 'song.play', learn: 'song.learn' },
  pieces: { drawer: null, next: 'menu.next' },
  backing: { play: 'backing.play', staff: '#staff', speed: ['backing.slower', 'backing.faster'], section: 'backing.addSection', trade: 'backing.trade' },
  band: { you: 'band.you', part: null, tunes: 'band.tunes', hear: 'band.hear', play: 'band.play' },
  ownChords: { staff: '#staff', hear: 'ownChords.hear', again: 'ownChords.again' },
  circle: { staff: '#staff', listen: 'circle.listen', close: 'circle.close' },
  beatLanes: { staff: '#staff' },
  settings: { learn: 'settings.pageLearn', sound: 'settings.pageSound', pieces: 'settings.pieces', teacher: 'teacher.open' },
  pianoSetup: {},
  analyze: { staff: '#staff' },
  learnStats: { measure: ['learnStats.measure.sd', 'learnStats.measure.hands'], kinds: ['learnStats.kind.all', 'learnStats.days.all'] },
  credits: {},
  teacher: { week: 'teacher.view.week', homework: 'homework', setup: 'teacher.view.setup', add: 'teacher.add', studio: 'teacher.studio', lock: 'admin.lock' },
  teacherPiece: {},
  teacherTests: { order: 'teacher.tests.order' },
  teacherSkills: {},
  teacherStats: {},
  teacherCalendar: { today: 'teacher.calendar.today' },
  teacherRequest: { kind: ['teacher.request.bug', 'teacher.request.contact'], send: 'teacher.request.openIssue' },
  teacherNotes: { kind: ['teacher.notes', 'teacher.chords', 'teacher.ear', 'teacher.shapes'], empty: 'teacher.notes.empty' },
  teacherPlans: { start: 'teacher.plans.start' },
  teacherMarks: {},
  teacherCards: { staff: '#staff', add: 'teacher.cards.add' },
  teacherSnippet: {},
  teacherHelper: {},
  teacherCast: { hours: 'teacher.cast.hours', pick: 'teacher.cast.pick', save: 'teacher.save' },
  teacherKeyLights: { save: 'teacher.save' },
  teacherYoung: { save: 'teacher.save' },
  teacherLearnHelp: { next: 'menu.next', save: 'teacher.save' },
  teacherSight: { read: 'teacher.sight.read', save: 'teacher.save' },
  teacherStartLevels: { save: 'teacher.save' },
  password: {},
  admin: { players: 'admin.players', cast: 'admin.cast', system: 'adminPages.system', setup: 'pianoSetup.title', lock: 'admin.lock' },
  adminPlayers: { import: 'admin.import' },
  adminPlayer: { export: 'admin.export', delete: 'admin.delete' },
  adminCast: { save: 'teacher.save' },
  generatorBench: { make: 'bench.generate' },
  earSession: {},
  earStats: {},
  trainerSummary: {},
  exercises: { notes: '#stand:notes', ear: '#stand:ear', shapes: '#stand:shapes', chords: '#stand:chords', touch: '#stand:touch', colours: '#stand:colours', sight: '#stand:sight', transpose: '#stand:transpose', ending: '#stand:ending', modes: '#stand:modes', steady: '#stand:steady', slow: '#stand:slow', joined: '#stand:joined', byEar: '#stand:byEar', rhythm: '#stand:rhythm', backing: '#stand:backing', band: '#stand:band', lessons: '#stand:lessons' },
  yourCard: { look: 'look.open', reading: 'skill.reading', rhythm: 'skill.rhythm', technique: 'skill.technique', ear: 'skill.ear', theory: 'skill.theory', pieces: 'skill.repertoire', next: ['card.next', 'card.last'], train: ['card.train', 'card.asks'] },
  kiurBoard: { learn: 'room.kiur.learn', turns: 'room.kiur.turns', tunes: 'room.kiur.tunes', meet: 'room.kiur.meet' },
  meetBoard: {},
  phraseBook: {},
  evening: { staff: '#staff' },
} as const satisfies Readonly<Record<string, Readonly<Record<string, HelpMark | readonly HelpMark[] | null>>>>;

/** Buttons that stand on many screens and say too little by their own words: what the help says of them where a topic does not. */
export const HELP_COMMON = [
  ['ui.back', 'help.back'], ['menu.settingsButton', 'help.settings'], ['band.backpack', 'help.bag'], ['room.phone', 'help.phone'], ['corner.door', 'help.players'],
  ['band.more', 'help.more'], ['settings.pageLearn', 'help.learning'], ['practice.staffLook', 'help.staffLook'], ['practice.beatGroup', 'help.beat'], ['practice.hintsGroup', 'help.hints'], ['practice.touch', 'help.touch'],
  ['pieceMap.layer.mend', 'help.mend'], ['pieceMap.layer.ear', 'help.foxEar'], ['slip.stop', 'help.stop'],
] as const satisfies readonly (readonly [StringKey, StringKey])[];

/** Signs on the staff that mean the same in every mode, by the name of the thing: said once. */
export const HELP_SIGNS: Readonly<Record<string, StringKey>> = { count: 'help.count', rings: 'help.rings' };

/** What the colours of the notes mean (d384), said with the staff: where the music waits for each note, and where a clock runs. */
export const HELP_COLOURS = { waits: 'help.colours', clock: 'help.coloursInTime' } as const satisfies Readonly<Record<string, StringKey>>;
export type HelpColours = keyof typeof HELP_COLOURS;

export type HelpTopic = keyof typeof HELP_TOPICS;

/** The things that open a screen of their own with help: their note goes on with what to do there and, for one that is a round to play, how it ends. */
export const HELP_LEADS: { readonly [T in HelpTopic]?: { readonly [P in keyof (typeof HELP_TOPICS)[T]]?: HelpTopic } } = {
  room: { piano: 'pieceBook', map: 'pieceMap', stand: 'exercises', door: 'map', card: 'yourCard' },
  pieceMap: { notes: 'learnNotes', pulse: 'learnPulse', tempo: 'learnTempo', performance: 'learnPerformance' },
  exercises: {
    notes: 'noteTrainer', ear: 'earTrainer', shapes: 'shapeTrainer', chords: 'chordTrainer', touch: 'touchTrainer', colours: 'colorShelf', sight: 'firstSight',
    transpose: 'transpose', ending: 'ending', modes: 'modes', steady: 'steady', slow: 'slow', joined: 'joined', byEar: 'byEar', rhythm: 'rhythm', backing: 'backing', band: 'band', lessons: 'lessonBook',
  },
  kiurBoard: { learn: 'learnNotes', meet: 'meetBoard' },
};

/** The topics whose staff waits for each note and colours it; a screen with a clock, or with colours of its own at times, says itself (`PixelScene.helpColours`). */
export const HELP_WAITS: ReadonlySet<HelpTopic> = new Set(['shapeTrainer', 'lesson', 'test', 'kiurAsks', 'kiurTunes', 'spotTheSlip', 'mend', 'mixedBars', 'wrongSignature', 'storyPuzzle', 'transpose', 'modes', 'ending', 'answer', 'birdCall', 'memory', 'byEar']);

export const HELP_TOPIC_NAMES = Object.keys(HELP_TOPICS) as readonly HelpTopic[];
