import { directionsIn, type Direction } from './directions.ts';
import type { Chart, ChartGrace } from './schema.ts';

/** One stretch of written bars in play order: the written ticks `writtenStart` to `writtenEnd` played from `playStart`. */
export interface PlaySegment {
  firstBar: number;
  lastBar: number;
  writtenStart: number;
  writtenEnd: number;
  playStart: number;
  /** Index in the play chart's notes of this segment's first note. */
  firstNote: number;
}

/** The chart as it is played (repeats unrolled), and how it maps back to the written chart the staff draws (core_09.AC18). */
export interface PlayChart {
  chart: Chart;
  /** For each play note, the index of its written note. */
  writtenNote: number[];
  /** For each play bar, its written bar. */
  writtenBar: number[];
  segments: PlaySegment[];
}

/**
 * The written bar ranges in play order: each repeat `{ startBar, endBar }` is played twice; with endings the second pass
 * stops before the first ending and plays the second ending instead (core_09.AC46).
 */
function barRanges(chart: Chart): [number, number][] {
  const out: [number, number][] = [];
  let next = 0;
  for (const r of [...(chart.repeats ?? [])].sort((a, b) => a.startBar - b.startBar)) {
    const e = r.endings;
    if (e) {
      out.push([next, r.endBar], [r.startBar, e.first.startBar - 1], [e.second.startBar, e.second.endBar]);
      next = e.second.endBar + 1;
      continue;
    }
    out.push([next, r.endBar], [r.startBar, r.endBar]);
    next = r.endBar + 1;
  }
  if (next < chart.bars.length) out.push([next, chart.bars.length - 1]);
  return out.filter(([a, b]) => a <= b);
}

const inForce = <T extends { tick: number }>(map: readonly T[], tick: number): T => map.filter((e) => e.tick <= tick).at(-1) ?? map[0]!;

/**
 * The tempo a segment starts in: a second ending goes on in the tempo the bar before it was played in, so a *rit.* inside the
 * first ending (core_09.AC89) is not in force there, unless the second ending writes its own.
 */
const tempoAtStart = (map: Chart['tempoMap'], segments: readonly PlaySegment[]) => (s: PlaySegment) => {
  const before = segments[segments.indexOf(s) - 1];
  return before && before.writtenEnd < s.writtenStart && !map.some((e) => e.tick === s.writtenStart) ? inForce(map, before.writtenEnd - 1) : inForce(map, s.writtenStart);
};

/** A tick map (tempo, meter, key) for the play chart: per segment the entry in effect at its start (`entry`), then the ones inside. */
function unrollMap<T extends { tick: number }>(map: readonly T[], segments: readonly PlaySegment[], entry = (s: PlaySegment) => inForce(map, s.writtenStart)): T[] {
  const out: T[] = [];
  for (const s of segments) {
    const atStart = entry(s);
    const entries = [atStart, ...map.filter((e) => e.tick > s.writtenStart && e.tick < s.writtenEnd)];
    for (const e of entries) {
      const tick = Math.max(e.tick, s.writtenStart) - s.writtenStart + s.playStart;
      const placed = { ...e, tick };
      const prev = out[out.length - 1];
      if (prev && prev.tick === tick) out[out.length - 1] = placed;
      else if (!prev || JSON.stringify({ ...prev, tick: 0 }) !== JSON.stringify({ ...placed, tick: 0 })) out.push(placed);
    }
  }
  return out;
}

/**
 * The slurs of the play chart from each slur's parts per stretch, in play order: a part joins the one before it when its stretch
 * goes straight on in the written bars from that one's (the music plays on with no jump); a slur that ends up over one note is
 * no slur.
 */
function joinSlurParts(chart: Chart, parts: readonly { slur: number; segment: number; startTick: number; endTick: number }[], segments: readonly PlaySegment[]): NonNullable<Chart['slurs']> {
  const out: (NonNullable<Chart['slurs']>[number] & { slur: number; segment: number })[] = [];
  for (const part of parts) {
    const before = [...out].reverse().find((o) => o.slur === part.slur);
    const straightOn = before !== undefined && before.segment === part.segment - 1 && segments[before.segment]!.lastBar + 1 === segments[part.segment]!.firstBar;
    if (straightOn) {
      before.endTick = part.endTick;
      before.segment = part.segment;
    } else out.push({ ...chart.slurs![part.slur]!, startTick: part.startTick, endTick: part.endTick, slur: part.slur, segment: part.segment });
  }
  return out.filter((o) => o.endTick > o.startTick).sort((a, b) => a.startTick - b.startTick).map((o) => ({ track: o.track, voice: o.voice, startTick: o.startTick, endTick: o.endTick }));
}

