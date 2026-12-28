import balladsJson from '../../../content/voices/traveller/ballads.json';
import { parseBallads } from '../../core/band/ballad';

/** The ballads the traveler plays alone (ft_1_82 rule 23), validated once. */
export const BALLADS = parseBallads(balladsJson).ballads;
