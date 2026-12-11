/**
 * A beginner arrangement of a read score (ft_1_58 rule 8, slice 6): the tune of the right-hand part, one note a beat (or an
 * eighth with `grid`), and a left hand of the chords' bass notes, low and long. The guitarist's runs, triplets and
 * ornaments fold into the note on their beat, so a young beginner reads and plays the tune itself (AX-0).
 * AX-3 provisional: the grid, the bass range, the top note as the tune. TODO(R2) in ft_1_58.
 */
import { PPQ, type Chart, type ChartNote as Note } from '../chart';
import { tieChain, tieLinks } from '../chart/ties';

type Spelling = Note['spelling'];
type Step = Spelling['step'];
export type ChordBass = { step: Step; alter: number };

export interface BeginnerOptions {
  /** The grid of the tune in ticks: a quarter (480, the default) or an eighth (240). */
  grid?: number;
  /** Chord symbols bar by bar, `|` between bars and spaces between chords in a bar (`Am7b5 D7 | G6`); `%` repeats the chord before. */
  chords?: string;
  /** The track the tune is taken from; the first right-hand track with notes when absent. */
  lead?: string;
}

const STEP_PC: Record<Step, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** The lowest bass note: E2 (MIDI 40), so every bass note lies in E2 to D#3, under the hand without a leap past an octave. */
const BASS_LOW = 40;

