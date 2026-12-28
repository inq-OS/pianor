/**
 * The values a grown-up may change on the System config page (ft_1_63, d368) without a new build: each is a field of a rules
 * object the game reads when it needs it, so a value written in at start counts everywhere. Every other parameter is listed
 * on the page read-only (`parameters.ts`).
 *
 * Like a calibration table in flash: the defaults are the code's, a changed value is kept per computer (`systemConfig.ts`)
 * and written into the rules object once when a page starts (`applyTunables`). A tunable's field must never be copied into
 * another constant at load (`copies.test.ts` checks it).
 */
import { AILMENT_RULES } from '../ailment/ailment';
import { AUTOTRAIN_BOUNDS, AUTOTRAIN_RULES, type AutotrainNumber } from '../autotrain/rules';
import { ARTICULATION_PLAYBACK } from '../chart/articulations';
import { DYNAMICS, DYNAMIC_LOUDNESS, type Dynamic } from '../chart/dynamics';
import { FERMATA_HOLD } from '../chart/fermata';
import { LOUDNESS_RULES } from '../chart/loudness';
import { DEFAULT_FOLLOW_RULES, DEFAULT_HOLD_RULES, DEFAULT_TEMPO_WINDOWS } from '../judge/timing';
import { FOCUS_RULES } from '../learn/stats';
import { HELP_RULES } from '../help/help';
import { PIANO_NAV_RULES } from '../navigation/pianoNavigation';
import { LEARN_RULES } from '../learn/plan';
import { PERFORMANCE_RULES } from '../learn/performance';
import { ACCURACY_RULES } from '../learn/accuracy';
import { SIDE_QUEST_RULES } from '../learn/sideQuests';
import { NOTE_LOOP_RULES } from '../learn/noteLoop';
import { PULSE_LOOP_RULES } from '../learn/pulseLoop';
import { MEDAL_RULES } from '../learn/progress';
import { PULSE_FOLLOW, PULSE_RULES } from '../learn/pulse';
import { RUSH_RULES, TEMPO_RULES } from '../learn/tempo';
import { EXCHANGE_RULES } from '../exchange/answer';
import { CONCEPT_RULES } from '../exchange/concept';
import { TUNE_ASK_RULES } from '../exchange/tuneMissed';
import { CARRY_RULES } from '../island/carriedTunes';
import { VOICE_RULES } from '../voices/rules';
import { ENDING_RULES } from '../ending/progress';
import { RHYTHM_TRAINER } from '../rhythm/progress';
import { STEADY_RULES } from '../steady/progress';
import { BY_EAR_RULES } from '../byear/progress';
import { JOINED_RULES } from '../joined/progress';
import { SLOW_RULES } from '../slow/progress';
import { STUCK_RULES } from '../learn/stepRows';
import { MODE_RULES } from '../mode/progress';
import { TRANSPOSE_RULES } from '../transpose/judge';
import { TOUCH_RULES } from '../trainer/touch';
import { LESSON_TOUCH } from '../lessons/touch';
import { LAP_BOUNDS, LAP_RULES } from '../transport/lapStreak';
import { MIDI_LATENCY } from '../transport/latency';
import { KEYBOARD_CLICK } from '../sound/keyboardClick';
import { HOLD_RULES } from '../young/hold';
import { FADE_RULE } from '../young/fading';
import { LIGHT_WAIT_RULE } from '../young/lightWait';
import { PAIR_PRESS } from '../young/rowPlay';
import { ROW_RULES } from '../young/rowTunes';
import { SHELF_RULES } from '../young/shelf';
import { SONG_TIME_RULES } from '../young/steady';
import { SONG_RULES } from '../young/songRun';
import { TIDY_RULES, WORKSET_RULES } from '../progression/worksets';
import { KEYBOARD_MODELS, KEYBOARD_VELOCITY, TOUCH_MEASURE_RULES } from '../velocity/velocity';
import { PRESS_ORDERS, PRESS_TUNABLES } from './pressTunables';
import { PLAY_ORDERS, PLAY_TUNABLES } from './playTunables';
import { fieldsOf, type Spec, type Tunable } from './tunable';

export { TUNABLE_GROUPS, type Tunable } from './tunable';

const velocityRange = (model: string): { soft: Spec; loud: Spec } => ({
  soft: { feature: 'core_23', note: `Softest press a ${model} keyboard sends (raw MIDI velocity): loudness 0`, unit: 'velocity', min: 1, max: 126, step: 1 },
  loud: { feature: 'core_23', note: `Hardest press a ${model} keyboard sends (raw MIDI velocity): loudness 1`, unit: 'velocity', min: 2, max: 127, step: 1 },
});

