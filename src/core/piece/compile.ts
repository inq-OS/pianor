import { tempoMapWith } from '../chart/words.ts';
import { PPQ, barIndexAtTick, barRepeatProblem, chartSchema, crossingParts, inRoadOrder, pulsesPerBar, ticksPerBar, pieceMetaSchema, withClefs, type BarSpan, type Chart, type MeterChange, type PieceMeta, type Spelling } from '../chart/index.ts';
import { chordsOfSymbols, writtenBars } from '../backing/chordNames.ts';
import type { BackingKey } from '../backing/degree.ts';
import { formatIssues } from '../issues.ts';
import { parseAbc, type AbcVoice, type ParsedAbc } from './abc.ts';
import { hasErrors, type Diagnostic } from './diagnostics.ts';

export interface CompileInput {
  /** Contents of `piece.abc`. */
  abc: string;
  /** Contents of `piece.meta.json`. */
  meta: string;
  abcFile?: string;
  metaFile?: string;
}

/** Where in `piece.abc` something was written (1-based). */
export interface SourceLocation {
  line: number;
  column: number;
}

export interface CompileResult {
  /** The chart, or null when there is any error. */
  chart: Chart | null;
  meta: PieceMeta | null;
  diagnostics: Diagnostic[];
  /** Source positions aligned with `chart.notes` and `chart.rests`, so later checks can point into the ABC file. */
  sources: { notes: SourceLocation[]; rests: SourceLocation[] } | null;
}

const DEFAULT_BPM = 80;
const VOICE_IDS = ['RH', 'LH', 'ACC'] as const;

/** What the chart's check says of a piece: the signs of the road are the writer's to mend, the rest is the compiler's own fault. */
const chartFault = ({ path, message }: { path: readonly PropertyKey[]; message: string }): string =>
  path[0] === 'roadMap' ? message : `internal error, the compiled chart is invalid: ${path.join('.')}: ${message}`;

/** The signs of the road (core_09.AC91): one hand is enough for a sign, and written in both it is one; the chart's own check says when they lead nowhere. */
function roadOf(voices: readonly AbcVoice[]): Pick<Chart, 'roadMap'> {
  const signs = inRoadOrder(voices.flatMap((v) => v.roadMap)).filter((s, i, all) => all.findIndex((o) => o.sign === s.sign && o.bar === s.bar) === i);
  return signs.length > 0 ? { roadMap: signs } : {};
}

/** The bar signs (core_09.AC93, AC94): each bar marked `!simile!`, and the rests of many bars every hand writes alike. */
function barSignsOf(voices: readonly { voice: AbcVoice; track: { id: string } }[]): Pick<Chart, 'barRepeats' | 'restRuns'> {
  const barRepeats = voices.flatMap(({ voice, track }) => voice.barRepeats.map(({ bar }) => ({ track: track.id, bar }))).sort((a, b) => a.bar - b.bar);
  const restRuns = (voices[0]?.voice.restRuns ?? []).filter((r) => voices.every(({ voice }) => voice.restRuns.some((o) => o.startBar === r.startBar && o.endBar === r.endBar)));
  return { ...(barRepeats.length > 0 ? { barRepeats } : {}), ...(restRuns.length > 0 ? { restRuns } : {}) };
}

/** The compiled chart once it holds to the chart's rules and its bars marked `!simile!` can be one, or null with each fault told. */
function checkedChart(chart: unknown, voices: Parameters<typeof similesLost>[1], fault: (message: string, line?: number) => void): Chart | null {
  const checked = chartSchema.safeParse(chart);
  const faults = checked.success ? similesLost(checked.data, voices) : checked.error.issues.map((issue) => ({ message: chartFault(issue), line: undefined }));
  for (const { message, line } of faults) fault(message, line);
  return checked.success && faults.length === 0 ? checked.data : null;
}

