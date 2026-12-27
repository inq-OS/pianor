import { SentTwice } from '../../core/judge';
import type { KeyboardInput } from '../../io/keyboard';

/** The keyboard without the presses it sent twice (`SentTwice`), for a game whose parts listen in turn. */
export function onceSent(keyboard: KeyboardInput): KeyboardInput {
  const twice = new SentTwice();
  // the scene's keyboard outlives the game: nothing to dispose of here
  return { id: keyboard.id, dispose: () => undefined, getStatus: () => keyboard.getStatus(), onStatus: (listener) => keyboard.onStatus(listener), onNote: (listener) => keyboard.onNote((event) => { if (!twice.again(event)) listener(event); }) };
}
