/** What the turns to another mode read of a phrase (core_19 rules 3 and 6): its lines, its signs and whether it has a home. Pure. */
import type { Chart, ChartNote } from '../chart';
import type { Spelling } from '../chart/pitch.ts';

/** A pitch of a grace note or an ornament. */
export interface PitchOf { spelling: Spelling; midi: number }

/** The pitches of the phrase's graces and ornaments, each with the notes it stands on. */
export function signsIn(chart: Chart, notes: readonly ChartNote[]): { readonly spelling: Spelling; readonly on: readonly ChartNote[] }[] {
  const on = (at: { readonly track: string; readonly tick: number }) => notes.filter((n) => n.track === at.track && n.tick === at.tick);
  return [
    ...(chart.graces ?? []).map((g) => ({ spelling: g.pitch.spelling, on: on(g) })),
    ...(chart.ornaments ?? []).flatMap((o) => [o.upper, o.lower].flatMap((p) => (p ? [{ spelling: p.spelling, on: on(o) }] : []))),
  ].filter((p) => p.on.length > 0);
}

/** The phrase's voices, each in time order and with the bar after it, for its last note is read by what follows; a voice in chords is as many lines as its widest chord has notes, counted from the top. */
export function linesOf(chart: Chart, notes: readonly ChartNote[]): Map<string, ChartNote[]> {
  const first = Math.min(...notes.map((n) => n.bar)), last = Math.max(...notes.map((n) => n.bar));
  const voices = new Map<string, Map<number, ChartNote[]>>();
  for (const n of chart.notes) {
    if (n.bar < first || n.bar > last + 1) continue;
    const id = `${n.track}#${n.voice}`, voice = voices.get(id) ?? new Map<number, ChartNote[]>();
    voices.set(id, voice.set(n.tick, [...(voice.get(n.tick) ?? []), n]));
  }
  return new Map([...voices].flatMap(([id, voice]) => {
    const chords = [...voice].sort(([a], [b]) => a - b).map(([, chord]) => chord.sort((a, b) => b.midi - a.midi));
    return Array.from({ length: Math.max(...chords.map((c) => c.length)) }, (_, k) => [`${id}#${k}`, chords.map((c) => c[Math.min(k, c.length - 1)]!)] as const);
  }));
}

/** The home note never sounds, or once in passing: a quarter or shorter, neither the first note nor among the last. */
export function homeless(chart: Chart, notes: readonly ChartNote[], degree: (s: Spelling) => number): boolean {
  const homes = notes.filter((n) => degree(n.spelling) === 0);
  if (homes.length !== 1) return homes.length === 0;
  const ticks = notes.map((n) => n.tick), home = homes[0]!;
  return home.dur <= chart.ppq && home.tick !== Math.min(...ticks) && home.tick !== Math.max(...ticks);
}
