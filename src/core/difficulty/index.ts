/**
 * The one door of src/core/difficulty (program-difficulty section 4.9): the profile of a passage, its demand on the
 * concept ladders beside its load, and where it stretches a student. Imports run one way: concepts, then difficulty,
 * then templates. The estimator itself moves here from src/core/piece/difficulty.ts in a pull request of its own.
 */
export { profileOf } from './profile';
export type { Profile } from './profile';
export { stretch } from './stretch';
