/**
 * The one door of src/core/difficulty (program-difficulty section 4.9): the profile of a passage, its demand on the
 * concept ladders beside its load, and where it stretches a student. Imports run one way: concepts, then difficulty,
 * then templates. The estimator of core_08 is `estimator.ts`.
 */
export * from './estimator';
export { profileOf } from './profile';
export type { Profile } from './profile';
export { stretch } from './stretch';
