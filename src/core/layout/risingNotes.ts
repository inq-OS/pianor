/**
 * The notes that rise from a player while they play (the character while its phrase sounds): `count` notes, each rising
 * `rise` cells over `periodMs`, swaying a little and drifting `drift` cells sideways (toward the open middle of the
 * screen: plus to the right), one after another, so one is always on its way up. Offsets from the place they rise from,
 * at `ms`; `shown` is false for a note between two rises. Pure, so motion can be held still (the view gives a fixed `ms`
 * when motion is off).
 */
export function risingNotes(ms: number, drift = 0, count = 3, periodMs = 1500, rise = 18): { dx: number; dy: number; shown: boolean }[] {
  return Array.from({ length: count }, (_, i) => {
    const t = (((ms / periodMs + i / count) % 1) + 1) % 1;
    return { dx: Math.round(Math.sin(t * Math.PI * 2 + i * 2) * 2 + drift * t), dy: -Math.round(t * rise), shown: t < 0.85 };
  });
}