/** The bars marked `!simile!` that cannot be a bar repeat sign, each with its line in the file. */
function similesLost(chart: Chart, voices: readonly { voice: AbcVoice; track: { id: string } }[]): { message: string; line: number }[] {
  return voices.flatMap(({ voice, track }) => voice.barRepeats.flatMap(({ bar, line }) => {
    const message = barRepeatProblem(chart, { track: track.id, bar });
    return message === undefined ? [] : [{ message: `!simile!: ${message}`, line }];
  }));
}

/**
 * Compile `piece.abc` plus `piece.meta.json` into the chart the game loads (docs/authoring/au03-chart-format.md).
 * Voices become tracks: RH and LH that the meta lists in `hands` are play tracks, other voices are accompaniment.
 * A piece without V: lines is a single voice for the one hand the meta names.
 * Linting a piece against a level is a separate step (the piece linter); this only refuses what cannot be a valid chart.
 */
export function compilePiece(input: CompileInput): CompileResult {
  const abcFile = input.abcFile ?? 'piece.abc';
  const metaFile = input.metaFile ?? 'piece.meta.json';
  const diagnostics: Diagnostic[] = [];
  const error = (file: string, message: string, line?: number) => {
    diagnostics.push({ severity: 'error', file, ...(line === undefined ? {} : { line }), message });
  };
  const fail = (): CompileResult => ({ chart: null, meta: null, diagnostics, sources: null });

  let rawMeta: unknown;
  try {
    rawMeta = JSON.parse(input.meta);
  } catch (e) {
    error(metaFile, `not valid JSON: ${e instanceof Error ? e.message : String(e)}`);
    return fail();
  }
  const metaResult = pieceMetaSchema.safeParse(rawMeta);
  if (!metaResult.success) {
    for (const line of formatIssues(metaResult.error)) error(metaFile, line);
    return fail();
  }
  const meta = metaResult.data;

  const parsed = parseAbc(input.abc, abcFile);
  diagnostics.push(...parsed.diagnostics);
  const failedMeta: CompileResult = { chart: null, meta, diagnostics, sources: null };
  if (hasErrors(diagnostics)) return failedMeta;

  const voices = resolveVoices(parsed.voices, meta, abcFile, metaFile, error);
  if (!voices || hasErrors(diagnostics)) return failedMeta;
  const meter = parsed.meter!;
  // core_09.AC78: the meter of the header, then each change an M: line in the music made, at its bar line
  const meterMap = [{ tick: 0, ...meter }, ...(parsed.meterChanges ?? [])];

  const barCounts = new Set(voices.map((v) => v.voice.bars));
  if (barCounts.size > 1) {
    error(abcFile, `the voices have different numbers of bars (${voices.map((v) => `${v.voice.id} has ${v.voice.bars}`).join(', ')})`);
    return failedMeta;
  }
  const barCount = voices[0]!.voice.bars;
  // d120: every voice starts with the same pick-up and ends on the same tick (with a pick-up the last bar is short: the two make one bar).
  const pickup = voices[0]!.voice.pickup;
  if (voices.some((v) => v.voice.pickup !== pickup)) {
    error(abcFile, `every voice must start with the same pick-up (${voices.map((v) => `${v.voice.id} ${v.voice.pickup / PPQ} beats`).join(', ')}); a whole-bar rest Z fills a whole bar, so in a pick-up write a rest with its length (z)`);
    return failedMeta;
  }
  const endTick = voices[0]!.voice.endTick;
  if (voices.some((v) => v.voice.endTick !== endTick)) {
    error(abcFile, `every voice must end on the same beat; the last bar differs (${voices.map((v) => `${v.voice.id} ends at beat ${v.voice.endTick / PPQ}`).join(', ')})`);
    return failedMeta;
  }
  const repeats = voices[0]!.voice.repeats;
  if (voices.some((v) => JSON.stringify(v.voice.repeats) !== JSON.stringify(repeats))) {
    error(abcFile, 'every voice must have the same repeat signs at the same bar lines');
    return failedMeta;
  }
  if (barCount === 0 || voices.every((v) => !v.voice.items.some((i) => i.kind === 'notes'))) {
    error(abcFile, 'the piece has no notes');
    return failedMeta;
  }

  if (parsed.title !== undefined && parsed.title !== meta.title) {
    diagnostics.push({ severity: 'warning', file: abcFile, message: `T: "${parsed.title}" differs from the title in ${metaFile} ("${meta.title}"); the meta file wins` });
  }
  if (parsed.bpm === undefined) {
    diagnostics.push({ severity: 'warning', file: abcFile, message: `no Q: tempo, assuming ${DEFAULT_BPM} beats per minute` });
  }

  // Printed bar numbers (d120, core_09.AC25): with a pick-up it is bar 0 and the first full bar is 1, so bar n is index n.
  const firstPrinted = pickup > 0 ? 0 : 1;
  checkPhrases(meta.phrases, barCount, firstPrinted, metaFile, error);
  checkPairs(meta.pairs, barCount, firstPrinted, metaFile, error);
  checkChords(meta.chords, parsed.key, meterMap, barCount - 1 + firstPrinted, metaFile, error);
  if (hasErrors(diagnostics)) return failedMeta;

  const bars = barSpans(pickup, meterMap, barCount, endTick);
  const barOf = (tick: number) => barIndexAtTick(bars, tick);
  const noted = voices
    .flatMap(({ voice, trackIndex, track }) =>
      voice.items.flatMap((item) =>
        item.kind === 'notes'
          ? item.notes.map((n) => ({
              trackIndex,
              where: { line: item.line, column: item.column },
              note: {
                tick: item.tick, dur: item.dur, midi: n.midi, spelling: n.spelling, track: track.id, voice: item.voice ?? 1,
                bar: barOf(item.tick),
                ...(n.finger === undefined ? {} : { finger: n.finger }),
                ...(n.tieNext ? { tieNext: true } : {}),
                ...(n.dynamic === undefined ? {} : { dynamic: n.dynamic }),
                ...(n.sudden === undefined ? {} : { sudden: n.sudden }),
                ...(n.articulations ? { articulations: n.articulations } : {}),
                ...(n.rolled ? { rolled: true as const } : {}),
                ...(n.courtesy ? { courtesy: true as const } : {}),
                ...(n.leaning ? { leaning: true as const } : {}),
                ...(n.gliss === undefined ? {} : { gliss: n.gliss }),
              },
            }))
          : [],
      ),
    )
    .sort((a, b) => a.note.tick - b.note.tick || a.trackIndex - b.trackIndex || a.note.midi - b.note.midi);
  const notes = noted.map((e) => e.note);

  const restful = voices
    .flatMap(({ voice, trackIndex, track }) =>
      voice.items.flatMap((item) =>
        item.kind === 'rest'
          ? [{ trackIndex, where: { line: item.line, column: item.column }, rest: { tick: item.tick, dur: item.dur, track: track.id, voice: item.voice ?? 1, bar: barOf(item.tick) } }]
          : [],
      ),
    )
    .sort((a, b) => a.rest.tick - b.rest.tick || a.trackIndex - b.trackIndex || a.rest.voice - b.rest.voice);
  const rests = restful.map((e) => e.rest);

  const slurs = voices.flatMap(({ voice, track }) => voice.slurs.map((s) => ({ track: track.id, voice: s.voice ?? 1, startTick: s.startTick, endTick: s.endTick })));
  // Triplets (core_09.AC49, d163): three in the time of two, from the first member's start to the last's.
  const tuplets = voices.flatMap(({ voice, track }) => voice.tuplets.map((t) => ({ track: track.id, voice: t.voice ?? 1, startTick: t.startTick, endTick: t.endTick, actual: t.actual, normal: t.normal })));
  const marks = marksOf(voices, tempoWords(parsed));

  const road = roadOf(voices.map((v) => v.voice));

  const midis = notes.map((n) => n.midi);
  const chart = {
    schemaVersion: 2,
    id: meta.id,
    contentVersion: meta.contentVersion,
    title: meta.title,
    ...(meta.titles ? { titles: meta.titles } : {}),
    level: meta.level,
    ppq: PPQ,
    tempoMap: tempoMapWith(writtenTempos(parsed), marks.directions ?? [], bars, { repeats, ...road }),
    meterMap,
    keyMap: [{ tick: 0, fifths: parsed.key.fifths, mode: parsed.key.mode }, ...(parsed.keyChanges ?? [])],
    ...withClefs(voices.map((v) => v.track), voices.flatMap(({ voice, track }) => voice.clefChanges.filter((c) => c.tick < bars.at(-1)!.endTick).map((c) => ({ track: track.id, ...c })))),
    notes,
    rests,
    bars,
    phrases: meta.phrases.map((p) => ({ name: p.name, startBar: p.bars[0] - firstPrinted, endBar: p.bars[1] - firstPrinted })),
    ...pairsField(meta.pairs, firstPrinted),
    ...chordsField(meta.chords ?? chordsOfSymbols({ bars, meterMap, ...marks })),
    ...(repeats.length > 0 ? { repeats } : {}),
    ...road,
    ...barSignsOf(voices),
    ...(slurs.length > 0 ? { slurs } : {}),
    ...marks,
    ...(tuplets.length > 0 ? { tuplets } : {}),
    ...swingField(parsed),
    range: { low: Math.min(...midis), high: Math.max(...midis) },
  };

  const checked = checkedChart(chart, voices, (message, line) => error(abcFile, message, line));
  return checked === null ? failedMeta : { chart: checked, meta, diagnostics, sources: { notes: noted.map((e) => e.where), rests: restful.map((e) => e.where) } };
}