/** The note under each chord of `symbols` (its root, or the bass after a slash), bar by bar; null for `%`, the chord before held on. */
export function chordRoots(symbols: string): (ChordBass | null)[][] {
  const read = (letter: string, accidental: string): ChordBass => ({ step: letter as Step, alter: accidental === '#' ? 1 : accidental === 'b' ? -1 : 0 });
  return symbols.split('|').map((bar) => bar.trim().split(/\s+/).filter(Boolean).map((symbol) => {
    if (symbol === '%') return null;
    const m = /^([A-G])([#b]?)[^/]*(?:\/([A-G])([#b]?))?$/.exec(symbol);
    if (!m) throw new Error(`cannot read the chord ${symbol}`);
    return m[3] ? read(m[3], m[4] ?? '') : read(m[1]!, m[2] ?? '');
  }));
}

/** A spelled pitch in the bass range from a chord's bass note. */
function bassPitch(bass: ChordBass): { midi: number; spelling: Spelling } {
  const pc = (STEP_PC[bass.step] + bass.alter + 12) % 12;
  const midi = BASS_LOW + ((pc - (BASS_LOW % 12) + 12) % 12);
  // the octave of the letter, not of the key: C flat sits in the octave above B
  const octave = Math.floor((midi - bass.alter) / 12) - 1;
  return { midi, spelling: { step: bass.step, alter: bass.alter, octave } };
}

/** The note of one hand, cut at the bar lines it crosses (tied on), each piece with its bar. */
function cutAtBars(chart: Chart, note: Omit<Note, 'bar'>): Note[] {
  const out: Note[] = [];
  let at = note.tick;
  const end = note.tick + note.dur;
  while (at < end) {
    const bar = chart.bars.findIndex((b) => at >= b.startTick && at < b.endTick);
    const barEnd = chart.bars[bar]?.endTick ?? end;
    const to = Math.min(end, barEnd);
    out.push({ ...note, tick: at, dur: to - at, bar: Math.max(0, bar), ...(to < end ? { tieNext: true } : {}) });
    at = to;
  }
  return out;
}

type Sounding = { tick: number; end: number; midi: number; spelling: Spelling };

/** The tune: the top note of each onset of the right hand's notes, a tie's notes joined, each sounding until the next onset at most. */
function tuneOf(chart: Chart, trackId: string): Sounding[] {
  const links = tieLinks(chart, new Set([trackId]));
  const byTick = new Map<number, Sounding>();
  chart.notes.forEach((n, i) => {
    if (n.track !== trackId || links.continuations.has(i)) return;
    const last = chart.notes[tieChain(links, i).at(-1) ?? i]!;
    const s = { tick: n.tick, end: last.tick + last.dur, midi: n.midi, spelling: n.spelling };
    const there = byTick.get(n.tick);
    if (!there || s.midi > there.midi) byTick.set(n.tick, s);
  });
  const notes = [...byTick.values()].sort((a, b) => a.tick - b.tick);
  return notes.map((s, i) => ({ ...s, end: Math.min(s.end, notes[i + 1]?.tick ?? Infinity) }));
}

/**
 * The tune on the grid: each slot takes the note struck on it; else the note held into it, struck again there when it was
 * not kept (an anticipation moves onto its beat); else the first note struck inside it; else it rests. A kept note held
 * on runs over the next slots.
 */
function gridTune(chart: Chart, tune: readonly Sounding[], grid: number): { tick: number; dur: number; midi: number; spelling: Spelling }[] {
  const first = chart.bars[0]!;
  const end = chart.bars.at(-1)!.endTick;
  // the slots count from the first full bar's start, so a pick-up's beats fall on the grid; a part slot at the piece's
  // start (an eighth pick-up on the quarter grid) starts with the piece
  const phase = (chart.bars[1]?.startTick ?? first.startTick) % grid;
  const out: { tick: number; dur: number; midi: number; spelling: Spelling; from: Sounding }[] = [];
  let kept: Sounding | null = null;
  for (let slot = first.startTick - ((first.startTick - phase) % grid + grid) % grid; slot < end; slot += grid) {
    const at = Math.max(slot, first.startTick);
    const onBeat = tune.find((s) => s.tick === at);
    const held = tune.find((s) => s.tick < at && s.end > at);
    const inside = tune.find((s) => s.tick > at && s.tick < slot + grid);
    const take: Sounding | null | undefined = onBeat ?? (held && held !== kept ? held : undefined) ?? (held === kept && held ? null : inside);
    if (take === null) {
      out.at(-1)!.dur += grid; // the kept note is held on
      continue;
    }
    if (!take) {
      kept = null;
      continue;
    }
    kept = take;
    out.push({ tick: at, dur: slot + grid - at, midi: take.midi, spelling: take.spelling, from: take });
  }
  // a held note runs only as long as it sounds, rounded up to the grid
  return out.map(({ from, ...n }) => {
    const sounds = Math.max(grid, Math.ceil((from.end - n.tick) / grid) * grid);
    return { ...n, dur: Math.min(n.dur, sounds) };
  });
}

/** The bass notes of the chords: each bar's chords share it evenly, `%` holds the chord before on. */
function bassLine(chart: Chart, symbols: string, warnings: string[]): Omit<Note, 'bar'>[] {
  const bars = chordRoots(symbols);
  const full = chart.bars.length > 1 && chart.bars[0]!.endTick - chart.bars[0]!.startTick < chart.bars[1]!.endTick - chart.bars[1]!.startTick ? chart.bars.slice(1) : chart.bars;
  if (bars.length > full.length) warnings.push(`${bars.length} bars of chords for ${full.length} bars of music: the extra chords are left out`);
  if (bars.length < full.length) warnings.push(`${bars.length} bars of chords for ${full.length} bars of music: the last bars have no left hand`);
  const out: Omit<Note, 'bar'>[] = [];
  let before: ChordBass | null = null;
  full.forEach((bar, b) => {
    const chords = bars[b];
    if (!chords || chords.length === 0) return;
    const share = Math.floor((bar.endTick - bar.startTick) / chords.length / (PPQ / 2)) * (PPQ / 2);
    chords.forEach((chord, c) => {
      const tick = bar.startTick + c * share;
      const dur = c === chords.length - 1 ? bar.endTick - tick : share;
      const bass = chord ?? before;
      if (!bass) return;
      const last = out.at(-1);
      // `%` inside a bar holds the note on; a new bar strikes it again
      if (!chord && last && last.tick + last.dur === tick && c > 0) last.dur += dur;
      else out.push({ tick, dur, ...bassPitch(bass), track: 'lh', voice: 1 });
      before = bass;
    });
  });
  return out;
}

/**
 * A beginner arrangement of `chart`: its right hand's tune on the grid and, with `chords`, a left hand of their bass notes.
 * The chart keeps the bars, meters, keys, tempo and swing; graces, ornaments, marks and tuplets are left out.
 */
export function beginnerArrangement(chart: Chart, options: BeginnerOptions = {}): { chart: Chart; warnings: string[] } {
  const grid = options.grid ?? PPQ;
  if (grid !== PPQ && grid !== PPQ / 2) throw new Error('the grid is a quarter (480) or an eighth (240)');
  const lead = options.lead !== undefined ? chart.tracks.find((t) => t.id === options.lead) : chart.tracks.find((t) => t.hand === 'RH' && chart.notes.some((n) => n.track === t.id));
  if (!lead) throw new Error(options.lead !== undefined ? `the score has no part ${options.lead}` : 'the score has no right-hand part with notes');
  const warnings: string[] = [];
  const tune = gridTune(chart, tuneOf(chart, lead.id), grid).flatMap((n) => cutAtBars(chart, { ...n, track: 'rh', voice: 1 }));
  const bass = options.chords ? bassLine(chart, options.chords, warnings).flatMap((n) => cutAtBars(chart, n)) : [];
  const notes = [...tune, ...bass];
  const midis = notes.map((n) => n.midi);
  const arranged: Chart = {
    ...chart,
    tracks: [
      { ...lead, id: 'rh', hand: 'RH', role: 'play' },
      ...(bass.length > 0 ? [{ id: 'lh', role: 'play' as const, hand: 'LH' as const, clef: 'bass' as const }] : []),
    ],
    notes,
    rests: [],
    phrases: chart.phrases,
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };
  for (const key of ['tuplets', 'graces', 'ornaments', 'slurs', 'dynamicsMap'] as const) delete (arranged as Record<string, unknown>)[key];
  return { chart: arranged, warnings };
}
