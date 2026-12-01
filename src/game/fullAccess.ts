import type Phaser from 'phaser';
import { contextOf } from './context';

/**
 * Whether the active player is a power user now (ft_Y_18, d315): marked by the admin and protected by their own password.
 * A power user sees every scene, character and draft there is; the rule is worked out in `io/admin/powerUsers`.
 */
export function fullAccess(scene: Phaser.Scene): boolean {
  const { powerUsers, profiles } = contextOf(scene);
  return powerUsers.fullAccess(profiles.profile.id);
}
