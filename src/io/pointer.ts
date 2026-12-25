/**
 * Whether a mouse or a touch pad is there to point with: false on a tablet with only its screen, true where the browser
 * cannot say. Asked each time, as one may be plugged in while the game runs.
 */
export function hasMouse(): boolean {
  return typeof globalThis.matchMedia !== 'function' || globalThis.matchMedia('(any-pointer: fine)').matches;
}