/**
 * The bars of a piece (d120): a pick-up (`pickup` ticks, 0 for none) is a short bar 0, then full bars; the last ends at
 * `endTick`, short by the pick-up's length when there is one (the parser holds each voice to that). Each bar is as long as the
 * meter it starts in (core_09.AC78); the parser holds every change to a bar line.
 */
function barSpans(pickup: number, meterMap: readonly MeterChange[], barCount: number, endTick: number): BarSpan[] {
  const bars: BarSpan[] = [];
  let tick = 0;
  for (let index = 0; index < barCount; index++) {
    const meter = [...meterMap].reverse().find((m) => m.tick <= tick) ?? meterMap[0]!;
    const length = index === 0 && pickup > 0 ? pickup : ticksPerBar(meter);
    const end = index === barCount - 1 ? endTick : tick + length;
    bars.push({ index, startTick: tick, endTick: end });
    tick = end;
  }
  return bars;
}

/**
 * Each phrase's bars must fit the piece, and phrases may nest but not cross (a part is a section of the piece). Bars are
 * numbered as printed: from `firstPrinted` (0 with a pick-up, else 1).
 */
function checkPhrases(phrases: PieceMeta['phrases'], barCount: number, firstPrinted: number, metaFile: string, error: (file: string, message: string) => void): void {
  const lastPrinted = barCount - 1 + firstPrinted;
  for (const phrase of phrases) {
    const [first, last] = phrase.bars;
    if (first > last || first < firstPrinted || last > lastPrinted) {
      error(metaFile, `phrase "${phrase.name}": bars ${first} to ${last} do not fit a piece of ${firstPrinted === 0 ? `bars 0 to ${lastPrinted} (bar 0 is the pick-up)` : `${barCount} bars`}`);
    }
  }
  const parts = phrases.map((p) => ({ name: p.name, startBar: p.bars[0] - firstPrinted, endBar: p.bars[1] - firstPrinted }));
  for (const [a, b] of crossingParts(parts)) {
    error(metaFile, `phrases "${a.name}" and "${b.name}" cross; parts may nest but not cross`);
  }
}

