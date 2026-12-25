/** The tunables of what counts as a press, a chord or a note heard (ft_1_63): the keyboard, the piano's set-up, the microphone and writing by playing. */
import { ENTRY_CONFIG } from '../editor/playEntry';
import { RESET_RULES } from '../judge/missedBars';
import { PRESS_RULES } from '../judge/pressRules';
import { PRESS_SETTLE } from '../learn/pressSettle';
import { STRIKE_RULES } from '../listen/listener';
import { ECHO_RULES } from '../piano/setupWalk';
import { SHIFT_RULES } from '../piano/shiftWatch';
import { TAP_TEST_RULES } from '../piano/tapTest';
import { fieldsOf, type Tunable } from './tunable';

export const PRESS_TUNABLES: readonly Tunable[] = [
  ...fieldsOf('input', 'PRESS_RULES', 'press', PRESS_RULES, {
    doubleMs: { feature: 'ft_0_08', note: 'The same key again sooner than this is one press sent twice', unit: 'ms', min: 20, max: 300, step: 5 },
    bounceMs: { feature: 'ft_0_08', note: 'A contact\'s bounce: the same key this soon is never a note, however fast the music repeats it', unit: 'ms', min: 0, max: 80, step: 1 },
    repeatShare: { feature: 'ft_0_08', note: 'A fast written repeat counts from this share of its written gap, where doubleMs would swallow it', unit: 'share', min: 0.1, max: 0.9, step: 0.05 },
    togetherMs: { feature: 'ft_0_08', note: 'Keys of the two hands this close count as played together', unit: 'ms', min: 50, max: 1000, step: 10 },
    ornamentPauseMs: { feature: 'core_09', note: 'The keys of a trill or a turn belong to it while they follow each other within this', unit: 'ms', min: 100, max: 1500, step: 50 },
    graceEarlyMs: { feature: 'core_09', note: 'Tempo mode: a grace note\'s key may come this long before its main note and is not judged', unit: 'ms', min: 50, max: 600, step: 10 },
    bashSettleMs: { feature: 'ft_1_15', note: 'A key is held back this long when more keys are down than the step can need, to see if it is a bash', unit: 'ms', min: 0, max: 300, step: 10 },
  }, { context: ['DEFAULT_TEMPO_WINDOWS', 'KEY_BASH_LIMIT', 'MIDI_LATENCY'] }),
  ...fieldsOf('input', 'TAP_TEST_RULES', 'tapTest', TAP_TEST_RULES, {
    leastTaps: { feature: 'ft_1_89', note: 'Tap test: fewest taps on the click that give a delay', unit: 'count', min: 3, max: 12, step: 1 },
    maxSpreadMs: { feature: 'ft_1_89', note: 'Tap test: taps further apart than this (median from their middle) are not taken', unit: 'ms', min: 5, max: 100, step: 1 },
  }, { context: ['MIDI_LATENCY', 'OUTLIER_MS'], measured: 'delay' }),
  ...fieldsOf('input', 'SHIFT_RULES', 'shift', SHIFT_RULES, {
    inARow: { feature: 'ft_1_89', note: 'Transposed piano: notes in a row off by the same step before it is noticed', unit: 'count', min: 3, max: 20, step: 1 },
    differentNotes: { feature: 'ft_1_89', note: 'Transposed piano: over at least this many different written notes', unit: 'count', min: 1, max: 10, step: 1 },
    againstInARow: { feature: 'ft_1_89', note: 'Transposed piano: first keys in a row it does not explain before it is dropped', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['PIANO_SETUP_RULES'] }),
  ...fieldsOf('input', 'ECHO_RULES', 'echo', ECHO_RULES, {
    withinMs: { feature: 'ft_1_89', note: 'A note that comes back this soon after it was sent is the piano\'s echo', unit: 'ms', min: 10, max: 500, step: 10 },
    proof: { feature: 'ft_1_89', note: 'Echoes that prove the piano sends back what it is sent', unit: 'count', min: 1, max: 10, step: 1 },
  }, { context: ['PIANO_SETUP_RULES'] }),
  ...fieldsOf('input', 'STRIKE_RULES', 'microphone', STRIKE_RULES, {
    opens: { feature: 'ft_Y_25', note: 'Piano by microphone: a key\'s chance that starts a look at a possible strike', unit: 'share', min: 0.1, max: 0.95, step: 0.05 },
    sure: { feature: 'ft_Y_25', note: 'Piano by microphone: the chance that counts as a strike (higher: fewer false notes, more missed)', unit: 'share', min: 0.1, max: 0.99, step: 0.05 },
    awaited: { feature: 'ft_Y_25', note: 'Piano by microphone: both of these for a key the music awaits', unit: 'share', min: 0.05, max: 0.95, step: 0.05 },
    quiet: { feature: 'ft_Y_25', note: 'Piano by microphone: a key can be struck again once its chance fell below this', unit: 'share', min: 0.05, max: 0.9, step: 0.05 },
  }, { context: ['CLICK_DELAY_RULES'] }),
  ...fieldsOf('tempo', 'RESET_RULES', 'reset', RESET_RULES, {
    bars: { feature: 'core_01', note: 'Auto reset: bars in a row with nothing right that start the piece over', unit: 'bars', min: 1, max: 8, step: 1 },
  }, { context: ['DEFAULT_TEMPO_WINDOWS'] }),
  ...fieldsOf('learn', 'PRESS_SETTLE', 'settle', PRESS_SETTLE, {
    quietMs: { feature: 'ft_1_32', note: 'After a run the next one waits until all keys have been up this long', unit: 'ms', min: 0, max: 1000, step: 25 },
    mostMs: { feature: 'ft_1_32', note: 'The longest it waits for that', unit: 'ms', min: 200, max: 6000, step: 100 },
  }, { context: ['PLAYING_ON_MS'] }),
  ...fieldsOf('book', 'ENTRY_CONFIG', 'entry', ENTRY_CONFIG, {
    tapMs: { feature: 'ft_1_02', note: 'Writing by playing: shorter than this is a tap (an eighth where short taps are on)', unit: 'ms', min: 50, max: 500, step: 10 },
    chordMs: { feature: 'ft_1_02', note: 'Writing by playing: keys this close are one chord', unit: 'ms', min: 20, max: 300, step: 5 },
    halfMs: { feature: 'ft_1_02', note: 'Writing by playing: held from here a half note; shorter, a quarter', unit: 'ms', min: 300, max: 3000, step: 50 },
    dottedHalfMs: { feature: 'ft_1_02', note: 'Writing by playing: held from here a dotted half', unit: 'ms', min: 500, max: 5000, step: 50 },
    wholeMs: { feature: 'ft_1_02', note: 'Writing by playing: held from here a whole note', unit: 'ms', min: 800, max: 8000, step: 50 },
  }, { context: ['DEFAULT_ENTRY_PREFS'] }),
];

export const PRESS_ORDERS: readonly (readonly string[])[] = [
  ['input.press.bounceMs', 'input.press.doubleMs'],
  // a look must open before it can be sure
  ['input.microphone.opens', 'input.microphone.sure'],
  ['learn.settle.quietMs', 'learn.settle.mostMs'],
  ['book.entry.tapMs', 'book.entry.halfMs', 'book.entry.dottedHalfMs', 'book.entry.wholeMs'],
];
