/** The concept ladders as the game ships them (core_22), read once for every screen. */
import earJson from '../../../content/ladders/ear.json';
import handsJson from '../../../content/ladders/hands.json';
import intervalsJson from '../../../content/ladders/intervals.json';
import acrossJson from '../../../content/ladders/reading-across.json';
import c2Json from '../../../content/ladders/reading-c2.json';
import c3Json from '../../../content/ladders/reading-c3.json';
import c4Json from '../../../content/ladders/reading-c4.json';
import c5Json from '../../../content/ladders/reading-c5.json';
import c6Json from '../../../content/ladders/reading-c6.json';
import g2Json from '../../../content/ladders/reading-g2.json';
import g4Json from '../../../content/ladders/reading-g4.json';
import valuesJson from '../../../content/ladders/values.json';
import { parseLadder, readingBranches, type Ladder } from '../../core/concepts';

/** The reading ladder's branches, a hand position each, in teaching order (core_22 rule 19). */
export const READING_LADDERS: readonly Ladder[] = readingBranches([c4Json, c3Json, g4Json, c5Json, g2Json, c2Json, c6Json, acrossJson].map(parseLadder));
/** The ear ladder (core_22 rule 15): the ear trainer's notes and intervals raise it and its gap rule reads it. */
export const EAR_LADDER = parseLadder(earJson);
/** The note values and the steps and leaps ladders (core_22 rule 16): played pieces raise them. */
export const VALUES_LADDER = parseLadder(valuesJson);
export const INTERVALS_LADDER = parseLadder(intervalsJson);
/** The hands ladder (core_22 rule 18): the workbench asks it; a player has no level on it yet. */
export const HANDS_LADDER = parseLadder(handsJson);
/** The ladders a student level is kept on, raised by the practice record (core_22.AC14). */
export const LEVEL_LADDERS: readonly Ladder[] = [...READING_LADDERS, VALUES_LADDER, INTERVALS_LADDER, EAR_LADDER, HANDS_LADDER];
