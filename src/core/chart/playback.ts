import type { Chart, ChartNote } from './schema.ts';
import { tieChain, tieLinks } from './ties.ts';
import { tickToMs } from './time.ts';
import { writtenLoudness } from './loudness.ts';
import { ornamentNotes } from './ornaments.ts';
import { ARTICULATION_PLAYBACK, isShortened, markedVelocity, portatoNotes, soundingTicks } from './articulations.ts';
import { rollPlaces, ROLL_SHARE, ROLL_STEP_MS } from './rolled.ts';
import { GLISS_KEY_MS, glissandosOf } from './glissando.ts';
import { swingOf } from './swing.ts';
import { fermataHolds, heldBefore, playedMs } from './fermata.ts';
import { pedalSpans, ringsTo } from './pedal.ts';

/** One sounding note of a chart, with tied notes joined into one. Times are song time from the first tick, in ms. */
export interface PlaybackNote {
  midi: number;
  startMs: number;
  endMs: number;
  velocity: number;
  /** Chart notes this sound is made of (the first, then the notes tied into it), so a view can light them all. A grace note has none. */
  noteIndexes: number[];
  /** When it falls silent, later than `endMs`, where the pedal holds it on after the key is up (core_09.AC100). */
  ringMs?: number;
  /** A grace note (d121): it is no chart note, so nothing on the staff lights for it. */
  grace?: true;
  /** A note of an ornament after its first (core_09.AC61), or a key a glissando runs over (core_09.AC98): the staff already lit its note at the first. */
  ornament?: true;
}

/** Computer playback sounds a grace note this long (ms, whatever the tempo) before its main note, up to that note's onset (d121). */
export const GRACE_LEAD_MS = 60;

/** The loudness of computer playback when none is given (MIDI velocity). */
export const PLAYBACK_VELOCITY = 80;
const LOUDEST = 127;

export interface PlaybackOptions {
  /** MIDI velocity of a note at *mf* or in a piece with no marks (`writtenLoudness`), 1 to 127. Default 80. */
  velocity?: number;
  /** 1 is the chart tempo, 0.5 half speed. Default 1. */
  tempoScale?: number;
  /**
   * One touch asked of every note (ft_1_60.AC13, practice's Touch): each note sounds as if marked so, whatever its own marks
   * say: a staccato or portato share of its length, or all of it for tenuto and legato.
   */
  touch?: 'staccatissimo' | 'staccato' | 'portato' | 'tenuto' | 'legato';
}

/** The share of its length a note sounds under a touch asked of every note (also the touch trainer's target point, `touchTarget`). */
export function touchShare(touch: NonNullable<PlaybackOptions['touch']>): number {
  if (touch === 'staccatissimo') return ARTICULATION_PLAYBACK.staccatissimoShare;
  if (touch === 'staccato') return ARTICULATION_PLAYBACK.staccatoShare;
  if (touch === 'portato') return ARTICULATION_PLAYBACK.portatoShare;
  return 1;
}

/**
 * What a listener hears: every note of every track except click tracks, with ties joined, in time order.
 * Used to play a piece back (the preview tool now, accompaniment and demos later); it has no rules of its own.
 * Each grace note sounds `GRACE_LEAD_MS` before its main note and stops at that note's onset (a group of them one after
 * another); the main note's time is as written. A note with an ornament sign sounds the sign's notes (`ornamentNotes`).
 * A staccato note sounds `ARTICULATION_PLAYBACK.staccatoShare` of its written length, a portato one (a dot under a slur) `portatoShare` and an accented note
 * `ARTICULATION_PLAYBACK.accentVelocity` louder (core_09.AC79). Dynamics, hairpins and sudden accents are heard (core_09.AC87). A glissando runs over the white keys between its notes (core_09.AC98). A rolled chord sounds from its lowest note up (core_09.AC95). A note under a fermata is held longer and all after it comes that much later (core_09.AC110, `fermataHolds`).
 */