const printedSpan = ([first, last]: readonly [number, number], firstPrinted: number) => ({ startBar: first - firstPrinted, endBar: last - firstPrinted });

/** The meta's pairs as the chart keeps them, 0-based (core_18 rule 5); none written, no field. */
const pairsField = (pairs: PieceMeta['pairs'], firstPrinted: number): Pick<Chart, 'pairs'> =>
  pairs ? { pairs: pairs.map((p) => ({ question: printedSpan(p.question, firstPrinted), answer: printedSpan(p.answer, firstPrinted) })) } : {};

/** The meta's pair override (core_18 rule 5, AC5): each half inside the piece, the question before its answer. */
function checkPairs(pairs: PieceMeta['pairs'], barCount: number, firstPrinted: number, metaFile: string, error: (file: string, message: string) => void): void {
  const lastPrinted = barCount - 1 + firstPrinted;
  const fits = ([first, last]: readonly [number, number]) => first <= last && first >= firstPrinted && last <= lastPrinted;
  const seen = new Set<string>();
  (pairs ?? []).forEach(({ question, answer }, i) => {
    const key = `${question.join('-')}+${answer.join('-')}`;
    if (seen.has(key)) error(metaFile, `pair ${i + 1}: listed twice`);
    seen.add(key);
    if (!fits(question) || !fits(answer)) error(metaFile, `pair ${i + 1}: bars ${question.join(' to ')} and ${answer.join(' to ')} do not fit a piece of ${firstPrinted === 0 ? `bars 0 to ${lastPrinted}` : `${barCount} bars`}`);
    else if (question[1] >= answer[0]) error(metaFile, `pair ${i + 1}: the question (bars ${question.join(' to ')}) must end before its answer (bars ${answer.join(' to ')}) begins`);
  });
}

