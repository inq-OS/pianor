/**
 * The one door of src/core/concepts (program-difficulty section 4.9): the concept ladders and their finding rules.
 * Imports run one way: concepts, then difficulty, then templates; concepts imports neither.
 */
export { demandOf, findThings, soundsOn, thingsByPlace } from './find.ts';
export { HANDS_THINGS, handMotion, oneToAKey, handsThings, playsTogether } from './hands.ts';
export type { HandMotion, HandsFound, HandsThing } from './hands.ts';
export { itemOfThing, ladderProblems, levelsByThing, parseLadder, readingAllowed, recordItemsOf, spelledToMidi, thingsOf } from './ladder.ts';
export type { Ladder } from './ladder.ts';
export { bothStavesAt, branchesToClimb, branchItems, branchOpen, furthestReading, readingBranches, readingPlace } from './branches.ts';
export { COLD_RULES, coldRows, coldVerdict, type ColdVerdict } from './coldCheck.ts';
export type { ColdRow } from './coldCheck.ts';
export { GAP_RULE, gapFactor, itemDemand, latestAnswers, LEVEL_RISE, levelItems, passesLevel, riseLevel, seldomAsked } from './studentLevel.ts';
export { levelWait, type LevelWait } from './levelWait.ts';
export { ladderRows } from './ladderRows.ts';
export type { LadderRow } from './ladderRows.ts';
export { ladderExample, quarterBars } from './ladderExample.ts';
export type { LadderExample } from './ladderExample.ts';
export { conceptProblems, conceptSchema, describeConcept, judgeConcept, NAMED_CONCEPTS, parseConcept } from './rule.ts';
export type { Concept, ConceptContext, ConceptVerdict, NoteSelector } from './rule.ts';
