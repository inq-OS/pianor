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

/**
 * The look at `instant`; `forcedPhase` (the dev switch `?sky=`) replaces the computed phase when given, `forcedWind`
 * (`?wind=`) the day's wind, `forcedWeather` (`?weather=`) its weather.
 */
export function sceneLook(instant: number, options: SkyOptions = KERI, forcedPhase: SkyPhase | null = null, forcedWind: Wind | null = null, forcedWeather: Weather | null = null): SceneLook {
  const wind = forcedWind ?? windOfDay(instant);
  return { phase: forcedPhase ?? skyPhaseAt(instant, options), season: null, weather: forcedWeather ?? weatherOfDay(instant, wind), wind, holidays: [] };
}