const chordsField = (chords: PieceMeta['chords']): Pick<Chart, 'chords'> => (chords === undefined ? {} : { chords });

/** The song's written chords (ft_1_81 rule 7): a bar of them for every whole bar, each one a chord the band can play. */
function checkChords(chords: PieceMeta['chords'], key: BackingKey, meterMap: readonly MeterChange[], wholeBars: number, metaFile: string, error: (file: string, message: string) => void): void {
  if (chords === undefined) return;
  if (meterMap.length > 1) return error(metaFile, 'chords: a piece whose meter changes has no backing track, so it takes no chords');
  const bars = chords.split('|');
  if (bars.length !== wholeBars) error(metaFile, `chords: ${bars.length} bars of chords for ${wholeBars} whole bars of music`);
  const beats = pulsesPerBar(meterMap[0]!);
  bars.forEach((bar, i) => {
    if (bar.trim() === '%' ? i === 0 : !writtenBars(key, bar, beats)) error(metaFile, `chords: bar ${i + 1} ("${bar.trim()}") is not one to ${beats} chords the band knows that fill ${beats} beats`);
  });
}

interface ResolvedVoice {
  voice: AbcVoice;
  trackIndex: number;
  track: Chart['tracks'][number];
}

function resolveVoices(
  voices: AbcVoice[],
  meta: PieceMeta,
  abcFile: string,
  metaFile: string,
  error: (file: string, message: string, line?: number) => void,
): ResolvedVoice[] | null {
  if (voices.length === 0) {
    error(abcFile, 'the piece has no music');
    return null;
  }
  let named = voices;
  if (voices.length === 1 && voices[0]!.id === '') {
    if (meta.hands.length !== 1) {
      error(abcFile, `a piece without V: lines is for one hand, but ${metaFile} lists hands ${meta.hands.join(' and ')}; add V:RH and V:LH lines`);
      return null;
    }
    named = [{ ...voices[0]!, id: meta.hands[0]! }];
  }

  const out: ResolvedVoice[] = [];
  named.forEach((voice, trackIndex) => {
    if (!(VOICE_IDS as readonly string[]).includes(voice.id)) {
      error(abcFile, `voice "${voice.id}" is not supported (use RH, LH or ACC)`, voice.line);
      return;
    }
    const isPlayed = (meta.hands as string[]).includes(voice.id);
    const hand = voice.id === 'ACC' ? null : (voice.id as 'RH' | 'LH');
    out.push({
      voice,
      trackIndex,
      track: {
        id: voice.id.toLowerCase(),
        role: isPlayed ? 'play' : 'accompaniment',
        hand,
        clef: voice.clef ?? (voice.id === 'LH' ? 'bass' : 'treble'),
      },
    });
  });
  for (const hand of meta.hands) {
    if (!named.some((v) => v.id === hand)) error(metaFile, `hands lists ${hand}, but the piece has no V:${hand} voice`);
  }
  return out;
}

