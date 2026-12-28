import type Phaser from 'phaser';
import { contextOf } from '../context';

/** What is played over a scene (an exchange, a teaching) at its end. */
export interface PlayedOver {
  /** Its last line or its count stands and waits for a press. */
  readonly atEnd: boolean;
  /** Which of several pages shows: each stands its while, however the last one was turned. */
  readonly standing?: string;
  /** What a press on the screen does. */
  press(): void;
  /** What a key of the piano does there, when it is more than going on. */
  byKey?(): void;
}

/** A line stands at least this long before a key of the piano goes on, so the last note of the play skips nothing (ms). `AX-3 provisional:` */
export const KEY_GOES_ON_MS = 1200;
/** And only after this long with no key, so a child who plays on reads the line first (ms). `AX-3 provisional:` */
const QUIET_MS = 500;

/** Space and Enter go on there as a press on the screen does; whether the key was taken. */
export function goesOnBy(e: KeyboardEvent, over: PlayedOver | null): boolean {
  if ((e.key !== ' ' && e.key !== 'Enter') || !over?.atEnd) return false;
  if (!e.repeat) goOn(over);
  return true;
}

const goOn = (over: PlayedOver): void => { if (over.byKey) over.byKey(); else over.press(); };

/** At the end of what is played over a scene any key of the piano goes on, as a press on the screen does (ft_1_90 rule 12); each page of a long line stands its while. */
export function goOnByKey(scene: Phaser.Scene, view: () => PlayedOver | null): void {
  let since: number | null = null, keyAt = -Infinity, page: string | undefined;
  const watch = () => {
    const now = view();
    if (now?.standing !== page) since = null;
    page = now?.standing;
    if (!now?.atEnd) since = null;
    else since ??= scene.time.now;
  };
  scene.events.on('update', watch);
  const unhear = contextOf(scene).keyboard.onNote((event) => {
    if (event.kind !== 'on' || event.velocity === 0) return;
    // the quiet between keys by their own stamps: a slow frame must not make two quick keys look far apart
    const { now } = scene.time, quiet = event.timeMs - keyAt >= QUIET_MS;
    keyAt = event.timeMs;
    if (since === null || !quiet || !scene.scene.isActive() || now - since < KEY_GOES_ON_MS) return;
    since = null;
    const over = view();
    if (over) goOn(over);
  });
  scene.events.once('shutdown', () => {
    scene.events.off('update', watch);
    unhear();
  });
}