/** The directions of the play chart: a hairpin over a repeat sign is one hairpin on the pass that goes straight on, and its part on each pass that jumps. */
function playedDirections(written: readonly Direction[], segments: readonly PlaySegment[]): Direction[] {
  const out: Direction[] = [];
  for (const direction of written) {
    let before: Direction | undefined;
    segments.forEach(({ firstBar, writtenStart, writtenEnd, playStart }, s) => {
      const [part] = directionsIn([direction], writtenStart, writtenEnd, playStart - writtenStart);
      if (part && before && part.kind !== 'words' && segments[s - 1]!.lastBar + 1 === firstBar) before.endTick = part.endTick;
      else {
        before = part;
        if (part) out.push(part);
      }
    });
  }
  return out.sort((a, b) => a.startTick - b.startTick);
}

/**
 * The flat chart the judge, the audio and the Tempo transport play: the written bars with each repeat played twice
 * (core_09.AC18), the second time through its second ending when it has endings (core_09.AC46). A chart without repeats comes back as it is. The staff keeps drawing the written chart.
 */
export function unrollRepeats(chart: Chart): PlayChart {
  const ranges = barRanges(chart);
  if (!chart.repeats?.length) {
    return { chart, writtenNote: chart.notes.map((_, i) => i), writtenBar: chart.bars.map((_, i) => i), segments: [{ firstBar: 0, lastBar: chart.bars.length - 1, writtenStart: 0, writtenEnd: chart.bars.at(-1)!.endTick, playStart: 0, firstNote: 0 }] };
  }
  const segments: PlaySegment[] = [];
  const bars: Chart['bars'] = [];
  const writtenBar: number[] = [];
  const notes: Chart['notes'] = [];
  const writtenNote: number[] = [];
  const rests: Chart['rests'] = [];
  const phrases: Chart['phrases'] = [];
  const slurParts: { slur: number; segment: number; startTick: number; endTick: number }[] = [];
  const graces: ChartGrace[] = [];
  const ornaments: NonNullable<Chart['ornaments']> = [];
  const tuplets: NonNullable<Chart['tuplets']> = [];
  let playStart = 0;
  for (const [firstBar, lastBar] of ranges) {
    const writtenStart = chart.bars[firstBar]!.startTick;
    const writtenEnd = chart.bars[lastBar]!.endTick;
    const shift = playStart - writtenStart;
    const barShift = bars.length - firstBar;
    segments.push({ firstBar, lastBar, writtenStart, writtenEnd, playStart, firstNote: notes.length });
    for (let b = firstBar; b <= lastBar; b++) {
      const bar = chart.bars[b]!;
      bars.push({ index: bars.length, startTick: bar.startTick + shift, endTick: bar.endTick + shift });
      writtenBar.push(b);
    }
    chart.notes.forEach((n, i) => {
      if (n.bar < firstBar || n.bar > lastBar) return;
      const { tieNext, ...rest } = n;
      const keepTie = tieNext === true && n.tick + n.dur < writtenEnd;
      notes.push({ ...rest, tick: n.tick + shift, bar: n.bar + barShift, ...(keepTie ? { tieNext } : {}) });
      writtenNote.push(i);
    });
    for (const r of chart.rests) if (r.bar >= firstBar && r.bar <= lastBar) rests.push({ ...r, tick: r.tick + shift, bar: r.bar + barShift });
    // A slur is copied into each stretch it lies in (core_09.AC26): its part from its first note there to its last, joined below
    // with its part in the stretch before when the music plays straight on, else split at the jump (ft_1_68 rule 3)
    (chart.slurs ?? []).forEach((s, slur) => {
      if (s.endTick < writtenStart || s.startTick >= writtenEnd) return;
      const onsets = chart.notes
        .filter((n) => n.track === s.track && n.voice === s.voice && n.tick >= Math.max(s.startTick, writtenStart) && n.tick <= Math.min(s.endTick, writtenEnd - 1))
        .map((n) => n.tick);
      if (onsets.length > 0) slurParts.push({ slur, segment: segments.length - 1, startTick: Math.min(...onsets) + shift, endTick: Math.max(...onsets) + shift });
    });
    // graces and ornament signs go with their note
    graces.push(...marksIn(chart.graces, writtenStart, writtenEnd, shift));
    ornaments.push(...marksIn(chart.ornaments, writtenStart, writtenEnd, shift));
    // A tuplet lies inside one bar (core_09.AC49), so each pass that plays its bar plays it.
    for (const t of chart.tuplets ?? []) {
      if (t.startTick >= writtenStart && t.endTick < writtenEnd) tuplets.push({ ...t, startTick: t.startTick + shift, endTick: t.endTick + shift });
    }
    for (const p of chart.phrases) {
      if (p.endBar < firstBar || p.startBar > lastBar) continue;
      phrases.push({ name: p.name, startBar: Math.max(p.startBar, firstBar) + barShift, endBar: Math.min(p.endBar, lastBar) + barShift });
    }
    playStart += writtenEnd - writtenStart;
  }
  const slurs = joinSlurParts(chart, slurParts, segments);
  const play: Chart = {
    ...chart,
    repeats: undefined,
    // the meta's pairs (core_18 rule 5) name written bars: a played-through chart has none, so they are never misread
    pairs: undefined,
    // so do its written chords (ft_1_81 rule 7), a bar of them for every written bar
    chords: undefined,
    slurs: slurs.length > 0 ? slurs : undefined,
    tempoMap: unrollMap(chart.tempoMap, segments, tempoAtStart(chart.tempoMap, segments)),
    meterMap: unrollMap(chart.meterMap, segments),
    keyMap: unrollMap(chart.keyMap, segments),
    bars,
    notes,
    rests,
    phrases,
    ...(chart.graces ? { graces } : {}),
    ...(chart.ornaments ? { ornaments } : {}),
    ...(chart.tuplets ? { tuplets } : {}),
    ...(chart.directions ? { directions: playedDirections(chart.directions, segments) } : {}),
  };
  return { chart: play, writtenNote, writtenBar, segments };
}

