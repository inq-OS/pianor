/**
 * The tunables of the trainers, what they pay, the student's levels, the next piece, the exchange and the island's games (ft_1_63).
 *
 * Left read-only on purpose (the sweep shows them): numbers whose change would lose or reread what a player's save holds (how
 * long a record is kept, what an ear star is worth, the rounds a saved count is checked against), a level's or curriculum's
 * number that the teacher sets elsewhere, and the generators' own numbers, which the boards judge.
 */
import { BOAT_RULES } from '../boatround/voyage';
import { EVENING_RULES } from '../band/evening';
import { WISH_RULES } from '../band/wishes';
import { COLD_RULES, GAP_RULE, LEVEL_RISE } from '../concepts';
import { DEFAULT_EVALUATION_RULES } from '../curriculum/evaluate';
import { EMBER_RULES } from '../ember/game';
import { MADE_PAY } from '../exchange/answer';
import { TEACH_RULES } from '../exchange/teach';
import { HALVES_RULES } from '../halves/game';
import { COMPANY_RULES } from '../island/company';
import { EARSHOT_RULES } from '../island/earshot';
import { JAM_RULES } from '../island/jams';
import { SKILL_RULES } from '../voices/skill';
import { DEFAULT_KIUR_RULES } from '../island/kiur';
import { DEFAULT_PRESENCE_RULES } from '../island/presenceRules';
import { LAST_WORD_RULES } from '../lastword/game';
import { MARKER_RULES } from '../learn/markers';
import { LESSON_RULES } from '../lessons/run';
import { ANSWER_RULES } from '../placing/answers';
import { OFFER_RULES } from '../placing/offer';
import { PLACING_RULES } from '../placing/round';
import { EXERCISE_PAY, QUICK_MS } from '../progression/exercisePay';
import { MEASURED_RULES } from '../progression/measuredDifficulty';
import { SHAPE_REWARD, TRAINER_REWARD } from '../progression/trainerReward';
import { PRACTISED_RULES } from '../knowledge/ladder';
import { RECENT_RULES } from '../knowledge/skills';
import { RECALL_RULES } from '../recall/recall';
import { SHOULDER_RULES } from '../recall/shoulder';
import { SUGGEST_RULES } from '../suggest/nextPiece';
import { TRADING } from '../trading';
import { NEED_RULES } from '../trainer/askByNeed';
import { CHORD_REWARD } from '../trainer/chordTrainer';
import { EAR_TIMES } from '../trainer/earTrainer';
import { RHYTHM_RULES } from '../trainer/ladderTally';
import { TRAINER_LIVES } from '../trainer/lives';
import { NOTE_ROUND_RULES } from '../trainer/noteTrainer';
import { RECORD_RULES } from '../trainer/practiceRecord';
import { SESSION_RULES } from '../trainer/session';
import { WEATHER_RULES } from '../sky/climate';
import { VISIT } from '../visit/islandVisit';
import { fieldsOf, type Spec, type Tunable } from './tunable';

const lives = (trainer: string, feature: string): Spec => ({ feature, note: `Hearts of a ${trainer} trainer round (from its next round)`, unit: 'count', min: 1, max: 5, step: 1 });
const quick = (what: string, feature: string): Spec => ({ feature, note: `A right answer under this is quick: ${what}`, unit: 'ms', min: 500, max: 15000, step: 100 });
const xp = (feature: string, note: string, max = 50): Spec => ({ feature, note, unit: 'xp', min: 0, max, step: 1 });

