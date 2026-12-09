/**
 * The one door of src/core/concepts (program-difficulty section 4.9): the concept ladders and their finding rules.
 * Imports run one way: concepts, then difficulty, then templates; concepts imports neither.
 */
export { demandOf, findThings } from './find.ts';
export { ladderProblems, parseLadder, readingAllowed, spelledToMidi, thingsOf } from './ladder.ts';
export type { Ladder } from './ladder.ts';
export { GAP_RULE, LEVEL_RISE, gapFactor, keyDemand, passesReading, readingKeys, riseReading } from './studentLevel.ts';
