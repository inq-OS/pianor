/**
 * An evening in a style from far away (ft_1_82 rule 24): on some calm, dry evenings the traveler plays a tune brought from the road,
 * alone in the docks' hut or with a partner on the plaza or by the fire. As on the other evenings the tune is drawn first, by the day, and it brings the people. Pure.
 */
import type { CharacterId, DayString, SceneId } from '../contracts';
import { dayNumber } from '../curriculum/evaluate';
import { Random } from '../random';
import { feltWeather } from '../sky/weather';
import type { SkyPhase } from '../sky/skyPhase';
import { FAIR_RULES } from './fairDay';
import { jollyDay } from './fireEvening';
import type { Moment } from './habits';
import { mayBeAlone, STORM_RULES, type LoneEvening, type Shelter } from './stormEvening';
import { weekdayOf } from './teacher';

/**
 * `AX-3 provisional:` the hours of the sky, the most wind it bears (and never rain), how many of the evenings left over by the fire are
 * such ones, the seconds after the tune, how many others come before it is played again, how loud beside a musician in the student's room, and the tune that opens some of the rainy evenings alone; and for each tune (`content/styles/tunes.json`)
 * where it is played, with whom, and what Kiur calls the evening.
 */
export const STYLE_RULES = { phases: ['dusk', 'night'] as readonly SkyPhase[], wind: 1, chance: 0.7, rest: 7, again: 5, level: 0.95, rainy: { tune: 'traveler-bossa', chance: 0.4 } } as const;
export const STYLE_EVENINGS: readonly { readonly tune: string; readonly scene: SceneId; readonly partner?: CharacterId; readonly told: CharacterId }[] = [
  { tune: 'traveler-rumba', scene: STORM_RULES.scene, told: 'rumba' },
  { tune: 'plaza-musette', scene: 'plaza', partner: 'accordionist', told: 'waltz' },
  { tune: 'knoll-labajalg', scene: 'knoll', partner: 'fisherman', told: 'labajalg' },
];

/**
 * The evening in a style on `day`, or null: none by day, in wind or rain, on a day drawn for the fire, or with the traveler kept away. The tune is
 * one of those that can be played today, so the traveler is alone where a partner cannot come; `mayJoin`, whether somebody could be met in a scene by now.
 */
export function styleEvening(day: DayString, { phase, wind, weather }: Pick<Moment, 'phase' | 'wind' | 'weather'>, tunes: readonly string[], island: Shelter & { readonly mayJoin: (id: CharacterId, scene: SceneId) => boolean }): Omit<LoneEvening, 'guest'> | null {
  const { phases, wind: most, chance } = STYLE_RULES, { who } = STORM_RULES, random = Random.derive('style-evening', dayNumber(day));
  if (!random.chance(chance) || jollyDay(day) || wind > most || weather === 'rain' || !phases.includes(phase)) return null;
  const can = STYLE_EVENINGS.filter(({ tune, scene, partner }) => tunes.includes(tune) && mayBeAlone(who, scene, island)
    // the plaza has its own music on the day of the fair
    && !(scene === FAIR_RULES.scene && weekdayOf(day) === FAIR_RULES.weekday) && (partner === undefined || island.mayJoin(partner, scene)));
  return can.length === 0 ? null : { who, ...random.pick(can) };
}

/** An `evening` alone in the shelter (`stormEvening`) as it begins on `day`: in rain, but not in a storm, some open with the soft tune for it in place of the ballad. */
export const rainyEvening = <T extends { readonly tune: string }>(day: DayString, evening: T, { wind, weather }: Pick<Moment, 'wind' | 'weather'>, tunes: readonly string[]): T => {
  const { tune, chance } = STYLE_RULES.rainy;
  return feltWeather({ wind, weather }) === 'rain' && tunes.includes(tune) && Random.derive('rainy-evening', dayNumber(day)).chance(chance) ? { ...evening, tune } : evening;
};