export const PLAY_TUNABLES: readonly Tunable[] = [
  ...fieldsOf('learn', 'MARKER_RULES', 'markers', MARKER_RULES, {
    fullAfter: { feature: 'ft_1_32', note: 'A mistake circle is full red this many misses after it first shows', unit: 'count', min: 0, max: 10, step: 1 },
    window: { feature: 'ft_1_32', note: 'Latest plays of a bar whose misses count for its circles', unit: 'count', min: 1, max: 50, step: 1 },
  }, { context: ['DEFAULT_LEARN_SETTINGS', 'MEDAL_RULES'] }),

  // --- trainers
  ...fieldsOf('trainers', 'TRAINER_LIVES', 'lives', TRAINER_LIVES, { note: lives('note', 'ft_0_17'), chord: lives('chord', 'ft_1_29'), shape: lives('scale', 'ft_1_29') }, { context: ['EXERCISE_PAY'] }),
  ...fieldsOf('trainers', 'NOTE_ROUND_RULES', 'noteRound', NOTE_ROUND_RULES, {
    togetherMs: { feature: 'ft_0_17', note: 'Note trainer: keys this close are one press, right if any of them is', unit: 'ms', min: 0, max: 200, step: 5 },
    newKeyEvery: { feature: 'ft_0_17', note: 'Note trainer: one question in this many asks a key new at the level', unit: 'count', min: 1, max: 10, step: 1 },
    openNotes: { feature: 'ft_0_17', note: 'Note trainer: while fewer notes than this are unsure, the next level\'s come in', unit: 'count', min: 0, max: 15, step: 1 },
  }, { context: ['PRESS_RULES', 'NEED_RULES'] }),
  ...fieldsOf('trainers', 'NEED_RULES', 'need', NEED_RULES, {
    fade: { feature: 'ft_0_17', note: 'Note, chord and ear trainer, what is asked next: each answer counts this much of the one after it', unit: 'factor', min: 0.3, max: 1, step: 0.05 },
    answers: { feature: 'ft_0_17', note: 'Asked next: latest answers read for each note, chord or interval', unit: 'count', min: 1, max: 60, step: 1 },
    floor: { feature: 'ft_0_17', note: 'Asked next: what even a sure one keeps of the draw (0: a known one hardly comes)', unit: 'share', min: 0.01, max: 1, step: 0.01 },
    returnGap: { feature: 'ft_0_17', note: 'Asked next: a missed one comes back after this many others', unit: 'count', min: 1, max: 15, step: 1 },
  }, { context: ['NOTE_ROUND_RULES', 'QUICK_MS'] }),
  ...fieldsOf('trainers', 'NEED_RULES.prior', 'needPrior', NEED_RULES.prior, {
    miss: { feature: 'ft_0_17', note: 'Asked next: one never asked counts as missed this often...', unit: 'share', min: 0, max: 1, step: 0.05 },
    answers: { feature: 'ft_0_17', note: '...weighing as much as this many answers', unit: 'count', min: 0.5, max: 10, step: 0.5 },
  }, { context: ['NEED_RULES'] }),
  ...fieldsOf('trainers', 'NEED_RULES.slow', 'needSlow', NEED_RULES.slow, {
    miss: { feature: 'ft_0_17', note: 'Asked next: a slow right answer counts as this much of a miss', unit: 'share', min: 0, max: 1, step: 0.05 },
    overMedian: { feature: 'ft_0_17', note: 'Asked next: slow is over this many times the student\'s usual time', unit: 'factor', min: 1, max: 5, step: 0.1 },
  }, { context: ['QUICK_MS'] }),
  ...fieldsOf('trainers', 'NEED_RULES.unsure', 'needUnsure', NEED_RULES.unsure, {
    asked: { feature: 'ft_0_17', note: 'Unsure: asked fewer times than this...', unit: 'count', min: 1, max: 20, step: 1 },
    need: { feature: 'ft_0_17', note: '...or with more misses to expect than this', unit: 'share', min: 0.05, max: 0.9, step: 0.05 },
  }, { context: ['NOTE_ROUND_RULES'] }),
  ...fieldsOf('trainers', 'EAR_TIMES', 'ear', EAR_TIMES, {
    answerMinMs: { feature: 'ft_1_10', note: 'Ear trainer: the answer stays at least this long before a key goes on', unit: 'ms', min: 0, max: 5000, step: 100 },
    nextPauseMs: { feature: 'ft_1_10', note: 'Ear trainer: quiet between that key and the next question', unit: 'ms', min: 0, max: 5000, step: 100 },
  }, { context: ['DEFAULT_EAR_TRAINER_SETTINGS', 'PRESS_RULES'] }),
  ...fieldsOf('trainers', 'LESSON_RULES', 'lesson', LESSON_RULES, {
    tryRun: { feature: 'ft_1_39', note: 'Theory lessons: clean items in a row that finish Try', unit: 'count', min: 1, max: 15, step: 1 },
    rhythmRun: { feature: 'ft_1_39', note: 'Theory lessons on rhythm: bars in a row tapped whole that finish Try', unit: 'bars', min: 1, max: 15, step: 1 },
  }, { context: ['TRAINER_LIVES'] }),
  ...fieldsOf('trainers', 'LESSON_RULES.fade', 'lessonLight', LESSON_RULES.fade, {
    litUntil: { feature: 'ft_1_39', note: 'Theory lessons: the awaited key is lit at once for this many items of Try', unit: 'count', min: 0, max: 15, step: 1 },
    afterWrongUntil: { feature: 'ft_1_39', note: 'Theory lessons: then until this many items only after wrong keys', unit: 'count', min: 0, max: 20, step: 1 },
    afterWrong: { feature: 'ft_1_39', note: 'Theory lessons: those wrong keys', unit: 'count', min: 1, max: 10, step: 1 },
    stuck: { feature: 'ft_1_39', note: 'Theory lessons: after that, wrong keys that light it all the same', unit: 'count', min: 1, max: 20, step: 1 },
  }, { context: ['LESSON_RULES'] }),
  ...fieldsOf('trainers', 'RECORD_RULES', 'record', RECORD_RULES, {
    minAsked: { feature: 'ft_1_51', note: 'Problem notes: a note is ranked once it was asked this often', unit: 'count', min: 1, max: 20, step: 1 },
    slowWeight: { feature: 'ft_1_51', note: 'Problem notes: weight of being slow against being missed', unit: 'factor', min: 0, max: 3, step: 0.1 },
    lateScaleMs: { feature: 'ft_1_51', note: 'Problem notes, in pieces: this much later than usual counts as slow as twice the usual answer time', unit: 'ms', min: 50, max: 3000, step: 50 },
    drillAdd: { feature: 'ft_1_51', note: 'Problem notes: Add puts this many of the worst into the drill', unit: 'count', min: 1, max: 30, step: 1 },
    drillSize: { feature: 'ft_1_51', note: 'Drill: most cards asked', unit: 'count', min: 3, max: 60, step: 1 },
    returnGap: { feature: 'ft_1_51', note: 'Drill: a missed card comes back after this many others', unit: 'count', min: 1, max: 20, step: 1 },
    maxReturns: { feature: 'ft_1_51', note: 'Drill: and at most this often', unit: 'count', min: 0, max: 10, step: 1 },
    retention: { feature: 'ft_1_51', note: 'Drill: a card is due when the chance to still know it falls to this (higher: asked more often)', unit: 'share', min: 0.7, max: 0.97, step: 0.01 },
  }, { context: ['SESSION_RULES'] }),
  ...fieldsOf('trainers', 'RECORD_RULES.rating', 'rating', RECORD_RULES.rating, {
    hardAbove: { feature: 'ft_1_51', note: 'Drill: a right answer over this many times the student\'s usual time was hard', unit: 'factor', min: 1.1, max: 6, step: 0.1 },
    easyBelow: { feature: 'ft_1_51', note: 'Drill: and under this many times it was easy', unit: 'factor', min: 0.1, max: 1, step: 0.05 },
  }, { context: ['RECORD_RULES'] }),
  ...fieldsOf('trainers', 'SHOULDER_RULES', 'kiurAsks', SHOULDER_RULES, {
    cards: { feature: 'ft_1_46', note: 'Lessons brought back: most cards Kiur asks in one visit (once a day in the room, once in a scene)', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['RECALL_RULES'] }),
  ...fieldsOf('trainers', 'RECALL_RULES', 'recall', RECALL_RULES, {
    dailyCards: { feature: 'core_15', note: 'Lessons brought back: most cards in one day, all visits together', unit: 'count', min: 1, max: 30, step: 1 },
    retention: { feature: 'core_15', note: 'Lessons brought back: a card is due when the chance to still know it falls to this (higher: asked more often)', unit: 'share', min: 0.7, max: 0.97, step: 0.01 },
    firstReviewDays: { feature: 'core_15', note: 'Lessons brought back: first asked this many days after the lesson is finished', unit: 'days', min: 0, max: 14, step: 1 },
  }, { context: ['SHOULDER_RULES'] }),
  ...fieldsOf('trainers', 'SESSION_RULES', 'session', SESSION_RULES, {
    minItems: { feature: 'ft_0_10', note: 'Trainer summary: fewer answers than this are a look, not a session', unit: 'count', min: 1, max: 30, step: 1 },
    minPast: { feature: 'ft_0_10', note: 'Trainer summary: earlier sessions needed to compare with', unit: 'count', min: 1, max: 10, step: 1 },
    window: { feature: 'ft_0_10', note: 'Trainer summary: latest sessions the average is taken over', unit: 'count', min: 1, max: 50, step: 1 },
    same: { feature: 'ft_0_10', note: 'Trainer summary: within this share of the average shows no arrow', unit: 'share', min: 0, max: 0.5, step: 0.01 },
  }, { context: ['TRAINER_SESSIONS_EACH'] }),
  ...fieldsOf('trainers', 'RHYTHM_RULES', 'rhythmTally', RHYTHM_RULES, {
    minGaps: { feature: 'core_22', note: 'A run\'s rhythm is judged from this many measured gaps', unit: 'count', min: 1, max: 20, step: 1 },
  }, { context: ['RHYTHM_SORT'] }),
  ...fieldsOf('trainers', 'TRADING', 'trading', TRADING, {
    percent: { feature: 'ft_1_81', note: 'Trading fours with a character: tempo, in percent of the tune\'s', unit: 'percent', min: 30, max: 120, step: 5 },
    stays: { feature: 'ft_1_81', note: 'Trading fours: the student\'s answer stays to be read this far into the character\'s next turn', unit: 'bars', min: 0, max: 4, step: 1 },
  }, { context: ['TRADE_BARS'] }),

  // --- pay
  ...fieldsOf('pay', 'EXERCISE_PAY', 'exercise', EXERCISE_PAY, {
    full: xp('ft_0_10', 'What a note name or an ear question holds; a chord holds this many times its own XP', 100),
    step: xp('ft_0_10', 'What a step of a tune trainer holds (transposing, endings, major or minor, a steady beat, rhythm)', 200),
    day: { feature: 'ft_0_10', note: 'Share added by each later day in a row whose first answer was right', unit: 'share', min: 0, max: 1, step: 0.05 },
    days: { feature: 'ft_0_10', note: 'Those days, at most', unit: 'days', min: 1, max: 14, step: 1 },
    quick: { feature: 'ft_0_10', note: 'Right and quick this often with never a miss pays all at once', unit: 'count', min: 1, max: 20, step: 1 },
    quickAfterMiss: { feature: 'ft_0_10', note: 'The same after a miss, in a row', unit: 'count', min: 1, max: 40, step: 1 },
    quickShare: { feature: 'ft_0_10', note: 'A scale or a touch round is quick when it is worth this share or more', unit: 'share', min: 0.5, max: 1, step: 0.01 },
  }, { context: ['EXERCISE_PAY', 'QUICK_MS'] }),
  ...fieldsOf('pay', 'QUICK_MS', 'quick', QUICK_MS, {
    note: quick('a note read', 'ft_0_17'), ear: quick('one note heard', 'ft_1_10'), earTwo: quick('two notes heard', 'ft_1_10'), chord: quick('a chord played', 'ft_1_29'),
  }, { context: ['EXERCISE_PAY', 'MIDI_LATENCY'] }),
  ...fieldsOf('pay', 'CHORD_REWARD', 'chord', CHORD_REWARD, {
    triad: xp('ft_1_29', 'A triad on white keys'), black: xp('ft_1_29', 'A triad with a black key'), four: xp('ft_1_29', 'A chord of four notes'),
  }, { context: ['EXERCISE_PAY'] }),
  ...fieldsOf('pay', 'SHAPE_REWARD', 'shape', SHAPE_REWARD, {
    perScore: { feature: 'ft_1_29', note: 'Scales: XP for each point of how hard the scale is', unit: 'xp', min: 0, max: 20, step: 0.5 },
    evenFine: { feature: 'ft_1_29', note: 'Scales: a spread of the beat times up to this share pays in full', unit: 'share', min: 0, max: 0.5, step: 0.01 },
    evenWorst: { feature: 'ft_1_29', note: 'Scales: from this spread on it pays the least', unit: 'share', min: 0.05, max: 1, step: 0.01 },
    evenFloor: { feature: 'ft_1_29', note: 'Scales: the least, as a share of the full pay (never 0: no punishment)', unit: 'share', min: 0.05, max: 1, step: 0.05 },
    stopShare: { feature: 'ft_1_29', note: 'Scales: what each stop leaves of the pay', unit: 'share', min: 0.1, max: 1, step: 0.05 },
  }, { context: ['MIN_BEAT_TIMES', 'EXERCISE_PAY'] }),
  ...fieldsOf('pay', 'TRAINER_REWARD', 'again', TRAINER_REWARD, {
    newUntil: { feature: 'ft_0_10', note: 'A piece or a question is new, and pays in full, under this many plays or right answers', unit: 'count', min: 0, max: 20, step: 1 },
    fullPerDay: { feature: 'ft_0_10', note: 'A known one still pays in full this often a day; each further time half the one before', unit: 'count', min: 1, max: 20, step: 1 },
  }, { context: ['PLAY_REWARD', 'LEARN_REWARD'] }),
  ...fieldsOf('pay', 'MADE_PAY', 'made', MADE_PAY, {
    base: xp('ft_1_21', 'Exchange: a question of new music pays this...'), perLevel: xp('ft_1_21', '...and this for each level of its ladder', 20),
  }, { context: ['EXCHANGE_RULES'] }),

  // --- levels
  ...fieldsOf('levels', 'LEVEL_RISE', 'rise', LEVEL_RISE, {
    answers: { feature: 'core_22', note: 'A level rises on this many of the latest answers to what it allows', unit: 'count', min: 5, max: 200, step: 5 },
    newAnswers: { feature: 'core_22', note: 'Of those, answers on what is new at the level', unit: 'count', min: 1, max: 100, step: 1 },
    firstTry: { feature: 'core_22', note: 'Share of all of them right at the first key', unit: 'share', min: 0.5, max: 1, step: 0.01 },
    newFirstTry: { feature: 'core_22', note: 'Share of the new ones right at the first key', unit: 'share', min: 0.5, max: 1, step: 0.01 },
    itemAnswers: { feature: 'core_22', note: 'Answers each new item needs of its own', unit: 'count', min: 0, max: 20, step: 1 },
    itemFirstTry: { feature: 'core_22', note: 'Least share of those right at the first key', unit: 'share', min: 0, max: 1, step: 0.05 },
    ownAnswers: { feature: 'core_22', note: 'Where a level adds several items: latest answers each is judged by alone', unit: 'count', min: 1, max: 40, step: 1 },
    ownFirstTry: { feature: 'core_22', note: 'Least share of those right at the first key', unit: 'share', min: 0, max: 1, step: 0.05 },
    days: { feature: 'core_22', note: 'Different days the answers must span', unit: 'days', min: 1, max: 14, step: 1 },
    secondDayEvery: { feature: 'core_22', note: 'Every such level also needs its new items answered on a second day', unit: 'levels', min: 1, max: 50, step: 1 },
    speedFactor: { feature: 'core_22', note: 'New keys answered in at most this many times the student\'s time on known ones', unit: 'factor', min: 1, max: 5, step: 0.1 },
    speedTimes: { feature: 'core_22', note: 'Speed is judged from this many times on either side', unit: 'count', min: 1, max: 40, step: 1 },
  }, { context: ['COLD_RULES', 'NOTE_ROUND_RULES'] }),
  ...fieldsOf('levels', 'GAP_RULE', 'gap', GAP_RULE, {
    bonusPerLevel: { feature: 'ft_0_10', note: 'Bonus on the pay of a passage for each level it lies above the student\'s', unit: 'share', min: 0, max: 0.5, step: 0.01 },
    bonusLevels: { feature: 'ft_0_10', note: 'Levels above that still add to it', unit: 'levels', min: 0, max: 50, step: 1 },
  }, { context: ['LEVEL_RISE'] }),
  ...fieldsOf('levels', 'COLD_RULES', 'cold', COLD_RULES, {
    minAsked: { feature: 'core_22', note: 'Cold check of a level: fewer first answers of a day than this say nothing', unit: 'count', min: 1, max: 40, step: 1 },
    days: { feature: 'core_22', note: 'Cold check: days read back', unit: 'days', min: 3, max: 120, step: 1 },
  }, { context: ['LEVEL_RISE'] }),
  ...fieldsOf('levels', 'DEFAULT_EVALUATION_RULES', 'piece', DEFAULT_EVALUATION_RULES, {
    lastPlays: { feature: 'core_12', note: 'A piece\'s level: latest plays looked at (the teacher may set it per piece)', unit: 'count', min: 3, max: 20, step: 1 },
    minPlays: { feature: 'core_12', note: 'Under this many plays a piece has no level', unit: 'count', min: 1, max: 20, step: 1 },
    trendDays: { feature: 'core_12', note: 'The trend to a deadline looks at this many practice days', unit: 'days', min: 2, max: 60, step: 1 },
    minPracticeDays: { feature: 'core_12', note: 'Under this many practice days there is no trend', unit: 'days', min: 2, max: 30, step: 1 },
    highPriorityFrom: { feature: 'core_12', note: 'Pieces from this priority on come first when they owe work', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['DEFAULT_TEMPO_WINDOWS'] }),
  ...fieldsOf('levels', 'DEFAULT_EVALUATION_RULES.retain', 'retain', DEFAULT_EVALUATION_RULES.retain, {
    atLeast: { feature: 'core_12', note: 'A piece holds when at least this many of the latest plays reach its expected level...', unit: 'count', min: 1, max: 10, step: 1 },
    belowAtMost: { feature: 'core_12', note: '...at most this many fall below it...', unit: 'count', min: 0, max: 9, step: 1 },
    byAtMost: { feature: 'core_12', note: '...and none by more than this', unit: 'points', min: 0, max: 100, step: 1 },
  }, { context: ['MEASURED_RULES'] }),
  ...fieldsOf('levels', 'DEFAULT_EVALUATION_RULES.medals', 'medals', DEFAULT_EVALUATION_RULES.medals, {
    bronzeFrom: { feature: 'core_12', note: 'Piece medal by level over expected: bronze from', unit: 'percent', min: 10, max: 200, step: 1 },
    silverFrom: { feature: 'core_12', note: 'Silver from', unit: 'percent', min: 10, max: 200, step: 1 },
    goldAbove: { feature: 'core_12', note: 'Gold above (a level of 100 is always gold)', unit: 'percent', min: 10, max: 200, step: 1 },
  }, { context: ['MEDAL_RULES'] }),
  ...fieldsOf('levels', 'PRACTISED_RULES', 'practised', PRACTISED_RULES, {
    firstTry: { feature: 'core_14', note: 'A topic is practised with this many answers right at the first try... (a topic once practised stays so, a tried value\'s too)', unit: 'count', min: 5, max: 100, step: 1 },
    share: { feature: 'core_14', note: '...that are at least this share...', unit: 'share', min: 0.5, max: 1, step: 0.01 },
    last: { feature: 'core_14', note: '...of its newest answers, this many', unit: 'count', min: 10, max: 400, step: 5 },
  }, { context: ['RECENT_RULES'] }),
  ...fieldsOf('levels', 'RECENT_RULES', 'recent', RECENT_RULES, {
    items: { feature: 'core_14', note: 'A skill\'s value reads at least this many of a topic\'s newest answers (its best value is kept, a tried value\'s too)...', unit: 'count', min: 10, max: 400, step: 5 },
    records: { feature: 'core_14', note: '...and at least this many rounds', unit: 'count', min: 1, max: 50, step: 1 },
  }, { context: ['PRACTISED_RULES'] }),
  ...fieldsOf('levels', 'MEASURED_RULES', 'measured', MEASURED_RULES, {
    window: { feature: 'core_08', note: 'Hard bars of a piece: latest plays of a bar read', unit: 'count', min: 1, max: 50, step: 1 },
    minPlays: { feature: 'core_08', note: 'Hard bars: plays a bar needs before it is measured', unit: 'count', min: 1, max: 20, step: 1 },
    hardGap: { feature: 'core_08', note: 'Hard bars: how far below the piece\'s share right a bar must lie', unit: 'share', min: 0.01, max: 0.5, step: 0.01 },
    most: { feature: 'core_08', note: 'Hard bars: most named', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['HEAT'] }),
  ...fieldsOf('levels', 'PLACING_RULES', 'placing', PLACING_RULES, {
    minutes: { feature: 'ft_1_74', note: 'Placing round: no new tune after this long', unit: 'min', min: 1, max: 30, step: 1 },
    sure: { feature: 'ft_1_74', note: 'Placing round: a level is given when the student reads it with at least this chance', unit: 'share', min: 0.5, max: 0.99, step: 0.01 },
    over: { feature: 'ft_1_74', note: 'Placing round: over for a beginner at this chance that reading ends below the first level', unit: 'share', min: 0.5, max: 0.99, step: 0.01 },
    leastChance: { feature: 'ft_1_74', note: 'Placing round: no tune less likely than this to come out well', unit: 'share', min: 0, max: 0.8, step: 0.05 },
    mostTimes: { feature: 'ft_1_74', note: 'Placing round: one level is asked at most this often', unit: 'count', min: 1, max: 6, step: 1 },
  }, { context: ['PLACING_LIKELY', 'PLACING_RUN'] }),
  ...fieldsOf('levels', 'OFFER_RULES', 'placingOffer', OFFER_RULES, {
    notes: { feature: 'ft_1_74', note: 'Placing is offered after this many new notes above the student\'s levels...', unit: 'count', min: 1, max: 40, step: 1 },
    days: { feature: 'ft_1_74', note: '...met within this many days...', unit: 'days', min: 1, max: 60, step: 1 },
    right: { feature: 'ft_1_74', note: '...with this share right the first time...', unit: 'share', min: 0.5, max: 1, step: 0.01 },
    quickMs: { feature: 'ft_1_74', note: '...and found in this time or less, in the middle...', unit: 'ms', min: 300, max: 10000, step: 100 },
    times: { feature: 'ft_1_74', note: '...of at least this many times', unit: 'count', min: 1, max: 20, step: 1 },
  }, { context: ['PLACING_RULES'] }),
  ...fieldsOf('levels', 'ANSWER_RULES', 'placingAnswer', ANSWER_RULES, {
    slowFactor: { feature: 'ft_1_74', note: 'Placing: a key this many times later than the student\'s pace was worked out, not read', unit: 'factor', min: 1.1, max: 6, step: 0.1 },
    slowMs: { feature: 'ft_1_74', note: 'Placing: and at least this much later', unit: 'ms', min: 0, max: 3000, step: 50 },
    paceShare: { feature: 'ft_1_74', note: 'Placing: the student\'s pace is where this share of the steps is quicker', unit: 'share', min: 0, max: 0.9, step: 0.05 },
    paceSlack: { feature: 'ft_1_74', note: 'Placing: a harder tune may go this many times slower', unit: 'factor', min: 1, max: 3, step: 0.05 },
    slowestBeatMs: { feature: 'ft_1_74', note: 'Placing: a quarter note slower than this is not reading', unit: 'ms', min: 500, max: 6000, step: 100 },
    fullTimes: { feature: 'ft_1_74', note: 'Placing: one thing met more often in a tune counts as this many answers', unit: 'count', min: 1, max: 20, step: 1 },
  }, { context: ['PLACING_RULES'] }),

  // --- the next piece
  ...fieldsOf('book', 'SUGGEST_RULES', 'suggest', SUGGEST_RULES, {
    workDays: { feature: 'core_26', note: 'Next piece: a piece practised within this many days is still in work', unit: 'days', min: 1, max: 60, step: 1 },
    restAfter: { feature: 'core_26', note: 'Next piece: suggested on this many days running and not taken, a piece rests', unit: 'days', min: 1, max: 30, step: 1 },
    restDays: { feature: 'core_26', note: 'Next piece: for this many days', unit: 'days', min: 1, max: 120, step: 1 },
    readShare: { feature: 'core_26', note: 'Next piece: how much a piece only read says of what the hands can do', unit: 'share', min: 0, max: 1, step: 0.05 },
    waitsEach: { feature: 'core_26', note: 'Next piece: levels a new skill comes nearer with every piece known...', unit: 'levels', min: 0, max: 20, step: 1 },
    waitsMost: { feature: 'core_26', note: '...at most', unit: 'levels', min: 0, max: 40, step: 1 },
    newSkill: { feature: 'core_26', note: 'Next piece: from then on a piece that opens it is this much nearer', unit: 'levels', min: 0, max: 20, step: 1 },
    togetherEach: { feature: 'core_26', note: 'Next piece: levels hands together come nearer with every piece known...', unit: 'levels', min: 0, max: 20, step: 1 },
    togetherMost: { feature: 'core_26', note: '...at most', unit: 'levels', min: 0, max: 40, step: 1 },
    nothingNew: { feature: 'core_26', note: 'Next piece: how far away a piece with nothing new counts', unit: 'levels', min: 0, max: 40, step: 1 },
    studyExtra: { feature: 'core_26', note: 'Next piece: how much further away a study is than a tune', unit: 'levels', min: 0, max: 40, step: 1 },
    perPointBelow: { feature: 'core_26', note: 'Next piece: further away for each point of difficulty below what the student plays', unit: 'levels', min: 0, max: 20, step: 0.5 },
    knownShare: { feature: 'core_26', note: 'A piece played whole with this share right the first time is known', unit: 'share', min: 0.5, max: 1, step: 0.01 },
  }, { context: ['EXERCISE_RULES'] }),

  // --- the exchange
  ...fieldsOf('exchange', 'TEACH_RULES', 'teach', TEACH_RULES, {
    tries: { feature: 'ft_1_22', note: 'Tries the student has at a phrase a character teaches', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['TUNE_ASK_RULES'] }),

  // --- the island
  ...fieldsOf('island', 'WEATHER_RULES', 'weather', WEATHER_RULES, {
    source: { feature: 'ft_1_14', note: 'Where the wind and rain of Keri come from. 0: drawn by chance, the same odds all year. 1: drawn as in the records of past years, stormy winters and calm summers. 2, experimental: the real weather, asked from the internet once as the game starts (weather data by Open-Meteo.com, CC BY 4.0; it sees this computer\'s internet address and the place set below, nothing of the players)', unit: 'count', min: 0, max: 2, step: 1 },
    latitude: { feature: 'ft_1_14', note: 'The place of the real weather (source 2), so that the island can have the weather at home: degrees north, south below 0; Keri\'s lighthouse is 59.7. Sent to a tenth of a degree, about 10 km', unit: 'degrees', min: -90, max: 90, step: 0.1 },
    longitude: { feature: 'ft_1_14', note: 'The place of the real weather (source 2): degrees east, west below 0; Keri\'s lighthouse is 25', unit: 'degrees', min: -180, max: 180, step: 0.1 },
  }, { context: ['WEATHER_SOURCES', 'WEATHER_CLASSES'] }),
  ...fieldsOf('island', 'DEFAULT_PRESENCE_RULES', 'presence', DEFAULT_PRESENCE_RULES, {
    appearChance: { feature: 'ft_1_25', note: 'Chance that a character may be out on one of its days, when it is its turn (the teacher\'s cast page sets it per character)', unit: 'share', min: 0.05, max: 1, step: 0.05 },
    maxDaysAway: { feature: 'ft_1_25', note: 'Most of its days in a row the chance keeps a character away', unit: 'days', min: 0, max: 14, step: 1 },
    boatDays: { feature: 'ft_1_25', note: 'The teacher\'s boat is on the map this many days before a deadline', unit: 'days', min: 1, max: 60, step: 1 },
  }, { context: ['NEEDINESS'] }),
  ...fieldsOf('island', 'COMPANY_RULES', 'company', COMPANY_RULES, {
    first: { feature: 'ft_1_25', note: 'Characters out on the island at once at first, each in a place of its own', unit: 'count', min: 1, max: 9, step: 1 },
    most: { feature: 'ft_1_25', note: 'Characters out at once when two have the level to stand together', unit: 'count', min: 1, max: 9, step: 1 },
    together: { feature: 'ft_1_25', note: 'Level with the student from which characters may stand in one place, and each who reaches it brings a new one. Every character starts at level 1 and rises by playing with it', unit: 'levels', min: 1, max: 30, step: 1 },
    well: { feature: 'ft_1_25', note: 'Notes right at the first try for a day with a character to be worth a whole level', unit: 'share', min: 0, max: 1, step: 0.05 },
    fair: { feature: 'ft_1_25', note: 'Notes right at the first try for half a level; a day below it is worth a quarter', unit: 'share', min: 0, max: 1, step: 0.05 },
    notes: { feature: 'ft_1_25', note: 'Notes a day with a character needs before it is worth anything', unit: 'count', min: 1, max: 100, step: 1 },
    stayDays: { feature: 'ft_1_25', note: 'The same characters are out for this many days', unit: 'days', min: 1, max: 14, step: 1 },
    longest: { feature: 'ft_1_25', note: 'Of those the student has not spoken with for this many days one comes whatever its level', unit: 'days', min: 1, max: 90, step: 1 },
  }, { context: ['DEFAULT_PRESENCE_RULES'] }),
  ...fieldsOf('island', 'SKILL_RULES', 'skill', SKILL_RULES, {
    full: { feature: 'ft_1_82', note: 'Level with the student from which a character plays all its music, tune after tune', unit: 'levels', min: 1, max: 30, step: 1 },
    least: { feature: 'ft_1_82', note: 'Lines of a tune a character of the lowest level plays before it stops (a line is a bar or two)', unit: 'count', min: 1, max: 6, step: 1 },
    most: { feature: 'ft_1_82', note: 'And at most, one that plays all its music', unit: 'count', min: 1, max: 12, step: 1 },
    pause: { feature: 'ft_1_82', note: 'Phrases then left to the quiet piano at the lowest level, fewer with each level', unit: 'count', min: 0, max: 8, step: 1 },
    along: { feature: 'ft_1_82', note: 'Level from which a character plays along with another', unit: 'levels', min: 1, max: 30, step: 1 },
    tunes: { feature: 'ft_1_82', note: 'Tunes a character of the lowest level knows, more with each level', unit: 'count', min: 1, max: 20, step: 1 },
  }, { context: ['COMPANY_RULES'] }),
  ...fieldsOf('island', 'JAM_RULES', 'jam', JAM_RULES, {
    two: { feature: 'ft_1_82', note: 'Player level from which friends may meet to play at two places at once', unit: 'levels', min: 1, max: 30, step: 1 },
    three: { feature: 'ft_1_82', note: 'And at three', unit: 'levels', min: 1, max: 30, step: 1 },
    four: { feature: 'ft_1_82', note: 'And at four', unit: 'levels', min: 1, max: 30, step: 1 },
    more: { feature: 'ft_1_82', note: 'Two play at first, and one more for so many levels of theirs over the one at which they may stand together', unit: 'levels', min: 1, max: 10, step: 1 },
    most: { feature: 'ft_1_82', note: 'So many play at one place at most (three at the docks)', unit: 'count', min: 2, max: 8, step: 1 },
    full: { feature: 'ft_1_82', note: 'Levels of theirs over that one at which a jam is as long and full as it gets', unit: 'levels', min: 1, max: 30, step: 1 },
  }, { context: ['COMPANY_RULES', 'SKILL_RULES'] }),
  ...fieldsOf('island', 'EARSHOT_RULES', 'earshot', EARSHOT_RULES, {
    half: { feature: 'ft_1_82', note: 'Music from another place is half as loud at this distance', unit: 'metres', min: 5, max: 500, step: 5 },
    far: { feature: 'ft_1_82', note: 'And not heard from farther than this (the knoll is 77 m from the warden\'s house, the plaza 140 m)', unit: 'metres', min: 0, max: 500, step: 5 },
    dulls: { feature: 'ft_1_82', note: 'Its high tones fall to a third in this distance', unit: 'metres', min: 10, max: 1000, step: 10 },
  }, { context: ['SKILL_RULES'] }),
  ...fieldsOf('island', 'EARSHOT_RULES.window', 'earshotWindow', EARSHOT_RULES.window, {
    level: { feature: 'ft_1_82', note: 'Share of that music the window of the room lets in', unit: 'share', min: 0, max: 1, step: 0.05 },
    toneHz: { feature: 'ft_1_82', note: 'And the highest tones it lets in', unit: 'Hz', min: 200, max: 12000, step: 100 },
  }, { context: ['EARSHOT_RULES'] }),
  ...fieldsOf('island', 'DEFAULT_KIUR_RULES', 'kiur', DEFAULT_KIUR_RULES, {
    dailyFromGap: { feature: 'ft_1_27', note: 'Kiur reminds of a piece once a day from this gap between its expected level and the one coming', unit: 'points', min: 0, max: 100, step: 1 },
    everyVisitAboveGap: { feature: 'ft_1_27', note: 'Above this gap on every visit', unit: 'points', min: 0, max: 100, step: 1 },
  }, { context: ['DEFAULT_EVALUATION_RULES'] }),
  ...fieldsOf('island', 'BOAT_RULES', 'boatRound', BOAT_RULES, {
    toMoveOn: { feature: 'ft_1_86', note: 'Boat round: phrases (of 8) with nothing amiss that move on', unit: 'count', min: 1, max: 8, step: 1 },
    slowest: { feature: 'ft_1_86', note: 'Boat round: slowest pace, quarters a minute', unit: 'bpm', min: 30, max: 120, step: 1 },
    fastest: { feature: 'ft_1_86', note: 'Boat round: fastest pace', unit: 'bpm', min: 40, max: 200, step: 1 },
  }, { context: ['BOAT_RULES'] }),
  ...fieldsOf('island', 'EMBER_RULES', 'ember', EMBER_RULES, {
    toMoveOn: { feature: 'ft_1_87', note: 'Ember game: coins that move on', unit: 'count', min: 1, max: 6, step: 1 },
    pace: { feature: 'ft_1_87', note: 'Ember game: first pace', unit: 'bpm', min: 30, max: 120, step: 1 },
  }, { context: ['EMBER_RULES'] }),
  ...fieldsOf('island', 'HALVES_RULES', 'halves', HALVES_RULES, {
    holds: { feature: 'ft_1_88', note: 'Two halves of a tune: coins (of 8) that hold a half', unit: 'count', min: 1, max: 8, step: 1 },
    toMoveOn: { feature: 'ft_1_88', note: 'Two halves: coins (of 12) that make the tune whole', unit: 'count', min: 1, max: 12, step: 1 },
    pace: { feature: 'ft_1_88', note: 'Two halves: first pace', unit: 'bpm', min: 30, max: 120, step: 1 },
  }, { context: ['HALVES_RULES'] }),
  ...fieldsOf('island', 'LAST_WORD_RULES', 'lastWord', LAST_WORD_RULES, {
    toMoveOn: { feature: 'ft_1_85', note: 'Last word: lines found at the first try that move on', unit: 'count', min: 1, max: 4, step: 1 },
  }, { context: ['LAST_WORD_RULES'] }),
  ...fieldsOf('island', 'EVENING_RULES', 'evening', EVENING_RULES, {
    days: { feature: 'ft_1_83', note: 'Band evenings: days from the asking to the evening', unit: 'days', min: 1, max: 30, step: 1 },
    share: { feature: 'ft_1_83', note: 'Band evenings: share of a round\'s notes that holds the band together', unit: 'share', min: 0.1, max: 1, step: 0.05 },
  }, { context: ['PERSUADE_RULES'] }),
  ...fieldsOf('island', 'WISH_RULES', 'wish', WISH_RULES, {
    daysFar: { feature: 'ft_1_83', note: 'Band evenings: days when it asks for something still to be won or learned', unit: 'days', min: 1, max: 60, step: 1 },
    againAfter: { feature: 'ft_1_83', note: 'Band evenings: days until the same host asks again', unit: 'days', min: 0, max: 60, step: 1 },
    holds: { feature: 'ft_1_83', note: 'Band evenings: days a host who waits keeps others from asking', unit: 'days', min: 0, max: 60, step: 1 },
  }, { context: ['WISH_RULES'] }),
  ...fieldsOf('island', 'VISIT', 'visit', VISIT, {
    idleMs: { feature: 'ft_1_17', note: 'The room left alone this long goes round the island by itself', unit: 'ms', min: 10_000, max: 3_600_000, step: 5000 },
    stayMs: { feature: 'ft_1_17', note: 'And looks at each place this long', unit: 'ms', min: 5000, max: 600_000, step: 5000 },
  }, { context: ['AMBIENCE_VOLUMES'] }),
];

export const PLAY_ORDERS: readonly (readonly string[])[] = [
  ['trainers.lessonLight.litUntil', 'trainers.lessonLight.afterWrongUntil'],
  ['trainers.lessonLight.afterWrong', 'trainers.lessonLight.stuck'],
  ['trainers.rating.easyBelow', 'trainers.rating.hardAbove'],
  ['pay.exercise.quick', 'pay.exercise.quickAfterMiss'],
  ['pay.shape.evenFine', 'pay.shape.evenWorst'],
  ['levels.rise.newAnswers', 'levels.rise.answers'],
  ['levels.piece.minPracticeDays', 'levels.piece.trendDays'],
  ['levels.piece.minPlays', 'levels.piece.lastPlays'],
  ['levels.practised.firstTry', 'levels.practised.last'],
  ['levels.medals.bronzeFrom', 'levels.medals.silverFrom', 'levels.medals.goldAbove'],
  ['island.kiur.dailyFromGap', 'island.kiur.everyVisitAboveGap'],
  ['island.boatRound.slowest', 'island.boatRound.fastest'],
];
