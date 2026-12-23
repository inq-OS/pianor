import type Phaser from 'phaser';
import { contextOf } from './context';

/**
 * Whether the active player is a power user now (ft_Y_20, d317): marked by the admin and protected by their own password.
 * A power user has every scene, character and draft there is (on Keri while `seesAllOfKeri`); the rule is worked out in `io/admin/powerUsers`.
 */
export function fullAccess(scene: Phaser.Scene): boolean {
  const { powerUsers, profiles } = contextOf(scene);
  return powerUsers.fullAccess(profiles.profile.id);
}

/** Whether the active player sees all of Keri: a power user, but while they look at it as a student (ft_Y_20.AC8). */
export function seesAllOfKeri(scene: Phaser.Scene): boolean {
  const { powerUsers, profiles } = contextOf(scene);
  return fullAccess(scene) && !powerUsers.asStudent(profiles.profile.id);
}
