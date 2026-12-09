/**
 * The one door of src/core/difficulty (program-difficulty section 4.9): the profile of a passage, its demand on the
 * concept ladders beside its load, and where it stretches a student. Imports run one way: concepts, then difficulty,
 * then templates. The estimator of core_08 is `estimator.ts`.
 */
export * from './estimator.ts';
export { profileOf } from './profile.ts';
export type { Profile } from './profile.ts';
export { stretch } from './stretch.ts';
