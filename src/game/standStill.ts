import type Phaser from 'phaser';
import type { TimeStop } from '../io/TimeStop';
import { contextOf } from './context';
import { hasLeft } from './scenes';
import { PixelScene } from './ui/pixel/PixelScene';

/** Whether a layer stands over the game now, everything under it still: a second one on top only opens and closes. */
let still = false;

/**
 * Opens a layer over `from` (a bug report, ft_1_16; the help, ft_1_97) with everything under it standing still: no key of the
 * piano reaches the screen, all sound and song time stop mid-note, and they go on where they were once `open` is over.
 */
export async function standStill(from: Phaser.Scene, time: TimeStop, open: () => Promise<unknown>): Promise<void> {
  if (still) {
    await open();
    return;
  }
  still = true;
  try {
    const { keyboard, audio } = contextOf(from);
    const goOn = from instanceof PixelScene ? from.holdPlayHere() : () => undefined;
    // the keys are the layer's; a keyboard that sounds the game's notes itself is told to stop them
    keyboard.shut?.(true);
    audio.piano.allNotesOff();
    const band = audio.band.onKeyboard;
    for (const player of band ? [band.piano, band.bass, band.lead] : []) player.allNotesOff();
    void time.stop();
    const showFields = hideFields();
    // the screen waits for song time to run again: its clock would jump otherwise
    await open();
    showFields();
    from.scene.pause();
    await time.goOn();
    keyboard.shut?.(false);
    if (hasLeft(from)) return;
    from.scene.resume();
    goOn();
  } finally {
    still = false;
  }
}

/** The screen on top now; one that stands still under the piano's notes runs again first (ft_1_90 rule 11). `then` gets it. */
export function withTopScreen(game: Phaser.Game, then: (top: Phaser.Scene) => void): void {
  const top = game.scene.getScenes(true).at(-1);
  if (top) return then(top);
  const under = game.scene.scenes.find((s): s is PixelScene => s instanceof PixelScene && s.putPianoNotesAway());
  if (under) under.events.once('resume', () => then(under));
}

/**
 * Takes the page's own fields and tools out of the way of a layer: hidden, none can get the focus, so nothing typed or pressed in
 * the layer reaches them. What it returns puts them back, with the focus where it was.
 */
function hideFields(): () => void {
  const focused = document.activeElement;
  const hidden = [...document.querySelectorAll<HTMLElement>('body > input, body > textarea, #photo-tool, #book-tool')].filter((field) => !field.hidden);
  for (const field of hidden) field.hidden = true;
  return () => {
    for (const field of hidden) field.hidden = false;
    if (focused instanceof HTMLElement && focused.isConnected && hidden.some((field) => field.contains(focused))) focused.focus({ preventScroll: true });
  };
}
