import { skyPhaseAt, KERI, type SkyOptions, type SkyPhase } from './skyPhase.ts';
import { weatherOfDay, type Weather } from './weather.ts';
import { windOfDay, type Wind } from './wind.ts';

/**
 * Everything that changes how a scene and the room's window look, resolved in one place (d097). The scene reads
 * only this object: the seasons and holidays of ft_Y_14 fill the null and empty slots later without rewiring.
 */
export interface SceneLook {
  readonly phase: SkyPhase;
  readonly season: null;
  /** What falls from the sky. */
  readonly weather: Weather;
  /** How hard the wind blows: the sea, clouds, trees, grass and scarf all read this one number. */
  readonly wind: Wind;
  readonly holidays: readonly string[];
}

/** The most it blows on a day with an event: a breeze, and it is dry (ft_1_14.AC13). */
const FINE_WIND: Wind = 1;

/**
 * The look at `instant`; `forcedPhase` (the dev switch `?sky=`) replaces the computed phase when given, `forcedWind`
 * (`?wind=`) the day's wind, `forcedWeather` (`?weather=`) its weather. On a `fine` day it is dry and never blows more than a breeze, wherever the day's weather comes from.
 */
export function sceneLook(instant: number, options: SkyOptions = KERI, forcedPhase: SkyPhase | null = null, forcedWind: Wind | null = null, forcedWeather: Weather | null = null, fine = false): SceneLook {
  const own = windOfDay(instant), wind = forcedWind ?? (fine && own > FINE_WIND ? FINE_WIND : own);
  return { phase: forcedPhase ?? skyPhaseAt(instant, options), season: null, weather: forcedWeather ?? (fine ? 'clear' : weatherOfDay(instant, wind)), wind, holidays: [] };
}