export function playbackNotes(chart: Chart, options: PlaybackOptions = {}): PlaybackNote[] {
  const { velocity = PLAYBACK_VELOCITY, tempoScale = 1 } = options;
  const heard = new Set(chart.tracks.filter((t) => t.role !== 'click').map((t) => t.id));
  const links = tieLinks(chart, heard);
  const candidates = chart.notes.flatMap((note, index) => (heard.has(note.track) ? [{ note, index }] : []));
  const holds = slurHolds(chart);
  const portato = portatoNotes(chart), share = writtenLoudness(chart);
  const loudAs = (note: ChartNote | undefined) => (note ? Math.max(1, Math.min(LOUDEST, Math.round(velocity * share(note)))) : velocity);
  const ornamentOf = new Map((chart.ornaments ?? []).map((o) => [`${o.track}/${o.voice}/${o.tick}`, o]));

  // a swing piece's second eighths sound late (core_09.AC80): every tick goes where it is heard
  const swung = swingOf(chart);
  const stops = fermataHolds(chart);
  const ms = (tick: number) => (tickToMs(chart.tempoMap, swung ? swung(tick) : tick, chart.ppq) + heldBefore(stops, tick)) / tempoScale;
  const rolls = rollPlaces(chart);
  const rollDelay = (index: number, tick: number) => {
    const roll = rolls.get(index);
    if (!roll) return 0;
    const lengthMs = (ms(tick + roll.ticks) - ms(tick)) * (options.touch ? touchShare(options.touch) : 1);
    return roll.place * Math.min(ROLL_STEP_MS, (lengthMs * ROLL_SHARE) / (roll.count - 1));
  };
  const pedals = options.touch ? [] : pedalSpans(chart);
  const slides = glissandosOf(chart).filter(({ from }) => heard.has(chart.notes[from]!.track)), slidFrom = new Set(slides.map((s) => s.from));
  const notes: PlaybackNote[] = candidates
    .filter(({ index }) => !links.continuations.has(index))
    .map(({ note, index }) => {
      const noteIndexes = [index, ...tieChain(links, index)];
      const last = chart.notes[noteIndexes.at(-1)!]!;
      // the marks are written on the first note of a tie
      const marks = note.articulations;
      const endTick = options.touch
        ? last.tick + Math.max(1, Math.round(last.dur * touchShare(options.touch)))
        : isShortened(marks)
        ? last.tick + soundingTicks(last.dur, marks, portato.has(index))
        : Math.max(last.tick + last.dur, ...noteIndexes.map((i) => holds.get(i) ?? 0));
      const loud = markedVelocity(loudAs(note), marks);
      const sound: PlaybackNote = { midi: note.midi, startMs: ms(note.tick) + rollDelay(index, note.tick), endMs: ms(endTick), velocity: loud, noteIndexes };
      const rings = ringsTo(pedals, endTick);
      if (rings !== undefined) sound.ringMs = ms(rings);
      const sign = ornamentOf.get(`${note.track}/${note.voice}/${note.tick}`);
      // a note the hand slides away from has no time for its sign
      if (!sign || slidFrom.has(noteIndexes.at(-1)!)) return [sound];
      // An ornament (core_09.AC61) sounds its notes through the written length, ties included; the last is held as the note
      // is. The first carries the chart notes, so the staff lights the note at its onset.
      const parts = ornamentNotes(sign.kind, note.midi, { ...(sign.upper ? { upper: sign.upper.midi } : {}), ...(sign.lower ? { lower: sign.lower.midi } : {}) }, last.tick + last.dur - note.tick);
      return parts.map((p, k): PlaybackNote => ({
        midi: p.midi,
        startMs: ms(note.tick + p.offset),
        endMs: k === parts.length - 1 ? ms(endTick) : ms(note.tick + p.offset + p.dur),
        velocity: loud,
        noteIndexes: k === 0 ? noteIndexes : [],
        ...(k === 0 ? {} : { ornament: true as const }),
      }));
    })
    .flat();
  // A grace group (core_09.AC61) plays one grace after another, each GRACE_LEAD_MS, the last ending at the main note.
  const graceList = (chart.graces ?? []).filter((g) => heard.has(g.track));
  const graces: PlaybackNote[] = graceList.map((g) => {
    const main = chart.notes.find((n) => n.track === g.track && n.voice === g.voice && n.tick === g.tick);
    const group = graceList.filter((o) => o.track === g.track && o.voice === g.voice && o.tick === g.tick);
    const before = group.length - group.indexOf(g);
    const startMs = ms(g.tick) - before * GRACE_LEAD_MS;
    return { midi: g.pitch.midi, startMs, endMs: startMs + GRACE_LEAD_MS, velocity: loudAs(main), noteIndexes: [], grace: true };
  });
  // A glissando (core_09.AC98) holds its first note until the run over the white keys has to start, the last key ending at its last note.
  const runs = slides.flatMap(({ from, to, keys }): PlaybackNote[] => {
    const start = notes.find((n) => n.noteIndexes.includes(from));
    if (!start) return [];
    const endMs = ms(chart.notes[to]!.tick), step = Math.min(GLISS_KEY_MS, (endMs - start.startMs) / (keys.length + 1));
    const runMs = endMs - keys.length * step;
    start.endMs = runMs;
    return keys.map((midi, k) => ({ midi, startMs: runMs + k * step, endMs: runMs + (k + 1) * step, velocity: loudAs(chart.notes[from]), noteIndexes: [], ornament: true }));
  });
  return stoppedByNext([...notes, ...graces, ...runs].sort((a, b) => a.startMs - b.startMs || a.midi - b.midi));
}