/** Every tunable, in the page's order within its group; the groups' own order is `TUNABLE_GROUPS`. */
export const TUNABLES: readonly Tunable[] = [
  ...fieldsOf('input', 'MIDI_LATENCY', 'midi', MIDI_LATENCY, {
    lateMs: { feature: 'core_01', note: 'The keyboard\'s delay, taken off every MIDI key\'s time while the click comes from the computer: how late the keyboard is against what is heard (timing lab proposes it); a piano with its own tap test (ft_1_89) uses that instead', unit: 'ms', min: -200, max: 400, step: 1 },
  }, { context: ['DEFAULT_TEMPO_WINDOWS', 'MATCH_AGREE_MS'], measured: 'delay' }),
  ...fieldsOf('input', 'MIDI_LATENCY', 'midi', MIDI_LATENCY, {
    keyboardClickLateMs: { feature: 'ft_0_07', note: 'The keyboard\'s delay while the click comes from the keyboard itself: MIDI there and back; a piano with its own tap test (ft_1_89) uses that instead', unit: 'ms', min: -200, max: 400, step: 1 },
  }, { context: ['DEFAULT_TEMPO_WINDOWS'], measured: 'keyboardDelay' }),
  ...fieldsOf('input', 'KEYBOARD_CLICK', 'keyboardClick', KEYBOARD_CLICK, {
    accentNote: { feature: 'ft_0_07', note: 'Drum note of the click on the bar\'s first beat, when the keyboard plays it (36 bass drum; per the manual 22 metronome bell)', unit: 'note', min: 13, max: 84, step: 1 },
    accentVelocity: { feature: 'ft_0_07', note: 'How hard the first beat\'s drum is struck', unit: 'velocity', min: 1, max: 127, step: 1 },
    beatNote: { feature: 'ft_0_07', note: 'Drum note of the click on the other beats (38 snare; per the manual 21 metronome click, 37 side stick)', unit: 'note', min: 13, max: 84, step: 1 },
    beatVelocity: { feature: 'ft_0_07', note: 'How hard the other beats\' drum is struck', unit: 'velocity', min: 1, max: 127, step: 1 },
  }, { context: ['MIDI_LATENCY'] }),
  ...KEYBOARD_MODELS.flatMap((model) => fieldsOf('input', `KEYBOARD_VELOCITY['${model}']`, `velocity.${model}`, KEYBOARD_VELOCITY[model], velocityRange(model), { context: ['TOUCH_MEASURE_RULES'], measured: 'velocity' })),
  ...fieldsOf('input', 'TOUCH_MEASURE_RULES', 'touchMeasure', TOUCH_MEASURE_RULES, {
    presses: { feature: 'core_23', note: 'Presses asked at each end when a player\'s touch is measured', unit: 'count', min: 3, max: 30, step: 1 },
    minPresses: { feature: 'core_23', note: 'Fewest presses at each end a measurement accepts', unit: 'count', min: 3, max: 30, step: 1 },
    minSpread: { feature: 'core_23', note: 'Least gap between soft and loud (raw velocity) a measurement accepts', unit: 'velocity', min: 1, max: 100, step: 1 },
  }, { context: ['KEYBOARD_VELOCITY'], measured: 'velocity' }),
  ...fieldsOf('input', 'HELP_RULES', 'help', HELP_RULES, {
    sign: { feature: 'ft_1_97', note: 'The "?" beside the gear that opens a screen\'s help: 1 shown, 0 not (F1 opens it either way)', unit: 'count', min: 0, max: 1, step: 1 },
    pulseVisits: { feature: 'ft_1_97', note: 'The "?" pulses on this many first visits to a screen, until its help is opened', unit: 'count', min: 0, max: 10, step: 1 },
  }, { context: ['PIANO_NAV_RULES'] }),
  ...fieldsOf('input', 'PIANO_NAV_RULES', 'pianoNav', PIANO_NAV_RULES, {
    on: { feature: 'ft_1_90', note: 'Getting around the game with the piano\'s keys: 1 on, 0 off', unit: 'count', min: 0, max: 1, step: 1 },
    lights: { feature: 'ft_1_90', note: 'The keys that do something light up: 1 yes, 0 no', unit: 'count', min: 0, max: 1, step: 1 },
    callKeys: { feature: 'ft_1_90', note: 'How the notes are called up: 2 the two lowest white keys together, 1 the lowest key alone', unit: 'count', min: 1, max: 2, step: 1 },
    togetherMs: { feature: 'ft_1_90', note: 'The two calling keys count as together this close', unit: 'ms', min: 50, max: 1000, step: 25 },
    callMs: { feature: 'ft_1_90', note: 'The two calling keys held longer than this are music', unit: 'ms', min: 300, max: 5000, step: 100 },
    notes: { feature: 'ft_1_90', note: 'Things on a page of notes: that many white keys up from middle C choose', unit: 'count', min: 3, max: 11, step: 1 },
    quietMs: { feature: 'ft_1_90', note: 'The calling keys bring the notes up only after this long with no other key; sooner they are music', unit: 'ms', min: 0, max: 3000, step: 50 },
    settleMs: { feature: 'ft_1_90', note: 'A key this soon after the notes came up chooses nothing', unit: 'ms', min: 0, max: 1500, step: 50 },
    idleS: { feature: 'ft_1_90', note: 'The notes go away after this long with no key', unit: 's', min: 5, max: 120, step: 5 },
    strays: { feature: 'ft_1_90', note: 'Keys in a row that stand on nothing before the notes go away', unit: 'count', min: 1, max: 10, step: 1 },
    strayMs: { feature: 'ft_1_90', note: 'Only keys that follow one another within this time count as such a row', unit: 'ms', min: 200, max: 5000, step: 100 },
    hintPauseS: { feature: 'ft_1_90', note: 'After this long a pause in the playing, the sign of the calling keys shows', unit: 's', min: 0, max: 30, step: 1 },
    hintS: { feature: 'ft_1_90', note: 'The sign of the calling keys shows for this long', unit: 's', min: 0, max: 30, step: 1 },
    growShare: { feature: 'ft_1_90', note: 'Another staff (the bass, notes further out) joins once this share of the notes it adds is read', unit: 'share', min: 0.1, max: 1, step: 0.05 },
    growAsks: { feature: 'ft_1_90', note: 'A note counts as read after at least this many asks of late...', unit: 'count', min: 1, max: 50, step: 1 },
    growMissed: { feature: 'ft_1_90', note: '...with at most this share of them missed...', unit: 'share', min: 0, max: 1, step: 0.05 },
    growMs: { feature: 'ft_1_90', note: '...and its middle time to the right key within this', unit: 'ms', min: 500, max: 20000, step: 250 },
  }, { context: ['SHELF_RULES'] }),
  ...fieldsOf('tempo', 'DEFAULT_TEMPO_WINDOWS', 'windows', DEFAULT_TEMPO_WINDOWS, {
    perfectMs: { feature: 'core_01', note: 'A press this close to its time scores 100', unit: 'ms', min: 10, max: 300, step: 5 },
    goodMs: { feature: 'core_01', note: 'A press this close counts as on time; beyond, early or late', unit: 'ms', min: 20, max: 400, step: 5 },
    goodBeats: { feature: 'core_01', note: 'At a slow tempo a press this share of a beat off is on time too, where that is longer', unit: 'beats', min: 0, max: 0.4, step: 0.01 },
    windowMs: { feature: 'core_01', note: 'Beyond this the note is missed (also cut to half the gap to its neighbours)', unit: 'ms', min: 100, max: 1000, step: 10 },
  }, { context: ['MIDI_LATENCY', 'PRESS_RULES'], measured: 'delay' }),
  ...fieldsOf('tempo', 'DEFAULT_HOLD_RULES', 'hold', DEFAULT_HOLD_RULES, {
    fullFraction: { feature: 'core_01', note: 'A hold of this share of the note\'s value counts as full...', unit: 'share', min: 0.5, max: 1, step: 0.01 },
    slackMs: { feature: 'core_01', note: '...or of the value less this, whichever is longer', unit: 'ms', min: 0, max: 300, step: 5 },
    tapFactor: { feature: 'core_01', note: 'Factor on the press score of a tap; rises to 1 at a full hold', unit: 'factor', min: 0, max: 1, step: 0.05 },
  }, { context: ['DEFAULT_TEMPO_WINDOWS', 'MIDI_LATENCY'] }),
  ...fieldsOf('tempo', 'DEFAULT_FOLLOW_RULES', 'follow', DEFAULT_FOLLOW_RULES, {
    band: { feature: 'core_01', note: 'The following clock may leave the set tempo by this share either way', unit: 'share', min: 0, max: 0.5, step: 0.01 },
    gain: { feature: 'core_01', note: 'Share of the difference to the pace just played the clock takes at a gap of a beat or longer (a shorter gap its share of it)', unit: 'share', min: 0, max: 1, step: 0.05 },
  }, { context: ['DEFAULT_TEMPO_WINDOWS'] }),
  ...fieldsOf('touch', 'TOUCH_RULES', 'bands', TOUCH_RULES, {
    staccatoFrom: { feature: 'ft_1_60', note: 'Held share of the time to the next press under which a note is staccatissimo', unit: 'share', min: 0, max: 1, step: 0.01 },
    staccatoMs: { feature: 'ft_1_60', note: 'Where a staccato is asked, a key down this long is long enough for it at any pace', unit: 'ms', min: 0, max: 300, step: 5 },
    portatoFrom: { feature: 'ft_1_60', note: 'Under this (from staccatoFrom) a staccato', unit: 'share', min: 0, max: 1, step: 0.01 },
    tenutoFrom: { feature: 'ft_1_60', note: 'Under this (from portatoFrom) a portato, unless its gap is under portatoGapMs', unit: 'share', min: 0, max: 1, step: 0.01 },
    legatoFrom: { feature: 'ft_1_60', note: 'From this on (or a gap under legatoGapMs) a legato', unit: 'share', min: 0, max: 1, step: 0.01 },
    portatoGapMs: { feature: 'ft_1_60', note: 'A portato\'s gap is at least this long, so a fast one is still heard apart', unit: 'ms', min: 0, max: 300, step: 5 },
    legatoGapMs: { feature: 'ft_1_60', note: 'A gap under this is no gap', unit: 'ms', min: 0, max: 300, step: 5 },
    pauseFactor: { feature: 'ft_1_60', note: 'A slot this many times the usual time per beat is a pause to read: not judged', unit: 'factor', min: 1.5, max: 5, step: 0.1 },
    slipMs: { feature: 'ft_1_60', note: 'A slot this short or shorter is a slip: not judged', unit: 'ms', min: 0, max: 400, step: 10 },
  }, { context: ['MIDI_LATENCY', 'PRESS_RULES'] }),
  ...fieldsOf('touch', 'LESSON_TOUCH', 'lesson', LESSON_TOUCH, {
    fermata: { feature: 'ft_1_39', note: 'Theory lessons: a note under a fermata is held at least this many times its written length, by the pace of the other notes', unit: 'factor', min: 1, max: 1.9, step: 0.05 },
    louder: { feature: 'ft_1_39', note: 'Theory lessons: an accented note is at least this much louder than the plain notes\' middle, and the second half of a crescendo than its first (of the loudness from 0 to 1)', unit: 'share', min: 0.01, max: 0.5, step: 0.01 },
    joinedGapMs: { feature: 'ft_1_39', note: 'Theory lessons: notes under a slur count as joined over a gap up to this', unit: 'ms', min: 0, max: 300, step: 5 },
    slower: { feature: 'ft_1_39', note: 'Theory lessons: the last notes of a ritardando take at least this many times the time of the notes before it; those of an accelerando as many times less', unit: 'factor', min: 1.02, max: 1.6, step: 0.01 },
    quick: { feature: 'ft_1_39', note: 'Theory lessons: the keys of an ornament follow each other within this share of a quarter, by the pace of the plain notes', unit: 'share', min: 0.15, max: 0.9, step: 0.05 },
    leaning: { feature: 'ft_1_39', note: 'Theory lessons: an appoggiatura lasts at least this share of its length, by the pace of the plain notes', unit: 'share', min: 0.3, max: 0.95, step: 0.05 },
    metronome: { feature: 'ft_1_39', note: 'Theory lessons: a phrase under a metronome mark goes at its tempo, at most this many times faster or slower', unit: 'factor', min: 1.05, max: 1.6, step: 0.01 },
  }, { context: ['TOUCH_RULES', 'KEYBOARD_VELOCITY'], measured: 'velocity' }),
  ...fieldsOf('playback', 'ARTICULATION_PLAYBACK', 'marks', ARTICULATION_PLAYBACK, {
    staccatoShare: { feature: 'core_09', note: 'Share of its written length a staccato note sounds, and its full hold in Tempo mode', unit: 'share', min: 0.2, max: 0.9, step: 0.05 },
    staccatissimoShare: { feature: 'core_09', note: 'The same for a staccatissimo (a wedge)', unit: 'share', min: 0.1, max: 0.6, step: 0.05 },
    portatoShare: { feature: 'ft_1_60', note: 'Share a portato note (dot under a slur or with a line) sounds, and its full hold in Tempo mode', unit: 'share', min: 0.5, max: 0.95, step: 0.05 },
    accentVelocity: { feature: 'core_09', note: 'Added to the velocity of an accented note', unit: 'velocity', min: 0, max: 60, step: 1 },
    marcatoVelocity: { feature: 'core_09', note: 'Added to the velocity of a marcato note', unit: 'velocity', min: 0, max: 60, step: 1 },
  }, { context: ['PLAYBACK_VELOCITY'] }),
  ...fieldsOf('playback', 'FERMATA_HOLD', 'fermata', FERMATA_HOLD, {
    longer: { feature: 'core_09', note: 'A note under a fermata sounds this share of its written length longer when the game plays, and Tempo mode\'s clock stands as long before the next note is due', unit: 'share', min: 0, max: 2, step: 0.1 },
    mostMs: { feature: 'core_09', note: 'The most a fermata adds, at the written tempo', unit: 'ms', min: 0, max: 6000, step: 100 },
  }, { context: ['TEMPO_RULES'] }),
  ...fieldsOf('playback', 'DYNAMIC_LOUDNESS', 'dynamicLoudness', DYNAMIC_LOUDNESS, Object.fromEntries(DYNAMICS.map((mark): [Dynamic, Spec] => [
    mark, { feature: 'core_09', note: `How loud a note under ${mark} sounds when the game plays, as a share of a piece with no mark`, unit: 'share', min: 0.1, max: 1.6, step: 0.05 },
  ])) as Record<Dynamic, Spec>, { context: ['LOUDNESS_RULES', 'PLAYBACK_VELOCITY'] }),
  ...fieldsOf('playback', 'LOUDNESS_RULES', 'loudness', LOUDNESS_RULES, {
    step: { feature: 'core_09', note: 'How far a hairpin goes when no mark says where it ends', unit: 'share', min: 0, max: 0.6, step: 0.05 },
    sudden: { feature: 'core_09', note: 'Added to a note under sf or sfz', unit: 'share', min: 0, max: 0.6, step: 0.05 },
  }, { context: ['DYNAMIC_LOUDNESS', 'PLAYBACK_VELOCITY'] }),
  ...fieldsOf('learn', 'LEARN_RULES', 'plan', LEARN_RULES, {
    chunkUnits: { feature: 'ft_1_32', note: 'Bars in a chunk learned before the next', unit: 'bars', min: 1, max: 16, step: 1 },
    wholeRuns: { feature: 'ft_1_32', note: 'Perfect whole runs in a row that finish the learning', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['MARKER_RULES', 'MEDAL_RULES'] }),
  ...fieldsOf('learn', 'NOTE_LOOP_RULES', 'noteLoop', NOTE_LOOP_RULES, {
    after: { feature: 'ft_1_32', note: 'Runs of a step with a wrong key at the same note before that note is looped', unit: 'count', min: 2, max: 10, step: 1 },
    clean: { feature: 'ft_1_32', note: 'Clean laps in a row that end the loop', unit: 'count', min: 1, max: 5, step: 1 },
    most: { feature: 'ft_1_32', note: 'The loop ends after this many laps, clean or not', unit: 'count', min: 1, max: 20, step: 1 },
    barAfter: { feature: 'ft_1_32', note: 'Runs of a short step in a row that did not count before its hardest bar is looped', unit: 'count', min: 2, max: 30, step: 1 },
    barAfterLong: { feature: 'ft_1_32', note: 'The same for a play of joined chunks or the whole piece', unit: 'count', min: 1, max: 20, step: 1 },
  }, { context: ['LEARN_RULES', 'MARKER_RULES'] }),
  ...fieldsOf('learn', 'LAP_RULES', 'laps', LAP_RULES, {
    inRow: { feature: 'core_03', note: 'Marked bars: clean laps in a row that turn the count gold', unit: 'count', ...LAP_BOUNDS.inRow, step: 1 },
    slowerAfter: { feature: 'core_03', note: 'Marked bars: laps in a row with a miss before a slower tempo is offered', unit: 'count', ...LAP_BOUNDS.slowerAfter, step: 1 },
  }, { context: ['NOTE_LOOP_RULES'] }),
  ...fieldsOf('learn', 'TEMPO_RULES', 'tempo', TEMPO_RULES, {
    tolerance: { feature: 'ft_1_32', note: 'A gap is even within this share of the run\'s own pace', unit: 'share', min: 0.05, max: 1, step: 0.05 },
    haltFactor: { feature: 'ft_1_32', note: 'A gap this many times its written length is a halt', unit: 'factor', min: 1.5, max: 10, step: 0.5 },
    steadyShare: { feature: 'ft_1_32', note: 'A run is steady with no halt and at least this share of even gaps', unit: 'share', min: 0, max: 1, step: 0.05 },
    roundTo: { feature: 'ft_1_32', note: 'A learned tempo is rounded down to this many BPM', unit: 'count', min: 1, max: 20, step: 1 },
    asks: { feature: 'ft_1_32', note: 'Times an uneven run with every note right is asked again', unit: 'count', min: 0, max: 10, step: 1 },
  }, { context: ['RUSH_RULES', 'FOCUS_RULES'] }),
  ...fieldsOf('learn', 'RUSH_RULES', 'rush', RUSH_RULES, {
    over: { feature: 'ft_1_32', note: 'Rushing: the latest gaps are this share faster than the baseline tempo', unit: 'share', min: 0.05, max: 1, step: 0.05 },
    gaps: { feature: 'ft_1_32', note: 'Gaps looked at before rushing is said', unit: 'count', min: 1, max: 20, step: 1 },
  }, { context: ['TEMPO_RULES'] }),
  ...fieldsOf('learn', 'FOCUS_RULES', 'focus', FOCUS_RULES, {
    runs: { feature: 'ft_1_32', note: 'Latest runs the focus looks at', unit: 'count', min: 1, max: 20, step: 1 },
    slowBar: { feature: 'ft_1_32', note: 'A bar is slow from this percent of the run\'s pace', unit: 'percent', min: 100, max: 300, step: 5 },
    drift: { feature: 'ft_1_32', note: 'The tempo drifts from this percent', unit: 'percent', min: 1, max: 50, step: 1 },
    uneven: { feature: 'ft_1_32', note: 'Playing is uneven from this robust spread (percent)', unit: 'percent', min: 1, max: 50, step: 1 },
    handGap: { feature: 'ft_1_32', note: 'A hand is the weaker one from this many points more spread', unit: 'points', min: 1, max: 50, step: 1 },
    tempoVaries: { feature: 'ft_1_32', note: 'The tempo is not settled while even runs differ by more than this percent', unit: 'percent', min: 1, max: 50, step: 1 },
    most: { feature: 'ft_1_32', note: 'Most focus points shown', unit: 'count', min: 1, max: 6, step: 1 },
  }, { context: ['TEMPO_RULES'] }),
  ...fieldsOf('learn', 'MEDAL_RULES', 'medal', MEDAL_RULES, {
    silverMisses: { feature: 'ft_1_32', note: 'A bar with at most this many misses earns silver (none: gold)', unit: 'count', min: 0, max: 10, step: 1 },
    goldenPlays: { feature: 'ft_1_32', note: 'Clean plays in a row in practice that make a bar golden', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['MARKER_RULES', 'LEARN_RULES'] }),
  ...fieldsOf('learn', 'PULSE_RULES', 'pulse', PULSE_RULES, {
    bandGold: { feature: 'ft_1_64', note: 'Pulse: every note within this share of a beat of where its written length puts it: gold', unit: 'share', min: 0.02, max: 0.5, step: 0.01 },
    bandSilver: { feature: 'ft_1_64', note: 'Pulse: within this share: silver', unit: 'share', min: 0.02, max: 0.5, step: 0.01 },
    bandBronze: { feature: 'ft_1_64', note: 'Pulse: within this share: bronze, and the least for a bar to be even', unit: 'share', min: 0.02, max: 0.5, step: 0.01 },
    floorMs: { feature: 'ft_1_64', note: 'Pulse: no band is narrower than this, for the keyboard\'s jitter', unit: 'ms', min: 0, max: 100, step: 1 },
    floorBronzeMs: { feature: 'ft_1_64', note: 'Pulse: the bronze band is no narrower than this, for two hands a little apart on a quick beat', unit: 'ms', min: 0, max: 150, step: 1 },
    driftMax: { feature: 'ft_1_64', note: 'Pulse: largest tempo change from a run\'s start to its end that still counts', unit: 'share', min: 0, max: 0.5, step: 0.01 },
    driftNoise: { feature: 'ft_1_64', note: 'Pulse: a larger change counts too while it is less than this many times what the unevenness of the notes makes of itself (0: never)', unit: 'count', min: 0, max: 4, step: 0.1 },
    wholeRuns: { feature: 'ft_1_64', note: 'Pulse: counted whole-piece runs that win the layer', unit: 'count', min: 1, max: 10, step: 1 },
    helpAfter: { feature: 'ft_1_64', note: 'Pulse: runs of a step that did not count before the click helps the next one', unit: 'count', min: 1, max: 10, step: 1 },
    chunkTries: { feature: 'ft_1_64', note: 'Pulse: runs in a row that do not count before a chunk\'s Pulse step lets Notes go on for the day (0: Pulse only after all of Notes)', unit: 'count', min: 0, max: 20, step: 1 },
    longOff: { feature: 'ft_1_64', note: 'Pulse and Tempo: the share of a long run\'s or a pass\'s notes that may be off the beat, where it is more than the accuracy line allows (0: the line alone, 0.05: one note in 20)', unit: 'share', min: 0, max: 0.2, step: 0.01 },
  }, { context: ['MIDI_LATENCY', 'DEFAULT_FOLLOW_RULES', 'TEMPO_RULES', 'LEARN_RULES'], measured: 'notesSpread' }),
  ...fieldsOf('learn', 'PULSE_LOOP_RULES', 'pulseLoop', PULSE_LOOP_RULES, {
    after: { feature: 'ft_1_64', note: 'Pulse: runs of a step in a row that did not count before its hardest bars are looped', unit: 'count', min: 2, max: 30, step: 1 },
    bars: { feature: 'ft_1_64', note: 'Pulse: bars in that loop, the hardest last', unit: 'bars', min: 1, max: 4, step: 1 },
    clean: { feature: 'ft_1_64', note: 'Pulse: even laps in a row that end the loop', unit: 'count', min: 1, max: 5, step: 1 },
    most: { feature: 'ft_1_64', note: 'Pulse: the loop ends after this many laps, even or not', unit: 'count', min: 1, max: 20, step: 1 },
  }, { context: ['PULSE_RULES', 'NOTE_LOOP_RULES'] }),
  ...fieldsOf('learn', 'STUCK_RULES', 'stuck', STUCK_RULES, {
    runs: { feature: 'ft_1_64', note: 'Notes and Pulse: runs in a row that did not count at one step before the teacher sees the student as stuck there', unit: 'count', min: 2, max: 50, step: 1 },
  }, { context: ['PULSE_RULES', 'MEDAL_RULES'] }),
  ...fieldsOf('learn', 'PULSE_FOLLOW', 'pulseFollow', PULSE_FOLLOW, {
    lockGain: { feature: 'ft_1_64', note: 'Pulse clock: share of the difference to the pace just played it takes while it locks on', unit: 'share', min: 0, max: 1, step: 0.05 },
    lockBand: { feature: 'ft_1_64', note: 'Pulse clock: how far from its start pace it may lock on, either way', unit: 'share', min: 0, max: 1, step: 0.05 },
    lockBars: { feature: 'ft_1_64', note: 'Pulse clock: bars of locking on before it holds', unit: 'bars', min: 1, max: 4, step: 1 },
    lockGaps: { feature: 'ft_1_64', note: 'Pulse clock: and at least this many gaps, so a first bar of one long note still locks', unit: 'count', min: 1, max: 12, step: 1 },
  }, { context: ['DEFAULT_FOLLOW_RULES'] }),
  ...fieldsOf('learn', 'AUTOTRAIN_RULES', 'autotrain', AUTOTRAIN_RULES, Object.fromEntries((Object.keys(AUTOTRAIN_BOUNDS) as AutotrainNumber[]).map((key) => {
    const { unit, min, max, step, note } = AUTOTRAIN_BOUNDS[key];
    return [key, { feature: 'ft_1_35', note, unit, min, max, step }];
  })), { context: ['PULSE_RULES', 'TEMPO_RULES', 'MAX_PULSE_TESTS'] }),
  ...fieldsOf('learn', 'PERFORMANCE_RULES', 'performance', PERFORMANCE_RULES, {
    silverDays: { feature: 'ft_1_67', note: 'Performance: different days with a silver run or better that make the stage silver', unit: 'days', min: 1, max: 10, step: 1 },
    goldDays: { feature: 'ft_1_67', note: 'Performance: different days with a gold run that make the stage gold', unit: 'days', min: 1, max: 10, step: 1 },
    breakdownSteps: { feature: 'ft_1_67', note: 'Performance: slipped steps in a row that are a breakdown (the run does not count)', unit: 'count', min: 2, max: 20, step: 1 },
    missionRuns: { feature: 'ft_1_67', note: 'Performance: laps in a row a spot of the grind screen holds before the next spot', unit: 'count', min: 1, max: 10, step: 1 },
    fastMs: { feature: 'ft_1_67', note: 'Mistake spots: steps closer than this are fast notes, whose late or missed note counts under Tempo', unit: 'ms', min: 100, max: 1000, step: 10 },
    offsetMs: { feature: 'ft_1_67', note: 'Performance: most of the student\'s own steady offset taken off a run once it is over (0: none)', unit: 'ms', min: 0, max: 150, step: 5 },
    offsetNotes: { feature: 'ft_1_67', note: 'Performance: fewest right keys a run\'s steady offset is read from', unit: 'count', min: 3, max: 50, step: 1 },
    offsetSpreadMs: { feature: 'ft_1_67', note: 'Performance: largest spread of a run\'s timing that is still a steady offset', unit: 'ms', min: 10, max: 100, step: 5 },
    offsetDriftMs: { feature: 'ft_1_67', note: 'Performance: most a run\'s timing may move from part to part and still be a steady offset, not a drag', unit: 'ms', min: 2, max: 50, step: 1 },
  }, { context: ['DEFAULT_TEMPO_WINDOWS', 'AUTOTRAIN_RULES', 'MAX_PERFORMANCE_TESTS', 'ACCURACY_RULES', 'MIDI_LATENCY'] }),
  ...fieldsOf('learn', 'ACCURACY_RULES', 'accuracy', ACCURACY_RULES, {
    bronze: { feature: 'ft_1_67', note: 'Accuracy lines: share of steps right a bronze run stands for', unit: 'share', min: 0.8, max: 0.999, step: 0.001 },
    silver: { feature: 'ft_1_67', note: 'Accuracy lines: share of steps right a silver run stands for', unit: 'share', min: 0.8, max: 0.999, step: 0.001 },
    gold: { feature: 'ft_1_67', note: 'Accuracy lines: share of steps right a gold run stands for', unit: 'share', min: 0.8, max: 0.999, step: 0.001 },
    sure: { feature: 'ft_1_67', note: 'Accuracy lines: share of runs a player at a line\'s accuracy stays within its slips', unit: 'share', min: 0.5, max: 0.99, step: 0.01 },
    goldFloor: { feature: 'ft_1_67', note: 'Accuracy lines: slips a gold run may always have, however short the piece', unit: 'count', min: 0, max: 5, step: 1 },
    silverFloor: { feature: 'ft_1_67', note: 'Accuracy lines: slips a silver run may always have', unit: 'count', min: 0, max: 8, step: 1 },
    bronzeFloor: { feature: 'ft_1_67', note: 'Accuracy lines: slips a bronze run may always have', unit: 'count', min: 0, max: 12, step: 1 },
  }, { context: ['PERFORMANCE_RULES'] }),
  ...fieldsOf('learn', 'SIDE_QUEST_RULES', 'sideQuests', SIDE_QUEST_RULES, {
    sightPassages: { feature: 'ft_1_68', note: 'First sight quest: counted passages of the piece\'s focus whose median must reach the player\'s own', unit: 'count', min: 1, max: 50, step: 1 },
    touchCount: { feature: 'ft_1_68', note: 'Touch quest: share of the asked notes in band for a run to count', unit: 'share', min: 0.5, max: 1, step: 0.01 },
    touchHelpAfter: { feature: 'ft_1_68', note: 'Touch quest: runs that did not count before the chunks are offered one by one, and tries a chunk gets before the next one', unit: 'count', min: 1, max: 10, step: 1 },
    slipRow: { feature: 'ft_1_68', note: 'Ear quest: rounds found at the first press, in a row, that clear a step', unit: 'count', min: 1, max: 10, step: 1 },
    slipChoices: { feature: 'ft_1_68', note: 'Ear quest: a step needs this many different wrong notes in the piece, or it is left out', unit: 'count', min: 1, max: 20, step: 1 },
    slipLitSteps: { feature: 'ft_1_68', note: 'Ear quest: the notes light up as they sound in this many of the steps with a wrong key (0: never)', unit: 'count', min: 0, max: 5, step: 1 },
    timeLitSteps: { feature: 'ft_1_68', note: 'Ear quest: the notes light up as they sound in this many of the steps with a wrong length (0: never)', unit: 'count', min: 0, max: 3, step: 1 },
    timeTries: { feature: 'ft_1_68', note: 'Ear quest: times a bar found is played before a wrong rhythm no longer holds the round (1: the rhythm is never asked)', unit: 'count', min: 1, max: 10, step: 1 },
    mendRow: { feature: 'ft_1_68', note: 'Mend quest: counted rounds in a row that clear a step', unit: 'count', min: 1, max: 10, step: 1 },
    mendChoices: { feature: 'ft_1_68', note: 'Mend quest: a step needs this many different answers in the piece, or it is left out', unit: 'count', min: 1, max: 20, step: 1 },
    mendRight: { feature: 'ft_1_68', note: 'Mend quest: share of a round\'s missing notes that must be right at the first key for it to count', unit: 'share', min: 0.25, max: 1, step: 0.05 },
    mendLitSteps: { feature: 'ft_1_68', note: 'Mend quest: the notes and the empty places light up as they sound in this many steps from the first (0: never)', unit: 'count', min: 0, max: 5, step: 1 },
    signLitSteps: { feature: 'ft_1_68', note: 'Mend quest: the notes light up as they sound in this many of the steps with a wrong key signature (0: never)', unit: 'count', min: 0, max: 3, step: 1 },
  }, { context: ['TOUCH_RULES'] }),
  ...fieldsOf('learn', 'TRANSPOSE_RULES', 'transpose', TRANSPOSE_RULES, {
    firstTry: { feature: 'ft_1_72', note: 'Transposing: share of a round\'s missing notes that must be right at the first key for it to count', unit: 'share', min: 0.5, max: 1, step: 0.05 },
    row: { feature: 'ft_1_72', note: 'Transposing: counted rounds in a row that clear a step', unit: 'count', min: 1, max: 10, step: 1 },
    tunes: { feature: 'ft_1_72', note: 'Transposing: a tune is drawn from this many that serve the step; fewer learned ones, and tunes of the level come in', unit: 'count', min: 1, max: 10, step: 1 },
    pace: { feature: 'ft_1_72', note: 'Transposing, and major and minor: the pace of the last step, played in time, as a share of the tune\'s own', unit: 'share', min: 0.3, max: 1, step: 0.05 },
  }, { context: ['SIDE_QUEST_RULES'] }),
  ...fieldsOf('learn', 'ENDING_RULES', 'ending', ENDING_RULES, {
    row: { feature: 'ft_1_75', note: 'Endings: rounds with every missing note right at the first key, in a row, that clear a step', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['TRANSPOSE_RULES'] }),
  ...fieldsOf('learn', 'MODE_RULES', 'mode', MODE_RULES, {
    firstTry: { feature: 'ft_1_76', note: 'Major and minor: share of a round\'s missing notes, the changed ones aside, that must be right at the first key for it to count', unit: 'share', min: 0.5, max: 1, step: 0.05 },
    row: { feature: 'ft_1_76', note: 'Major and minor: counted rounds in a row that clear a step', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['TRANSPOSE_RULES'] }),
  ...fieldsOf('learn', 'STEADY_RULES', 'steady', STEADY_RULES, {
    row: { feature: 'ft_1_77', note: 'A steady beat: counted rounds in a row that clear a step', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['PULSE_RULES'] }),
  ...fieldsOf('learn', 'BY_EAR_RULES', 'byEar', BY_EAR_RULES, {
    row: { feature: 'ft_1_92', note: 'Notes by ear: counted rounds in a row that clear a step', unit: 'count', min: 1, max: 10, step: 1 },
    firstTry: { feature: 'ft_1_92', note: 'Notes by ear: share of the missing notes right at the first key for a round to count', unit: 'share', min: 0.5, max: 1, step: 0.05 },
    help: { feature: 'ft_1_92', note: 'Notes by ear: wrong keys for one note before an arrow shows the way', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['TRANSPOSE_RULES'] }),
  ...fieldsOf('learn', 'SLOW_RULES', 'slow', SLOW_RULES, {
    row: { feature: 'ft_1_96', note: 'A slow pace: counted rounds in a row that clear a step', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['PULSE_RULES'] }),
  ...fieldsOf('learn', 'JOINED_RULES', 'joined', JOINED_RULES, {
    row: { feature: 'ft_1_91', note: 'Joining notes: counted rounds in a row that clear a step', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['TOUCH_RULES'] }),
  ...fieldsOf('learn', 'RHYTHM_TRAINER', 'rhythm', RHYTHM_TRAINER, {
    bpm: { feature: 'ft_1_78', note: 'The rhythm trainer: the tempo a new player starts at', unit: 'count', min: 50, max: 120, step: 10 },
    numbersFor: { feature: 'ft_1_78', note: 'The numbers under the beats go once so many rounds of a level had no miss', unit: 'count', min: 1, max: 10, step: 1 },
    mayReturn: { feature: 'ft_1_78', note: 'The most bars that may come back in a round that still counts for its XP', unit: 'count', min: 0, max: 6, step: 1 },
    oneTapMs: { feature: 'ft_1_78', note: 'Two keys struck within this are one tap', unit: 'ms', min: 0, max: 120, step: 10 },
    holdSlack: { feature: 'ft_1_78', note: 'How much of a beat a long note may be let go too soon, or held on over a rest', unit: 'beats', min: 0.1, max: 1, step: 0.1 },
    twoBarsFrom: { feature: 'ft_1_78', note: 'The level of the values ladder from which half of a round\'s rhythms are two bars long', unit: 'count', min: 1, max: 18, step: 1 },
    fourBarsFrom: { feature: 'ft_1_78', note: 'The level of the values ladder from which they are four bars long', unit: 'count', min: 1, max: 18, step: 1 },
    otherMeters: { feature: 'ft_1_78', note: 'The share of rounds in 3/4, 2/4 or 6/8, where the level has bars in one', unit: 'share', min: 0, max: 1, step: 0.1 },
    nextWay: { feature: 'ft_1_78', note: 'Both hands: counted rounds that bring the next way they go together', unit: 'count', min: 1, max: 10, step: 1 },
    holdsAt: { feature: 'ft_1_78', note: 'An old value under this share right in both its newest 20 answers and its latest ones brings the next round one level back', unit: 'share', min: 0.5, max: 1, step: 0.01 },
    holdsOver: { feature: 'ft_1_78', note: 'Over how many of its latest answers an old value is judged, beside its newest 20', unit: 'count', min: 10, max: 100, step: 10 },
  }, { context: ['DEFAULT_TEMPO_WINDOWS'] }),
  ...fieldsOf('young', 'LIGHT_WAIT_RULE', 'lightWait', LIGHT_WAIT_RULE, {
    window: { feature: 'ft_1_61', note: 'Latest awaited notes the growing key-light wait looks at (a profile keeps at most 40)', unit: 'count', min: 5, max: 40, step: 1 },
    growAt: { feature: 'ft_1_61', note: 'The wait grows once this many of them beat the light', unit: 'count', min: 1, max: 40, step: 1 },
    backBelow: { feature: 'ft_1_61', note: 'The wait shrinks once fewer than this many beat the light', unit: 'count', min: 0, max: 40, step: 1 },
    topS: { feature: 'ft_1_61', note: 'Past this wait (or the teacher\'s start, if higher) the key light goes off', unit: 's', min: 2, max: 60, step: 1 },
    stepS: { feature: 'ft_1_61', note: 'Seconds the wait grows or shrinks at a time', unit: 's', min: 1, max: 10, step: 1 },
  }, { context: ['YOUNG_DEFAULTS', 'LIGHT_AFTER_SECONDS'] }),
  ...fieldsOf('young', 'FADE_RULE', 'fade', FADE_RULE, {
    window: { feature: 'ft_1_61', note: 'Latest readings of a note that decide whether one of its colour helps goes (a profile keeps at most 20)', unit: 'count', min: 5, max: 20, step: 1 },
    onAt: { feature: 'ft_1_61', note: 'One help goes once this many of them were right at the first key and quick', unit: 'count', min: 1, max: 20, step: 1 },
    backBelow: { feature: 'ft_1_61', note: 'The last help comes back once fewer than this many were', unit: 'count', min: 0, max: 20, step: 1 },
    withinMs: { feature: 'ft_1_61', note: 'A note is read when its key comes sooner than this, past the length of the note before it', unit: 'ms', min: 1000, max: 10000, step: 250 },
  }, { context: ['LIGHT_WAIT_RULE'] }),
  ...fieldsOf('young', 'HOLD_RULES', 'hold', HOLD_RULES, {
    beatMs: { feature: 'ft_1_61', note: 'A beat of the colour row: a dot of one beat fills its bubble in this time held', unit: 'ms', min: 300, max: 3000, step: 50 },
    fullAt: { feature: 'ft_1_61', note: 'A hold of this share of the dot\'s length counts as full (the bubble fills at it)', unit: 'share', min: 0.3, max: 1, step: 0.05 },
  }, { context: ['ROW_RULES', 'MIDI_LATENCY'] }),
  ...fieldsOf('young', 'ROW_RULES', 'row', ROW_RULES, {
    minNotes: { feature: 'ft_1_61', note: 'Fewest notes in a colour-row tune taken from a piece', unit: 'count', min: 2, max: 40, step: 1 },
    maxNotes: { feature: 'ft_1_61', note: 'Most notes in a colour-row tune', unit: 'count', min: 3, max: 60, step: 1 },
    shortestBeats: { feature: 'ft_1_61', note: 'A tune has no note shorter than this (a bubble that fills too fast to see)', unit: 'beats', min: 0.25, max: 2, step: 0.25 },
    widest: { feature: 'ft_1_61', note: 'The lowest and highest note of a colour-row tune are at most this far apart, in half steps', unit: 'count', min: 7, max: 24, step: 1 },
    goOnMs: { feature: 'ft_1_61', note: 'A colour-row tune over goes on by itself after this long (the next if clean, else the same again)', unit: 'ms', min: 1000, max: 30000, step: 500 },
  }, { context: ['HOLD_RULES', 'ROW_COLOURS', 'ROW_COLOURS_DEFAULT'] }),
  ...fieldsOf('young', 'PAIR_PRESS', 'pair', PAIR_PRESS, {
    keepMs: { feature: 'ft_1_61', note: 'Of two notes at once, the first key still counts this long after it is let go', unit: 'ms', min: 0, max: 3000, step: 100 },
    onScreenKeepMs: { feature: 'ft_1_61', note: 'The same on the on-screen keys, where a mouse presses one key after the other', unit: 'ms', min: 500, max: 30000, step: 500 },
  }, { context: ['ROW_RULES', 'PRESS_RULES'] }),
  ...fieldsOf('young', 'SONG_RULES', 'song', SONG_RULES, {
    tries: { feature: 'ft_1_61', note: 'A phrase of a colour-row song is tried this often, then the song goes on all the same', unit: 'count', min: 1, max: 10, step: 1 },
    phraseOnMs: { feature: 'ft_1_61', note: 'From a phrase played to the next, or to the same again', unit: 'ms', min: 1000, max: 10000, step: 500 },
    listenHoldMs: { feature: 'ft_1_61', note: 'Keys do nothing this long after the game starts to play a phrase', unit: 'ms', min: 0, max: 5000, step: 250 },
    turnMs: { feature: 'ft_1_61', note: 'The quiet between the game\'s phrase and the student\'s turn', unit: 'ms', min: 0, max: 3000, step: 100 },
    againAfterMs: { feature: 'ft_1_61', note: 'The game plays the phrase again after this long with no key', unit: 'ms', min: 4000, max: 60000, step: 1000 },
    leaveAfterMs: { feature: 'ft_1_61', note: 'A song left alone this long goes back to the shelf', unit: 'ms', min: 15000, max: 300000, step: 5000 },
  }, { context: ['ROW_RULES', 'SHELF_RULES'] }),
  ...fieldsOf('young', 'SONG_TIME_RULES', 'songTime', SONG_TIME_RULES, {
    band: { feature: 'ft_1_61', note: 'A phrase is in time with every note within this share of a beat of the student\'s own pace', unit: 'beats', min: 0.1, max: 0.45, step: 0.05 },
  }, { context: ['PULSE_RULES', 'SONG_RULES'] }),
  ...fieldsOf('young', 'SHELF_RULES', 'shelf', SHELF_RULES, {
    againFromMs: { feature: 'ft_1_61', note: 'The same key again this soon after lifting a card is one double strike and does not open it', unit: 'ms', min: 0, max: 1500, step: 50 },
    againWithinMs: { feature: 'ft_1_61', note: 'A card lifted on the shelf of songs waits this long for the second press', unit: 'ms', min: 2000, max: 30000, step: 500 },
    palmMs: { feature: 'ft_1_61', note: 'Keys pressed closer together than this pick no card', unit: 'ms', min: 0, max: 500, step: 10 },
    settleMs: { feature: 'ft_1_61', note: 'Keys pick nothing this long after the shelf opens', unit: 'ms', min: 0, max: 5000, step: 250 },
  }, { context: ['SONG_RULES'] }),
  ...fieldsOf('book', 'TIDY_RULES', 'tidy', TIDY_RULES, {
    overPieces: { feature: 'ft_1_65', note: 'The tidy card is offered when the open workset holds more pieces than this', unit: 'count', min: 5, max: 100, step: 1 },
    masteredDays: { feature: 'ft_1_65', note: 'A piece with a gold clef is offered for taking out after this many days unplayed', unit: 'days', min: 1, max: 90, step: 1 },
    idleDays: { feature: 'ft_1_65', note: 'Any piece is offered for taking out after this many days unplayed', unit: 'days', min: 1, max: 180, step: 1 },
    unplayedDays: { feature: 'ft_1_65', note: 'A piece never played is offered after this many days in the workset', unit: 'days', min: 1, max: 180, step: 1 },
    rows: { feature: 'ft_1_65', note: 'Most pieces one tidy card offers', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['WORKSET_RULES'] }),
  ...fieldsOf('book', 'WORKSET_RULES', 'workset', WORKSET_RULES, {
    firstFillDays: { feature: 'ft_1_65', note: 'The first fill of workset 1 takes the pieces played within this many days', unit: 'days', min: 1, max: 90, step: 1 },
  }, { context: ['TIDY_RULES'] }),
  ...fieldsOf('exchange', 'EXCHANGE_RULES', 'rules', EXCHANGE_RULES, {
    tokensToWin: { feature: 'ft_1_21', note: 'First to this many tokens wins the exchange (it lasts at most twice this less one turns)', unit: 'count', min: 1, max: 5, step: 1 },
    wrongToLose: { feature: 'ft_1_21', note: 'The answer\'s wrong key that sends the token to the visitor (one fewer cracks it)', unit: 'count', min: 1, max: 5, step: 1 },
    weekShare: { feature: 'ft_1_21', note: 'At least this share of the questions come from the piece in hand', unit: 'share', min: 0, max: 1, step: 0.1 },
    minPairs: { feature: 'ft_1_21', note: 'A visitor offers the exchange from this many askable pairs; fewer, it offers teaching', unit: 'count', min: 1, max: 9, step: 1 },
    moves: { feature: 'ft_1_21', note: 'After an answer with no wrong key a character asks the next question in its own way (1), or always plainly (0)', unit: 'count', min: 0, max: 1, step: 1 },
  }, { context: ['TEACH_RULES', 'TRIAL_LAST', 'TRIAL_DAYS'] }),
  ...fieldsOf('exchange', 'CONCEPT_RULES', 'concept', CONCEPT_RULES, {
    on: { feature: 'ft_1_52', note: 'The oak spirit, the fisherman and the student from Tartu ask new music at the player\'s level beside the book\'s (1), or the book\'s pairs only (0); the teacher\'s Learn help page sets it per player', unit: 'count', min: 0, max: 1, step: 1 },
    levelsPerRung: { feature: 'ft_1_52', note: 'Levels of the character\'s ladder to a rung of its prizes', unit: 'count', min: 1, max: 5, step: 1 },
    warmUp: { feature: 'ft_1_52', note: 'The first exchange of the day with a concept character starts with a warm-up (1) or at its first question (0)', unit: 'count', min: 0, max: 1, step: 1 },
  }, { context: ['EXCHANGE_RULES'] }),
  ...fieldsOf('exchange', 'TUNE_ASK_RULES', 'tuneAsk', TUNE_ASK_RULES, {
    asks: { feature: 'ft_1_22', note: 'A character asks for a tune it taught once it has not been played for some days (1) or never (0)', unit: 'count', min: 0, max: 1, step: 1 },
    days: { feature: 'ft_1_22', note: 'The days without the tune, from when it was taught or last played whole, before the character asks', unit: 'days', min: 1, max: 60, step: 1 },
  }, { context: ['EXCHANGE_RULES'] }),
  ...fieldsOf('exchange', 'CARRY_RULES', 'carry', CARRY_RULES, {
    asks: { feature: 'ft_1_95', note: 'A character sends its tune to another one by the student (1) or never (0)', unit: 'count', min: 0, max: 1, step: 1 },
    rest: { feature: 'ft_1_95', note: 'The days from one tune heard by a friend until the next is sent', unit: 'days', min: 0, max: 60, step: 1 },
  }, { context: ['EXCHANGE_RULES'] }),
  ...fieldsOf('exchange', 'VOICE_RULES', 'voice', VOICE_RULES, {
    share: { feature: 'ft_1_70', note: 'How strongly a character\'s own music colours the new music it asks: 0 not at all, 0.95 nearly only its own', unit: 'share', min: 0, max: 0.95, step: 0.05 },
  }, { context: ['CONCEPT_RULES'] }),
  ...fieldsOf('exchange', 'AILMENT_RULES', 'ailment', AILMENT_RULES, {
    rounds: { feature: 'ft_1_73', note: 'A character who is unwell is well after this many counted rounds', unit: 'count', min: 1, max: 9, step: 1 },
    wellDays: { feature: 'ft_1_73', note: 'A character made well asks again this many days later at the earliest', unit: 'days', min: 1, max: 30, step: 1 },
    waitDays: { feature: 'ft_1_73', note: 'A character helped in part is the only one who asks for this many days; then others have their turn too, and the count is kept', unit: 'days', min: 1, max: 30, step: 1 },
  }, { context: ['TRANSPOSE_RULES'] }),
  ...PRESS_TUNABLES,
  ...PLAY_TUNABLES,
];

/**
 * Tunables whose values must rise strictly in this order (the touch bands): a set of values that breaks an order is refused as
 * a whole, so the rule never sees bands that overlap.
 */
export const TUNABLE_ORDERS: readonly (readonly string[])[] = [
  ['touch.bands.staccatoFrom', 'touch.bands.portatoFrom', 'touch.bands.tenutoFrom', 'touch.bands.legatoFrom'],
  ['playback.marks.staccatissimoShare', 'playback.marks.staccatoShare', 'playback.marks.portatoShare'],
  // the Pulse bands widen from gold to bronze (ft_1_64)
  ['learn.pulse.bandGold', 'learn.pulse.bandSilver', 'learn.pulse.bandBronze'],
  // the Autotrainer's medals by share rise to gold at 1 (silverFrom's bound keeps it below), and slow lies below rush (ft_1_35)
  ['learn.autotrain.bronzeFrom', 'learn.autotrain.silverFrom'],
  ['learn.autotrain.slowBy', 'learn.autotrain.rushBy'],
  // the accuracy lines rise from bronze to gold, and their floors from gold to bronze (ft_1_67)
  ['learn.accuracy.bronze', 'learn.accuracy.silver', 'learn.accuracy.gold'],
  ['learn.accuracy.goldFloor', 'learn.accuracy.silverFloor', 'learn.accuracy.bronzeFloor'],
  // a fix's clean laps and its Wait lap come before the guard that ends it
  ['learn.autotrain.fixLaps', 'learn.autotrain.lapsMax'],
  ['learn.autotrain.fixWaitAfter', 'learn.autotrain.lapsMax'],
  // the light's wait shrinks below and grows at a count within the notes looked at
  ['young.lightWait.backBelow', 'young.lightWait.growAt'],
  ['young.fade.backBelow', 'young.fade.onAt', 'young.fade.window'],
  ['young.row.minNotes', 'young.row.maxNotes'],
  // a keyboard's softest press below its hardest, or every key would be silent or full
  ...KEYBOARD_MODELS.map((model) => ['soft', 'loud'].map((end) => ['input', 'velocity', model, end].join('.'))),
  ...PRESS_ORDERS,
  ...PLAY_ORDERS,
];

const BY_ID = new Map(TUNABLES.map((t) => [t.id, t]));

/** The orders that `values` (over the code's values) breaks, each as its ids. */
export function brokenOrders(values: Readonly<Record<string, number>>): (readonly string[])[] {
  return TUNABLE_ORDERS.filter((order) => {
    const seq = order.map((id) => values[id] ?? defaultValue(BY_ID.get(id)!));
    return seq.some((v, i) => i > 0 && !(v > seq[i - 1]!));
  });
}

/** The code's value of each tunable, taken before any override is written in. */
const DEFAULTS = new Map(TUNABLES.map((t) => [t.id, read(t)]));

function read(tunable: Tunable): number {
  return (tunable.holder as Record<string, number>)[tunable.key]!;
}

/** The tunable with this id, or undefined. */
export function tunableById(id: string): Tunable | undefined {
  return BY_ID.get(id);
}

/** The value in force now. */
export function currentValue(tunable: Tunable): number {
  return read(tunable);
}

/** The code's value. */
export function defaultValue(tunable: Tunable): number {
  return DEFAULTS.get(tunable.id)!;
}

/** Why a stored value was not taken. */
export type TunableRefusal = 'unknown' | 'not-a-number' | 'out-of-range' | 'out-of-order';

/** Whether `value` may be set on `tunable`: a finite number inside its bounds. */
export function checkValue(tunable: Tunable, value: number): TunableRefusal | null {
  if (!Number.isFinite(value)) return 'not-a-number';
  if (value < tunable.min || value > tunable.max) return 'out-of-range';
  return null;
}

/**
 * Writes the changed values in, every other tunable back to the code's value. A value with an unknown id, not a number or out
 * of bounds is left out and reported, never thrown: a stale record never stops the game.
 */
export function applyTunables(values: Readonly<Record<string, number>>): { applied: string[]; refused: { id: string; reason: TunableRefusal }[] } {
  for (const tunable of TUNABLES) (tunable.holder as Record<string, number>)[tunable.key] = defaultValue(tunable);
  const applied: string[] = [];
  const refused: { id: string; reason: TunableRefusal }[] = [];
  const outOfOrder = new Set(brokenOrders(values).flat());
  for (const [id, value] of Object.entries(values)) {
    const tunable = BY_ID.get(id);
    const reason = !tunable ? 'unknown' : outOfOrder.has(id) ? 'out-of-order' : checkValue(tunable, value);
    if (reason || !tunable) {
      refused.push({ id, reason: reason ?? 'unknown' });
      continue;
    }
    (tunable.holder as Record<string, number>)[tunable.key] = value;
    applied.push(id);
  }
  return { applied, refused };
}
