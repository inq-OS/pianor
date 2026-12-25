/**
 * The days on which something is planned on the island (ft_1_14.AC13): the weather is fine on them, wherever it comes from. Weather that
 * brings music itself (the ballads of a stormy evening) is no event. A new kind of event is one more line in `eventOn`. Pure.
 */
import type { WorldState } from './worldState';
import type { CastDefaults } from './cast';
import { fairGoers } from './fairDay';

type FairInput = Parameters<typeof fairGoers>[0];

/** Whether an evening the student agreed to with one of the band is on `day`, still to come or played (ft_1_83, "Events"). */
const agreedOn = ({ band }: Pick<WorldState, 'band'>, day: string): boolean => Object.values(band?.evenings ?? {}).some(({ on, playedOn }) => on === day || playedOn === day);

/** Whether an event is planned for `input.day`: the whole band on the plaza (`fairGoers`), or an evening with the band. */
export const eventOn = (input: FairInput, rules: CastDefaults): boolean => agreedOn(input.world, input.day) || fairGoers(input, rules).length > 0;
