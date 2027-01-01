import { barSignsIn, joinBarSigns } from '../chart/barSigns.ts';
import { SOME_PARTS, songChartId } from './chartId.ts';
import { clefsIn, withClefs, type ClefChange } from '../chart/clefs.ts';
import { chordSymbols, withoutChordSymbols } from '../chart/chordSymbols.ts';
import { directionsIn, type Direction } from '../chart/directions.ts';
import { sameKey } from '../chart/key.ts';
import { CHART_SCHEMA_VERSION, type Chart, type ChartPhrase } from '../chart/schema.ts';
import { barLeads } from '../chart/shortBars.ts';
import { swingPhase } from '../chart/swing.ts';
import { beatQuarters, meterAt, PPQ, sameMeter } from '../chart/time.ts';
import { firstBar } from '../backing/songBacking.ts';
import type { Song, SongNode, SongPiece } from './schema.ts';

export { songChartId, songIdOfChart } from './chartId.ts';

/** Where a part was left out of the joined chart (rule 7): a thin fold in the staff carries its name and song bars. */
export interface SongFold {
  node: string;
  name: string;
  /** Song bars, from 1 (rule 2). */
  startBar: number;
  endBar: number;
  reason: 'blank' | 'off' | 'missing';
  /** The chart bar (0-based) the fold stands before; the chart's bar count when it is at the end. */
  beforeBar: number;
}

/** A part of the joined chart: a node's bars in it, 0-based chart bars like a phrase. */
export interface SongPart {
  node: string;
  name: string;
  startBar: number;
  endBar: number;
}

/** What the staff writes over a song (rule 7): each part's name over its first bar, outer parts first, and its folds. */
export interface SongStaffMarks {
  names: { bar: number; names: string[] }[];
  folds: Omit<SongFold, 'node'>[];
  /** Where a part's first bar changes the tempo: the new one in quarters, and one beat of its meter in quarters. */
  tempos: { bar: number; bpm: number; beatQuarters: number }[];
}

export function songStaffMarks(joined: SongChart): SongStaffMarks {
  const names: SongStaffMarks['names'] = [];
  for (const part of joined.parts) {
    const last = names[names.length - 1];
    if (last?.bar === part.startBar) last.names.push(part.name);
    else names.push({ bar: part.startBar, names: [part.name] });
  }
  // the joined tempo map keeps only changes, so an entry on a part's first bar is that part's own tempo; the song's first tempo is no change
  const { chart } = joined;
  const tempos = names.flatMap(({ bar }) => {
    const tick = chart.bars[bar]!.startTick;
    const own = tick === 0 ? undefined : chart.tempoMap.find((e) => e.tick === tick);
    return own ? [{ bar, bpm: own.bpm, beatQuarters: beatQuarters(meterAt(chart.meterMap, tick), chart.ppq) }] : [];
  });
  return { names, tempos, folds: joined.folds.map(({ name, startBar, endBar, reason, beforeBar }) => ({ name, startBar, endBar, reason, beforeBar })) };
}

export interface SongChart {
  chart: Chart;
  /** Every node that plays, in song order, with its chart bars. */
  parts: SongPart[];
  folds: SongFold[];
  /** For each chart bar, its song bar (from 1). */
  songBars: number[];
}

type PieceNodes = Map<string, SongPiece>;

/** The piece nodes of a song by id, so a link finds the piece it repeats. */
function pieceNodes(nodes: readonly SongNode[], into: PieceNodes = new Map()): PieceNodes {
  for (const node of nodes) {
    if (node.kind === 'piece') into.set(node.id, node);
    if (node.kind === 'group') pieceNodes(node.nodes, into);
  }
  return into;
}

/** The node `id` and the ids of the groups above it, or undefined when the song has no such node. */
function findNode(nodes: readonly SongNode[], id: string, above: string[] = []): { node: SongNode; above: string[] } | undefined {
  for (const node of nodes) {
    if (node.id === id) return { node, above };
    if (node.kind === 'group') {
      const found = findNode(node.nodes, id, [...above, node.id]);
      if (found) return found;
    }
  }
  return undefined;
}

