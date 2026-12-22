/**
 * The one door of src/core/concepts (program-difficulty section 4.9): the concept ladders and their finding rules.
 * Imports run one way: concepts, then difficulty, then templates; concepts imports neither.
 */
export { demandOf, findThings, soundsOn, thingsByPlace } from './find.ts';
export { HANDS_THINGS, handMotion, handsThings } from './hands.ts';
export type { HandMotion, HandsFound, HandsThing } from './hands.ts';
export { itemOfThing, ladderProblems, levelsByThing, parseLadder, readingAllowed, recordItemsOf, spelledToMidi, thingsOf } from './ladder.ts';
export type { Ladder } from './ladder.ts';
export { bothStavesAt, branchItems, branchOpen, furthestReading, readingBranches, readingGap } from './branches.ts';
export { COLD_RULES, coldRows, coldVerdict, type ColdVerdict } from './coldCheck.ts';
export type { ColdRow } from './coldCheck.ts';
export { gapFactor, itemDemand, levelItems, riseLevel } from './studentLevel.ts';
export { ladderRows, playerLevel } from './playerLevel.ts';
export type { LadderRow } from './playerLevel.ts';
export { conceptProblems, conceptSchema, describeConcept, judgeConcept, NAMED_CONCEPTS, parseConcept } from './rule.ts';
export type { Concept, ConceptContext, ConceptVerdict, NoteSelector } from './rule.ts';