/** `notes` moved `ms` later, what the pedal holds of them too. */
export const playedLater = (notes: readonly PlaybackNote[], ms: number): PlaybackNote[] => retimed(notes, (at) => at + ms);

/** `notes` with each of their times put through `when`. */
export const retimed = (notes: readonly PlaybackNote[], when: (ms: number) => number): PlaybackNote[] =>
  notes.map((n) => ({ ...n, startMs: when(n.startMs), endMs: when(n.endMs), ...(n.ringMs === undefined ? {} : { ringMs: when(n.ringMs) }) }));

/** A key struck again stops the sound the pedal still held of it (core_09.AC100). */
function stoppedByNext(notes: PlaybackNote[]): PlaybackNote[] {
  const next = new Map<number, number>();
  for (const n of [...notes].reverse()) {
    const again = next.get(n.midi);
    if (n.ringMs !== undefined && again !== undefined && again < n.ringMs) n.ringMs = again;
    if (n.ringMs !== undefined && n.ringMs <= n.endMs) delete n.ringMs;
    next.set(n.midi, n.startMs);
  }
  return notes;
}

/**
 * Per slurred note (all but the last onset of its slur), the onset of the next note of that slur (core_09.AC26).
 * Legato holds the sound until then.
 */
function slurHolds(chart: Chart): Map<number, number> {
  const holds = new Map<number, number>();
  for (const slur of chart.slurs ?? []) {
    const inSlur = chart.notes.flatMap((n, i) => (n.track === slur.track && n.voice === slur.voice && n.tick >= slur.startTick && n.tick <= slur.endTick ? [{ n, i }] : []));
    const onsets = [...new Set(inSlur.map(({ n }) => n.tick))].sort((a, b) => a - b);
    for (const { n, i } of inSlur) {
      const next = onsets.find((t) => t > n.tick);
      // a written rest between the notes is heard: the legato hold stops where the rest starts
      const rest = chart.rests.filter((r) => r.track === n.track && r.voice === n.voice && r.tick >= n.tick + n.dur).map((r) => r.tick).sort((a, b) => a - b)[0];
      if (next !== undefined) holds.set(i, rest !== undefined && rest < next ? rest : next);
    }
  }
  return holds;
}

/** Time from the start to the end of the last bar, so a final rest is heard too, and a fermata on the last note. */
export function playbackLengthMs(chart: Chart, options: PlaybackOptions = {}): number {
  const { tempoScale = 1 } = options;
  return playedMs(chart, chart.bars.at(-1)!.endTick) / tempoScale;
}

/** When the last of `notes` stops sounding (ms), 0 for none: the piece maker's Listen ends there, not after its empty bars. */
export function lastSoundMs(notes: readonly PlaybackNote[]): number {
  return notes.reduce((end, n) => Math.max(end, n.ringMs ?? n.endMs), 0);
}

/** Chart notes sounding at `ms` (a note sounds from its start up to, not including, its end). */
export function soundingAt(notes: readonly PlaybackNote[], ms: number): number[] {
  return notes.filter((n) => n.startMs <= ms && ms < n.endMs).flatMap((n) => n.noteIndexes);
}
