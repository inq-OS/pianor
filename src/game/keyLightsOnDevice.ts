import { deviceCanLight } from '../core/lighting/keyLightPolicy';
import type { GameContext } from './context';

/**
 * Whether key lighting exists on this device at all (ft_Y_06 rule 8): the keyboard chosen on the admin page lights keys, and
 * a connected keyboard known not to light them does not overrule it. Where it is false, no screen mentions lighting.
 */
export const keyLightsOnDevice = (context: Pick<GameContext, 'adminSettings' | 'connectedLights'>): boolean =>
  deviceCanLight(context.adminSettings.keyboard, context.connectedLights?.());
