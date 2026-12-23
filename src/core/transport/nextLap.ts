/** A section whose end is told later than this (the page was stopped, not slow) starts its next lap anew instead of on the beat. AX-3 provisional. */
export const WRAP_LATE_MS = 1000;

/**
 * Where a looped section's next lap starts (core_03.AC4): on the beat where this one ends (`endMs`), also when a slow picture
 * tells of the end a moment after it, since the lap's first keys carry their own time. Only after a long stop, or with no
 * clock running (`endMs` null, Wait mode), it starts now.
 */
export function nextLapStartMs(nowMs: number, endMs: number | null): number {
  return endMs === null || nowMs - endMs > WRAP_LATE_MS ? nowMs : endMs;
}

/**
 * From where the next lap clicks, on its own grid: its start, or later when the lap before has handed clicks past it to the
 * sound already (`nextClickMs`, its first click not placed yet; null when it had none running). Half a click of slack, since
 * a tempo ramp may have moved the beats between.
 */
export function lapClicksFromMs(startMs: number, nextClickMs: number | null, clickMs: number): number {
  return nextClickMs === null ? startMs : Math.max(startMs, nextClickMs - clickMs / 2);
}
