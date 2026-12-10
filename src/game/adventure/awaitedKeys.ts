import type Phaser from 'phaser';
import type { AwaitedStep } from '../../core/autoplay';
import { contextOf } from '../context';

/** Phrases listened to on the overlays (tug, exchange, teaching): each one's steps are new to the auto-player (ft_1_57). */
let phrasesHeard = 0;

/** A new mark for the phrase listened to now, so its steps never share an id with an earlier phrase's. */
export function phraseMark(kind: string): string {
  phrasesHeard += 1;
  return `${kind}${phrasesHeard}`;
}

/** The overlay's awaited keys to the power user's auto-player (ft_1_57.AC5), or null when it waits for none. */
export function tellAwaited(scene: Phaser.Scene, step: AwaitedStep | null): void {
  // the scene may be shutting down (its registry gone) when an overlay halts
  if (scene.registry as Phaser.Data.DataManager | undefined) contextOf(scene)?.awaited?.(step);
}
