// Covers ft_Y_06.AC10 (no device, no lighting: the one question every screen asks).
import { describe, expect, it } from 'vitest';
import { DEFAULT_ADMIN_SETTINGS } from '../core/admin/adminSettings';
import { keyLightsOnDevice } from './keyLightsOnDevice';

const device = (keyboard: 'ez-220' | 'acoustic', connectedLights?: boolean) => ({
  adminSettings: { ...DEFAULT_ADMIN_SETTINGS, keyboard }, connectedLights: () => connectedLights,
});

describe('keyLightsOnDevice', () => {
  it('ft_Y_06.AC10 lights exist with the EZ-220 chosen, connected or not, and with an unknown keyboard connected', () => {
    expect(keyLightsOnDevice({ adminSettings: DEFAULT_ADMIN_SETTINGS })).toBe(true);
    expect(keyLightsOnDevice(device('ez-220'))).toBe(true);
    expect(keyLightsOnDevice(device('ez-220', true))).toBe(true);
  });

  it('ft_Y_06.AC10 no lights with an acoustic piano chosen or with a connected keyboard known not to light keys', () => {
    expect(keyLightsOnDevice(device('acoustic'))).toBe(false);
    expect(keyLightsOnDevice(device('acoustic', true))).toBe(false);
    expect(keyLightsOnDevice(device('ez-220', false))).toBe(false);
  });
});