function plannedBars(node: SongNode, chartOf: (pieceId: string) => Chart | undefined, pieceOf: PieceNodes): number {
  if (node.kind === 'blank') return node.bars;
  if (node.kind === 'group') return node.nodes.reduce((n, child) => n + plannedBars(child, chartOf, pieceOf), 0);
  const pieceId = node.kind === 'piece' ? node.piece : pieceOf.get(node.to)?.piece;
  return (pieceId === undefined ? undefined : chartOf(pieceId))?.bars.length ?? 0;
}

/**
 * The whole song, or one group of it (`groupId`), as one chart (ft_1_36 rule 7): its written parts that are on, joined in
 * song order, a link repeating its piece's notes. Each chart's own tempo, key and meter come along, so the maps change
 * where a part sets its own. Every part is a phrase, a group's around its children's and a piece's around its own named
 * parts. A blank, a part that is off or a missing piece is a fold. Null when nothing is left to play.
 */
export function songChart(song: Song, chartOf: (pieceId: string) => Chart | undefined, off: ReadonlySet<string> = new Set(), groupId?: string): SongChart | null {
  const pieceOf = pieceNodes(song.nodes);
  const found = groupId === undefined ? undefined : findNode(song.nodes, groupId);
  const root = found?.node;
  if (groupId !== undefined && root?.kind !== 'group') return null;
  // A group that is off, or inside a group that is off, is not in the song, so it does not play (rule 5).
  if (found && [...found.above, found.node.id].some((id) => off.has(id))) return null;

  const out = {
    tempoMap: [] as Chart['tempoMap'], meterMap: [] as Chart['meterMap'], keyMap: [] as Chart['keyMap'],
    tracks: [] as Chart['tracks'], notes: [] as Chart['notes'], rests: [] as Chart['rests'], bars: [] as Chart['bars'],
    phrases: [] as ChartPhrase[], repeats: [] as NonNullable<Chart['repeats']>, slurs: [] as NonNullable<Chart['slurs']>,
    graces: [] as NonNullable<Chart['graces']>, ornaments: [] as NonNullable<Chart['ornaments']>, tuplets: [] as NonNullable<Chart['tuplets']>,
    directions: [] as NonNullable<Chart['directions']>, clefs: [] as ClefChange[],
    barSigns: [] as ReturnType<typeof barSignsIn>[],
  };
  // the parts' written chords (ft_1_81 rule 7), a bar for every whole bar; null once a part has none to give
  let chords: string[] | null = [];
  // `AX-3 provisional:` chord symbols (core_09.AC104) stand where every part has them: a part without would run on under the last chord
  const symbolsIn: number[] = [];
  const joined: { chart: Chart; from: number }[] = [];
  const parts: SongPart[] = [];
  const folds: SongFold[] = [];
  const songBars: number[] = [];
  let level = 1;
  let low = Infinity;
  let high = -Infinity;
  let tick = 0;
  let songBar = 1;
  let road: Chart['roadMap'];

  const pushChange = <T extends { tick: number }>(map: T[], entry: T, same: (a: T, b: T) => boolean) => {
    const last = map[map.length - 1];
    if (!last || !same(last, entry)) map.push(entry);
  };

  const append = (chart: Chart) => {
    const t0 = tick;
    const b0 = out.bars.length;
    for (const e of chart.tempoMap) pushChange(out.tempoMap, { ...e, tick: e.tick + t0 }, (a, b) => a.bpm === b.bpm);
    for (const e of chart.meterMap) pushChange(out.meterMap, { ...e, tick: e.tick + t0 }, sameMeter);
    for (const e of chart.keyMap) pushChange(out.keyMap, { ...e, tick: e.tick + t0 }, sameKey);
    for (const track of chart.tracks) if (!out.tracks.some((t) => t.id === track.id)) out.tracks.push(track);
    for (const n of chart.notes) out.notes.push({ ...n, tick: n.tick + t0, bar: n.bar + b0 });
    for (const r of chart.rests) out.rests.push({ ...r, tick: r.tick + t0, bar: r.bar + b0 });
    for (const b of chart.bars) {
      out.bars.push({ index: b.index + b0, startTick: b.startTick + t0, endTick: b.endTick + t0 });
      songBars.push(songBar++);
    }
    const own = chart.chords?.split('|').map((bar) => bar.trim());
    // only the song's own first bar may be a pick-up, which has no chord
    chords = chords && own && own.length === chart.bars.length - (b0 === 0 ? firstBar(chart) ?? 0 : 0) ? [...chords, ...own] : null;
    for (const p of chart.phrases) out.phrases.push({ ...p, startBar: p.startBar + b0, endBar: p.endBar + b0 });
    for (const r of chart.repeats ?? []) {
      const shift = (s: { startBar: number; endBar: number }) => ({ startBar: s.startBar + b0, endBar: s.endBar + b0 });
      out.repeats.push({ ...shift(r), ...(r.endings ? { endings: { first: shift(r.endings.first), second: shift(r.endings.second) } } : {}) });
    }
    // a D.C. goes back to the start of its own part: only a song of one part keeps it (core_09.AC92)
    road = b0 === 0 ? chart.roadMap : undefined;
    out.barSigns.push(barSignsIn(chart, 0, chart.bars.length - 1, b0));
    for (const s of chart.slurs ?? []) out.slurs.push({ ...s, startTick: s.startTick + t0, endTick: s.endTick + t0 });
    for (const g of chart.graces ?? []) out.graces.push({ ...g, tick: g.tick + t0 });
    for (const o of chart.ornaments ?? []) out.ornaments.push({ ...o, tick: o.tick + t0 });
    for (const u of chart.tuplets ?? []) out.tuplets.push({ ...u, startTick: u.startTick + t0, endTick: u.endTick + t0 });
    out.clefs.push(...clefsIn(chart, 0, Infinity, t0));
    symbolsIn.push(chordSymbols(chart).length);
    joined.push({ chart, from: t0 });
    out.directions.push(...directionsIn(chart.directions, 0, Infinity, t0));
    level = Math.max(level, chart.level);
    low = Math.min(low, chart.range.low);
    high = Math.max(high, chart.range.high);
    tick = chart.bars[chart.bars.length - 1]!.endTick + t0;
  };

  const fold = (node: SongNode, name: string, reason: SongFold['reason']) => {
    const bars = plannedBars(node, chartOf, pieceOf);
    if (bars === 0 && reason !== 'missing') return;
    folds.push({ node: node.id, name, startBar: songBar, endBar: songBar + bars - 1, reason, beforeBar: out.bars.length });
    songBar += bars;
  };

  /** Whether a node holds a written part: a piece or link whose piece is there (a blank is not written). */
  const writes = (node: SongNode): boolean => {
    if (node.kind === 'group') return node.nodes.some(writes);
    if (node.kind === 'blank') return false;
    const pieceId = node.kind === 'piece' ? node.piece : pieceOf.get(node.to)?.piece;
    return pieceId !== undefined && chartOf(pieceId) !== undefined;
  };
  let someOff = false;

  /** Adds the node; true when it put bars into the chart. */
  const visit = (node: SongNode): boolean => {
    const pieceId = node.kind === 'piece' ? node.piece : node.kind === 'link' ? pieceOf.get(node.to)?.piece : undefined;
    const chart = pieceId === undefined ? undefined : chartOf(pieceId);
    const name = node.kind === 'group' || node.kind === 'blank' ? node.name : node.name ?? (node.kind === 'link' ? pieceOf.get(node.to)?.name : undefined) ?? chart?.title ?? pieceId ?? node.id;
    if (off.has(node.id)) {
      fold(node, name, 'off');
      if (writes(node)) someOff = true;
      return false;
    }
    if (node.kind === 'blank') {
      fold(node, name, 'blank');
      return false;
    }
    if (node.kind === 'group') {
      const startBar = out.bars.length;
      const at = out.phrases.length;
      const foldsBefore = folds.length;
      const songBarBefore = songBar;
      const played = node.nodes.map(visit).some(Boolean);
      if (!played) {
        const reasons = new Set(folds.splice(foldsBefore).map((f) => f.reason));
        songBar = songBarBefore;
        fold(node, name, reasons.has('off') ? 'off' : reasons.has('missing') ? 'missing' : 'blank');
        return false;
      }
      out.phrases.splice(at, 0, { name, startBar, endBar: out.bars.length - 1 });
      parts.push({ node: node.id, name, startBar, endBar: out.bars.length - 1 });
      return true;
    }
    if (!chart) {
      fold(node, name, 'missing');
      return false;
    }
    const startBar = out.bars.length;
    out.phrases.push({ name, startBar, endBar: startBar + chart.bars.length - 1 });
    append(chart);
    parts.push({ node: node.id, name, startBar, endBar: out.bars.length - 1 });
    return true;
  };

  const nodes = root?.kind === 'group' ? root.nodes : song.nodes;
  if (root) songBar = startSongBar(song.nodes, root.id, chartOf, pieceOf) ?? 1;
  const played = nodes.map(visit).some(Boolean);
  if (!played) return null;
  parts.sort((a, b) => a.startBar - b.startBar || b.endBar - a.endBar);

  const { repeats, slurs, graces, ornaments, tuplets, clefs, barSigns, directions: all, ...rest } = out, directions = symbolsWhereAll(all, symbolsIn);
  const { tracks, clefChanges } = withClefs(rest.tracks, clefs);
  const chart: Chart = {
    schemaVersion: CHART_SCHEMA_VERSION,
    id: root ? `song:${song.id}/${root.id}` : someOff ? `${songChartId(song.id)}${SOME_PARTS}` : songChartId(song.id),
    contentVersion: song.contentVersion,
    title: root?.kind === 'group' ? root.name : song.title,
    ...(root || !song.titles ? {} : { titles: song.titles }),
    level,
    ppq: PPQ,
    ...rest,
    tracks,
    ...(clefChanges ? { clefChanges } : {}),
    ...(repeats.length > 0 ? { repeats } : {}),
    ...(road ? { roadMap: road } : {}),
    ...joinBarSigns(barSigns),
    ...(slurs.length > 0 ? { slurs } : {}),
    ...(graces.length > 0 ? { graces } : {}),
    ...(ornaments.length > 0 ? { ornaments } : {}),
    ...(tuplets.length > 0 ? { tuplets } : {}),
    ...swingOf(joined),
    ...(directions.length > 0 ? { directions: [...directions] } : {}),
    ...(chords && out.meterMap.length === 1 ? { chords: chords.join(' | ') } : {}),
    range: { low, high },
  };
  return { chart: ledIn(chart, joined[0]!.chart), parts, folds, songBars };
}

