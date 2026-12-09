/**
 * The one door of src/core/concepts (program-difficulty section 4.9): the concept ladders and their finding rules. Imports run one way: concepts, then difficulty, then templates; concepts imports neither.
 * Types are exported here as their first user outside needs them.
 */
export { demandOf, findThings } from './find';
export { ladderProblems, parseLadder, readingAllowed, spelledToMidi, thingsOf } from './ladder';
