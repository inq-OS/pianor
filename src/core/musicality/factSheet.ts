/**
 * The facts of a passage as text (core_25 rule 6): bar by bar the chord, each note of the tune with its place and length, what it
 * does against the chord and what it rubs against, so a reviewer judges music and never works out an interval. Pure.
 */
import { printedBar } from '../chart/shortBars.ts';
import { nameOf, sameChord, type Read } from './findings.ts';
import { homeClasses, romanOf } from './harmony.ts';
import { barStart, pitchClass, type Heard } from './sounding.ts';
import type { TuneNote } from './tune.ts';

const DEGREE = ['1', 'b2', '2', 'b3', '3', '4', '#4', '5', 'b6', '6', 'b7', '7'] as const;
const ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
/** A note over a chord's root, as musicians count colours. */
const COLOUR = ['1', 'b9', '9', '#9', '3', '11', '#11', '5', 'b13', '13', 'b7', 'maj7'] as const;
const INTERVALS = ['8ve', 'm2', 'M2', 'm3', 'M3', '4th', 'tritone', '5th', 'm6', 'M6', 'm7', 'M7'] as const;
const ROLE_SAYS: Readonly<Record<Exclude<TuneNote['role'], 'chord' | 'colour'>, string>> = {
  passing: '*passing', neighbour: '*neighbour', held: '*held, then steps', 'leapt-to': '*leapt to, then steps',
  escape: '*stepped to, then leaps', repeated: '*sounds again', hanging: '*no step in or out',
};

/** How to read a fact sheet, once for all of them. */
export const FACTS_LEGEND = `Each bar: the chords (a "?" marks one guessed from the tune alone), then the tune: beat, note (degree of the key), length in beats, move from the note before (+ up, - down, = same). A * marks a note outside its chord, with how it is reached and left and the notes sounding under it; a "colour" (the ninth, the thirteenth) is outside too, but the style lets it stay. Then what lies under it: beat, notes, length in beats ("held" for what sounds on from the bar before, with what is left of it).`;

/** The facts of every bar, or of the bars `from` to `to` (0-based), read in their place in the whole. */
export function factSheet(read: Read, from = 0, to = read.chart.bars.length - 1): string {
  const { chart } = read;
  const key = chart.keyMap[0]!;
  const meter = chart.meterMap[0]!;
  const head = `${chart.bars.length} bars, ${meter.num}/${meter.den}, ${ROOTS[homeClasses(chart, 0).tonic]!} ${key.mode} by its signature${read.harmony.some((h) => h.given) ? ', the chords as written with it' : ''}`;
  return [head, ...chart.bars.slice(from, to + 1).map((b) => barLine(read, b.index))].join('\n');
}

function barLine(read: Read, bar: number): string {
  const { chart } = read;
  const start = barStart(chart, bar);
  const pulses = read.harmony.filter((h) => h.pulse.bar === bar);
  const long = pulses[0]!.pulse.length;
  const beat = (tick: number) => round((tick - start) / long + 1);
  const chords = pulses.flatMap((h, i) => {
    if (!h.chord || (i > 0 && sameChord(h, pulses[i - 1]))) return [];
    return [`${i === 0 ? '' : `beat ${h.pulse.place + 1} `}${ROOTS[h.chord.root]!}${h.chord.quality} ${romanOf(chart, h.pulse.tick, h.chord)}${h.heard ? '' : '?'}`];
  });
  const tune = read.tune.filter((t) => t.note.bar === bar);
  const first = chart.bars[bar]!.startTick;
  const mine = new Set(read.sounding.tune);
  const lasting = read.sounding.tune.filter((n) => n.tick < first && n.end > first).map((n) => `held ${withDegree(read, n)} ${round((n.end - first) / long)}`);
  const line = [...lasting, ...tune.map((t) => tuneText(read, t, beat(t.note.tick), long))].join(', ');
  const under = new Map<string, Heard[]>();
  for (const n of read.sounding.notes) {
    const held = n.tick < first && n.end > first;
    if (mine.has(n) || (n.bar !== bar && !held)) continue;
    const key = `${held ? 'held' : beat(n.tick)}|${round((n.end - Math.max(first, n.tick)) / long)}`;
    under.set(key, [...(under.get(key) ?? []), n]);
  }
  const lies = [...under].map(([key, notes]) => `${key.split('|')[0]} ${notes.map(nameOf).join('+')} ${key.split('|')[1]}`);
  return `bar ${printedBar(chart, bar)} [${chords.join('; ')}] ${line || '(no tune)'}${lies.length > 0 ? `\n    under: ${lies.join(', ')}` : ''}`;
}

function tuneText(read: Read, t: TuneNote, beat: number, long: number): string {
  const { note, from, role } = t;
  const move = from === null ? '' : from === 0 ? ' =' : ` ${from > 0 ? '+' : '-'}${INTERVALS[Math.abs(from) % 12]!}${Math.abs(from) > 12 ? ' and an 8ve' : ''}`;
  const does = role === 'chord' ? '' : role === 'colour' ? ` colour ${COLOUR[pitchClass(note.midi - t.harmony.chord!.root)]!}` : ` ${ROLE_SAYS[role]}${underOf(read, note)}`;
  return `${beat} ${withDegree(read, note)} ${round((note.end - note.tick) / long)}${move}${does}`;
}

const withDegree = (read: Read, note: Heard) => `${nameOf(note)}(${DEGREE[pitchClass(note.midi - homeClasses(read.chart, note.tick).tonic)]!})`;

/** The notes sounding under a tune note when it starts, each with its interval. */
function underOf(read: Read, note: Heard): string {
  const under = read.sounding.notes.filter((o) => o !== note && o.tick <= note.tick && o.end > note.tick && o.midi < note.midi);
  return under.length === 0 ? '' : ` over ${under.map((o) => `${nameOf(o)} ${INTERVALS[pitchClass(note.midi - o.midi)]!}`).join(' ')}`;
}

const round = (x: number) => Math.round(x * 100) / 100;