/** The joined `chart` with what lies before its first bar as its `first` part has it: the bars cannot tell a pick-up and the one bar of that part from a bar cut in two (core_09.AC116). */
function ledIn(chart: Chart, first: Chart): Chart {
  const lead = barLeads(first)[0]!;
  return lead === barLeads(chart)[0] ? chart : { ...chart, leadBefore: lead };
}

/** A chart swings from end to end on one grid of beats: a song swings where every part does, each with its beats on that grid (core_09.AC80). */
function swingOf(parts: readonly { chart: Chart; from: number }[]): Pick<Chart, 'swing'> {
  const beats = parts.map(({ chart, from }) => (from + swingPhase(chart)) % PPQ);
  return parts.every(({ chart }, i) => chart.swing && beats[i] === beats[0]) ? { swing: true } : {};
}

/** The directions of the parts, with their chord symbols where every part has some (`symbolsIn` counts each part's). */
const symbolsWhereAll = (all: readonly Direction[], symbolsIn: readonly number[]): readonly Direction[] => (symbolsIn.includes(0) ? withoutChordSymbols(all) : all);

/** The song bar (from 1) where node `id` starts. */
function startSongBar(nodes: readonly SongNode[], id: string, chartOf: (pieceId: string) => Chart | undefined, pieceOf: PieceNodes): number | undefined {
  let bar = 1;
  const find = (list: readonly SongNode[]): boolean => {
    for (const node of list) {
      if (node.id === id) return true;
      if (node.kind === 'group' && find(node.nodes)) return true;
      if (node.kind !== 'group') bar += plannedBars(node, chartOf, pieceOf);
    }
    return false;
  };
  return find(nodes) ? bar : undefined;
}
