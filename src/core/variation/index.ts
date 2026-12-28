/**
 * The one door of src/core/variation (core_19): a known phrase changed by one rule, or refused with its reason.
 * Builds on concepts, difficulty and templates through their doors; none of them imports it.
 */
export * from './contract.ts';
export { moved, variation } from './variation.ts';
export { KEYBOARD, MAX_LEAP, MAX_LEDGER, SMALL_HAND, playable } from './gate.ts';
export { WIDEN_MAX } from './changes.ts';
export { atHome, SLIP_SHORTEST, slipChoices, slipped, tooShort, type SlipChoice } from './slip.ts';
export { timeSlipped, timeSlips, type TimeSlip, type TimeSlipBy } from './timeSlip.ts';
export { handFor, inKey, keyNote, lineOf, tracksOf } from './parts.ts';
export { DOTTED_ARGS } from './dotted.ts';
export { MODE_COLOURS } from '../chart/key.ts';
export { MODE_ARGS } from './mode.ts';
export { atHome as wholeAtHome, homesOf, KEY_MAX, SHIFT_MAX, type Home } from './move.ts';
export { parseRecipe, rebuild } from './recipe.ts';
export { WARM_UP_ARGS, warmUpFor, type WarmUp } from './warmUp.ts';