/** The segment the play position (a play note index) is in. */
function segmentAt(play: PlayChart, playNote: number): number {
  let s = 0;
  while (s + 1 < play.segments.length && play.segments[s + 1]!.firstNote <= playNote) s++;
  return s;
}

/**
 * Per written note, the play note the staff shows for it: the one of the latest pass that has begun. So at `:|` the
 * second pass starts from fresh (the greying of the repeated bars resets, core_09.AC18). `position` is the current play
 * note (the first awaited one, or the note count when done).
 */
export function writtenView(play: PlayChart, writtenCount: number, position: number): number[] {
  const current = segmentAt(play, position);
  const shown = Array.from({ length: writtenCount }, () => -1);
  play.writtenNote.forEach((w, p) => {
    if (shown[w] === -1 || segmentAt(play, p) <= current) shown[w] = p;
  });
  return shown;
}

/** A play tick as a written tick (the playhead on the staff). */
export function writtenTick(play: PlayChart, tick: number): number {
  const s = [...play.segments].reverse().find((seg) => seg.playStart <= tick) ?? play.segments[0]!;
  return tick - s.playStart + s.writtenStart;
}

/** Play note indices (what Kuula or the judge names) as the written notes the staff draws, each once. */
export function writtenNotes(play: PlayChart, playNotes: readonly number[]): number[] {
  return [...new Set(playNotes.map((p) => play.writtenNote[p]).filter((w) => w !== undefined))];
}

/** The marks on a note start from `start` up to `end`, moved by `shift` ticks. */
function marksIn<T extends { tick: number }>(marks: readonly T[] | undefined, start: number, end: number, shift: number): T[] {
  return (marks ?? []).filter((m) => m.tick >= start && m.tick < end).map((m) => ({ ...m, tick: m.tick + shift }));
}
