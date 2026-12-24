import type Phaser from 'phaser';
import { contextOf } from '../context';

/** What is played over a scene (a tug, a teaching, an exchange) at its end. */
export interface PlayedOver {
  /** Its last line or its count stands and waits for a press. */
  readonly atEnd: boolean;
  /** What a press on the screen does. */
  press(): void;
}

/** A line stands at least this long before a key of the piano goes on, so the last note of the play skips nothing (ms). `AX-3 provisional:` */
export const KEY_GOES_ON_MS = 1200;

/** At the end of what is played over a scene any key of the piano goes on, as a press on the screen does (ft_1_90 rule 12); each page of a long line stands its while. */
export function goOnByKey(scene: Phaser.Scene, view: () => PlayedOver | null): void {
  let since: number | null = null;
  const watch = () => {
    if (!view()?.atEnd) since = null;
    else since ??= scene.time.now;
  };
  scene.events.on('update', watch);
  const unhear = contextOf(scene).keyboard.onNote((event) => {
    if (event.kind !== 'on' || event.velocity === 0 || since === null || !scene.scene.isActive() || scene.time.now - since < KEY_GOES_ON_MS) return;
    since = null;
    view()?.press();
  });
  scene.events.once('shutdown', () => {
    scene.events.off('update', watch);
    unhear();
  });
}
