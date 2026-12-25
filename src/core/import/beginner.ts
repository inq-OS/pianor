/**
 * A beginner arrangement of a read score (ft_1_58 rule 8, slice 6): the tune of the right-hand part, one note a beat (or an
 * eighth with `grid`), and a left hand of the chords' bass notes, low and long. The guitarist's runs, triplets and
 * ornaments fold into the note on their beat, so a young beginner reads and plays the tune itself (AX-0).
 * AX-3 provisional: the grid, the bass range, the top note as the tune. TODO(R2) in ft_1_58.
 */
import { PPQ, type Chart, type ChartNote as Note } from '../chart';
import { tieChain, tieLinks } from '../chart/ties';
import { writtenBars } from '../backing/chordNames';
import { pulsesPerBar, ticksPerBar } from '../chart/time';

type Spelling = Note['spelling'];
type Step = Spelling['step'];
export type ChordBass = { step: Step; alter: number };

export interface BeginnerOptions {
  /** The grid of the tune in ticks: a quarter (480, the default) or an eighth (240). */
  grid?: number;
  /** Chord symbols bar by bar, `|` between bars and spaces between chords in a bar (`Am7b5 D7 | G6`); `%` repeats the chord before. */
  chords?: string;
  /** The parts the tune is taken from, in order: where the first plays nothing the next is heard. The first right-hand part with notes when absent. */
  lead?: readonly string[];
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

/** The tune's band (AX-3 provisional): G3 to C6, where a young beginner reads the treble staff. */
const TUNE_LOW = 55;
const TUNE_HIGH = 84;
/** The widest leap kept as written: a major sixth; a wider one moves by octaves to the nearest place. */
const WIDEST_LEAP = 9;

type GridNote = { tick: number; dur: number; midi: number; spelling: Spelling };

/** `note` moved by `octaves`, its spelling with it. */
const byOctaves = (note: GridNote, octaves: number): GridNote => ({ ...note, midi: note.midi + 12 * octaves, spelling: { ...note.spelling, octave: note.spelling.octave + octaves } });

/** The tune kept in one band: a note more than a sixth from the one before moves by octaves to the nearest place, then into G3 to C6. */
function foldTune(tune: readonly GridNote[]): GridNote[] {
  let before: number | null = null;
  return tune.map((note) => {
    let octaves = before !== null && Math.abs(note.midi - before) > WIDEST_LEAP ? Math.round((before - note.midi) / 12) : 0;
    while (note.midi + 12 * octaves < TUNE_LOW) octaves++;
    while (note.midi + 12 * octaves > TUNE_HIGH) octaves--;
    const moved = byOctaves(note, octaves);
    before = moved.midi;
    return moved;
  });
}

/** The tunes of several parts as one: each later part only where the ones before it play nothing. */
function mergeTunes(tunes: readonly GridNote[][]): GridNote[] {
  const out: GridNote[] = [];
  for (const tune of tunes) {
    const before = [...out];
    for (const note of tune) {
      if (before.some((n) => n.tick <= note.tick && n.tick + n.dur > note.tick)) continue;
      const next = before.filter((n) => n.tick > note.tick).reduce((m, n) => Math.min(m, n.tick), Infinity);
      out.push({ ...note, dur: Math.min(note.dur, next - note.tick) });
    }
  }
  return out.sort((a, b) => a.tick - b.tick);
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
function gridTune(chart: Chart, tune: readonly Sounding[], grid: number): GridNote[] {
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

/** The bars that take chords: all but a pick-up. */
export const wholeBars = (chart: Chart): Chart['bars'] =>
  chart.bars.length > 1 && chart.bars[0]!.endTick - chart.bars[0]!.startTick < chart.bars[1]!.endTick - chart.bars[1]!.startTick ? chart.bars.slice(1) : chart.bars;

/** How long each of a bar's `count` chords but the last holds: an even share on the eighth grid; the last takes the rest. */
const chordShare = (barTicks: number, count: number): number => Math.floor(barTicks / count / (PPQ / 2)) * (PPQ / 2);

/**
 * The chords an arrangement was given (`BeginnerOptions.chords`), as its meta file keeps them for the backing track (ft_1_81
 * rule 7): the bars `first` to `last` of `chart` (0-based, its pick-up without chords), each chord as long as its bass note.
 * `written` is how many whole bars the piece was written in: one more when the pick-up became a whole bar with rests before
 * it, which takes the first chord. Or why the chords cannot be kept.
 */
export function chordsToKeep(chart: Chart, symbols: string, { first = 0, last = chart.bars.length - 1, written }: { first?: number | undefined; last?: number | undefined; written?: number } = {}): { chords: string } | { reason: string } {
  if (chart.meterMap.length > 1) return { reason: 'the meter changes' };
  const beats = pulsesPerBar(chart.meterMap[0]!);
  const given = symbols.split('|').map((bar) => bar.trim().split(/\s+/).filter(Boolean));
  const kept: string[] = [];
  let before: string | null = null;
  for (const [b, bar] of wholeBars(chart).entries()) {
    const at = chart.bars.indexOf(bar);
    const names: string[] = [];
    for (const symbol of given[b] ?? []) {
      const name: string | null = symbol === '%' ? before : symbol;
      if (name === null) return { reason: `bar ${at + 1} repeats a chord before the first one` };
      names.push((before = name));
    }
    if (at < first || at > last) continue;
    if (names.length === 0) return { reason: `bar ${at + 1} has none` };
    const text = barOfChords(names, ticksPerBar(chart.meterMap[0]!), beats);
    if (!writtenBars({ fifths: 0, mode: 'major' }, text, beats)) return { reason: `the band cannot play bar ${at + 1} (${names.join(' ')})` };
    kept.push(text);
  }
  if (kept.length === 0) return { reason: 'there is no whole bar' };
  if (written === kept.length + 1 && first === 0 && wholeBars(chart).length < chart.bars.length) kept.unshift(kept[0]!.split(' ')[0]!.split(':')[0]!);
  if (written !== undefined && written !== kept.length) return { reason: `${kept.length} bars of chords for ${written} whole bars of music` };
  return { chords: kept.join(' | ') };
}

/** One bar in the text of written chords: a chord repeated is one, held on; its beats are named where they are not an even share. */
function barOfChords(names: readonly string[], bar: number, beats: number): string {
  const share = chordShare(bar, names.length);
  const held: { name: string; beats: number }[] = [];
  names.forEach((name, i) => {
    const long = (i === names.length - 1 ? bar - share * i : share) / (bar / beats);
    const last = held.at(-1);
    if (last?.name === name) last.beats += long;
    else held.push({ name, beats: long });
  });
  // a share that is no whole number of beats (two chords in a bar of three) is left to the band's own
  const plain = held.every((c) => c.beats === held[0]!.beats) || held.some((c) => !Number.isInteger(c.beats));
  return held.map((c) => (plain ? c.name : `${c.name}:${c.beats}`)).join(' ');
}

/** The bass notes of the chords: each bar's chords share it evenly, `%` holds the chord before on. */
function bassLine(chart: Chart, symbols: string, warnings: string[]): Omit<Note, 'bar'>[] {
  const bars = chordRoots(symbols);
  const full = wholeBars(chart);
  if (bars.length > full.length) warnings.push(`${bars.length} bars of chords for ${full.length} bars of music: the extra chords are left out`);
  if (bars.length < full.length) warnings.push(`${bars.length} bars of chords for ${full.length} bars of music: the last bars have no left hand`);
  const out: Omit<Note, 'bar'>[] = [];
  let before: ChordBass | null = null;
  full.forEach((bar, b) => {
    const chords = bars[b];
    if (!chords || chords.length === 0) return;
    const share = chordShare(bar.endTick - bar.startTick, chords.length);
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
  const leads = options.lead?.map((id) => {
    const track = chart.tracks.find((t) => t.id === id);
    if (!track) throw new Error(`the score has no part ${id}`);
    return track;
  }) ?? chart.tracks.filter((t) => t.hand === 'RH' && chart.notes.some((n) => n.track === t.id)).slice(0, 1);
  const lead = leads[0];
  if (!lead) throw new Error('the score has no right-hand part with notes');
  const warnings: string[] = [];
  const tune = foldTune(mergeTunes(leads.map((t) => gridTune(chart, tuneOf(chart, t.id), grid)))).flatMap((n) => cutAtBars(chart, { ...n, track: 'rh', voice: 1 }));
  const bass = options.chords ? bassLine(chart, options.chords, warnings).flatMap((n) => cutAtBars(chart, n)) : [];
  const notes = [...tune, ...bass];
  const midis = notes.map((n) => n.midi);
  const arranged: Chart = {
    ...chart,
    tracks: [
      { ...lead, id: 'rh', hand: 'RH', role: 'play', clef: 'treble' },
      ...(bass.length > 0 ? [{ id: 'lh', role: 'play' as const, hand: 'LH' as const, clef: 'bass' as const }] : []),
    ],
    notes,
    rests: [],
    phrases: chart.phrases,
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };
  for (const key of ['tuplets', 'graces', 'ornaments', 'slurs', 'directions', 'clefChanges', 'dynamicsMap'] as const) delete (arranged as Record<string, unknown>)[key];
  return { chart: arranged, warnings };
}
