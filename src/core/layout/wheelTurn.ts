/**
 * The mouse wheel or a touchpad swipe turning the staff's pages (ft_0_16 rule 9): one page per swipe. A touchpad sends
 * dozens of small deltas for one swipe and keeps sending while it coasts, and a fast spin of a wheel sends many notches
 * at once; each delta turning a page flew through the pages back and forth. A swipe turns one page once enough wheel has
 * gone by; it ends after a short quiet gap, or when it changes direction.
 */
export interface WheelGesture {
  /** Wheel gone by in this swipe (screen pixels, down positive). */
  sum: number;
  /** When the last delta came, in milliseconds. */
  lastAt: number;
  /** Whether this swipe already turned its page. */
  turned: boolean;
}

export const WHEEL_IDLE: WheelGesture = { sum: 0, lastAt: Number.NEGATIVE_INFINITY, turned: false };

/** Wheel needed before a swipe turns (a notch of a mouse wheel is about 100). */
export const WHEEL_STEP = 50;

/** A quiet gap this long ends a swipe, so the next notch turns again. */
export const WHEEL_QUIET_MS = 200;

/** One wheel delta: the swipe it belongs to, and the page turn it makes (1 the next page, -1 the one before, 0 none). */
export function wheelTurn(gesture: WheelGesture, dy: number, atMs: number): { gesture: WheelGesture; turn: -1 | 0 | 1 } {
  if (dy === 0) return { gesture, turn: 0 };
  const fresh = atMs - gesture.lastAt > WHEEL_QUIET_MS || Math.sign(dy) !== Math.sign(gesture.sum);
  const sum = (fresh ? 0 : gesture.sum) + dy;
  const turned = fresh ? false : gesture.turned;
  if (!turned && Math.abs(sum) >= WHEEL_STEP) return { gesture: { sum, lastAt: atMs, turned: true }, turn: sum > 0 ? 1 : -1 };
  return { gesture: { sum, lastAt: atMs, turned }, turn: 0 };
}