/** The tempos the Q: lines write, the header's first. */
const writtenTempos = (parsed: ParsedAbc): Chart['tempoMap'] => [{ tick: 0, bpm: parsed.bpm ?? DEFAULT_BPM }, ...(parsed.tempoChanges ?? []).map(({ tick, bpm }) => ({ tick, bpm }))];

/** The words of the Q: lines (core_09.AC88), where they stand. */
const tempoWords = (parsed: ParsedAbc): { tick: number; text: string }[] =>
  [{ tick: 0, text: parsed.tempoWord }, ...(parsed.tempoChanges ?? [])].flatMap(({ tick, text }) => (text === undefined ? [] : [{ tick, text }]));

/**
 * Grace notes (core_09.AC31, d121), each on the start of its main note in the voice's track, a group in its written order
 * (core_09.AC60), which the stable sort leaves alone; and ornament signs (core_09.AC60, d306) on the start of their note;
 * and the directions along each staff, the hairpins and words (core_09.AC86, AC88), with the words of the Q: lines (`tempos`).
 */
function marksOf(voices: readonly { voice: AbcVoice; track: Chart['tracks'][number] }[], tempos: readonly { tick: number; text: string }[]): Pick<Chart, 'graces' | 'ornaments' | 'directions'> {
  const pitch = (n: { midi: number; spelling: Spelling }) => ({ midi: n.midi, spelling: n.spelling });
  const graces = voices
    .flatMap(({ voice, track }) =>
      voice.items.flatMap((item) =>
        item.kind === 'notes' && item.graces ? item.graces.map((g) => ({ track: track.id, voice: item.voice ?? 1, tick: item.tick, pitch: pitch(g.note), slash: g.slash })) : [],
      ),
    )
    .sort((a, b) => a.tick - b.tick);
  const ornaments = voices
    .flatMap(({ voice, track }) =>
      voice.items.flatMap((item) => {
        const o = item.kind === 'notes' ? item.ornament : undefined;
        if (!o) return [];
        return [{ track: track.id, voice: item.voice ?? 1, tick: item.tick, kind: o.kind, ...(o.upper ? { upper: pitch(o.upper) } : {}), ...(o.lower ? { lower: pitch(o.lower) } : {}) }];
      }),
    )
    .sort((a, b) => a.tick - b.tick);
  const directions = [
    ...tempos.map(({ tick, text }) => ({ track: voices[0]!.track.id, kind: 'words' as const, text, startTick: tick, endTick: tick })),
    ...voices.flatMap(({ voice, track }) => voice.directions.map((d) => ({ track: track.id, ...d }))),
  ].sort((a, b) => a.startTick - b.startTick);
  // absent when there are none, as the chart format says
  return { ...(directions.length > 0 ? { directions } : {}), ...(graces.length > 0 ? { graces } : {}), ...(ornaments.length > 0 ? { ornaments } : {}) };
}

/** A swing piece's chart field (core_09.AC80): absent when the piece is even. */
function swingField(parsed: { swing?: true }): { swing?: true } {
  return parsed.swing ? { swing: true } : {};
}
