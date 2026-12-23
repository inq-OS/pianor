/**
 * `mode` (core_19 rule 3): the phrase on its own home note in another colour, a major tune turned minor or a minor one major.
 * The colours are the seven modes in a row, each one lowered note darker than the one before it, so a colour is a number: how
 * many flats its signature has more than the major's on the same home note. Pure.
 */
import type { Chart, ChartNote } from '../chart';
import { keyAlters, keyAt, tonicStep } from '../chart/key.ts';
import { isBlackKey, spellingToMidi, STEPS, type Spelling } from '../chart/pitch.ts';
import { NOTE_TICKS } from '../chart/time.ts';
import type { Change, KnownPhrase, Refusal } from './contract.ts';
import { notesIn } from './gate.ts';
import { inKeyOf } from './move.ts';
import { handFor, rebuilt, refuse, tracksOf, type Changed } from './parts.ts';

/** The modes by their colour, brightest first. */
export const MODE_COLOURS = { lydian: -1, major: 0, mixolydian: 1, dorian: 2, minor: 3, phrygian: 4, locrian: 5 } as const;
/** The colours a phrase can be turned to: those a chart's key can name. */
export const MODE_ARGS: readonly number[] = [MODE_COLOURS.major, MODE_COLOURS.minor];
/** The furthest signature a key takes. */
const MOST_SIGNS = 7;
/** Degrees over the home note, in letters. */
const [THIRD, SIXTH, SEVENTH] = [2, 5, 6];

export function mode(change: Extract<Change, { kind: 'mode' }>, phrase: KnownPhrase): Changed | Refusal {
  if (!MODE_ARGS.includes(change.arg)) return refuse('bad-argument', `mode takes the colour of a key a chart can name (major ${MODE_COLOURS.major}, minor ${MODE_COLOURS.minor}), not ${String(change.arg)}`);
  const { chart, bars } = phrase;
  const start = chart.bars[bars.from]!.startTick, end = chart.bars[bars.to]!.endTick;
  if (chart.keyMap.some((k) => k.tick > start && k.tick < end)) return refuse('nothing-to-change', 'the phrase changes its key itself');
  const key = keyAt(chart.keyMap, start), now = MODE_COLOURS[key.mode];
  if (now === change.arg) return refuse('bad-argument', `the phrase is in ${key.mode} already`);
  const fifths = key.fifths - (change.arg - now);
  if (Math.abs(fifths) > MOST_SIGNS) return refuse('bad-argument', `its signature would have ${Math.abs(fifths)} sharps or flats`);
  const from = keyAlters(key.fifths), to = keyAlters(fifths), home = STEPS.indexOf(tonicStep(key.fifths, key.mode));
  const degree = (s: Spelling) => (STEPS.indexOf(s.step) - home + 7) % 7;
  const darker = change.arg > now, notes = notesIn(phrase);
  // a note the two colours write differently must be the key's own, or its colour is lent already; a minor tune may raise its
  // sixth and seventh, but with its third raised it sounds major where it stands
  const lent = notes.find((n) => from[n.spelling.step] !== to[n.spelling.step] && n.spelling.alter !== from[n.spelling.step] && (darker || degree(n.spelling) === THIRD || n.spelling.alter !== to[n.spelling.step]));
  if (lent) return refuse('nothing-to-change', `bar ${lent.bar + 1}: a note has another colour than its key's already`);
  const hand = handFor({ kind: 'key', arg: 0 }, phrase), tune = tracksOf(chart, hand);
  if (!notes.some((n) => tune.has(n.track) && degree(n.spelling) === THIRD)) return refuse('nothing-to-change', 'the tune has no third, and it alone tells major from minor');
  if (darker && restsOnThird(notes, degree)) return refuse('nothing-to-change', 'the tune alone comes to rest on its third, which would sound as home once lowered');
  const lines = linesOf(chart, notes);
  if (homeless(chart, notes, degree)) return refuse('nothing-to-change', 'the home note is hardly heard, so the lowered third would sound as home');
  if (!darker && [...lines].some(([track, line]) => !tune.has(track.split('#')[0]!) && line.some((n, i) => i > 0 && degree(line[i - 1]!.spelling) === SEVENTH && line[i - 1]!.spelling.alter === from[line[i - 1]!.spelling.step] && degree(n.spelling) === THIRD))) {
    return refuse('nothing-to-change', 'the bass goes home to the third: the phrase is major already');
  }
  const raised = darker ? raisedIn([...lines.values()], new Set(notes), degree) : new Set<ChartNote>();
  if (!raised) return refuse('nothing-to-change', 'the line would leap from its low sixth to its high seventh');
  const turned = (s: Spelling): Spelling => ({ ...s, alter: from[s.step] === to[s.step] ? s.alter : to[s.step] });
  const moves = new Map(notes.flatMap((n) => { const spelling = raised.has(n) ? n.spelling : turned(n.spelling); return spelling.alter === n.spelling.alter ? [] : [[n, spelling] as const]; }));
  const clash = clashes(notes, moves, degree);
  if (clash) return refuse('nothing-to-change', `bar ${clash.at.bar + 1}: ${clash.why}`);
  const lost = darker ? undefined : [...lines].filter(([track]) => tune.has(track.split('#')[0]!)).flatMap(([, line]) => line.filter((n, i) => moves.has(n) && degree(n.spelling) === SEVENTH && n.dur >= NOTE_TICKS.half && line[i + 1] !== undefined && degree(line[i + 1]!.spelling) !== 0))[0];
  if (lost) return refuse('nothing-to-change', `bar ${lost.bar + 1}: a long high seventh that does not lead home`);
  const signs = signsIn(chart, notes), strange = signs.find((p) => degree(p.spelling) !== THIRD && !p.on.some((n) => moves.has(n)) && turned(p.spelling).alter !== p.spelling.alter);
  if (strange) return refuse('nothing-to-change', 'a grace note or ornament on a note that stays has a sixth or seventh, high or low as no line tells');
  const made = rebuilt(chart, moves, { move: ({ spelling }) => turned(spelling), fingers: ![...moves].some(([n, s]) => (n.finger === 1 || n.finger === 5) && isBlackKey(spellingToMidi(s))) });
  const third = (p: PitchOf): PitchOf => { const spelling = degree(p.spelling) === THIRD ? turned(p.spelling) : p.spelling; return { spelling, midi: spellingToMidi(spelling) }; };
  const here = (at: { readonly tick: number }) => at.tick >= start && at.tick < end;
  const graces = made.chart.graces?.map((g) => (here(g) ? { ...g, pitch: third(g.pitch) } : g));
  const ornaments = made.chart.ornaments?.map((o) => (here(o) ? { ...o, ...(o.upper ? { upper: third(o.upper) } : {}), ...(o.lower ? { lower: third(o.lower) } : {}) } : o));
  const whole = { ...made.chart, ...(graces ? { graces } : {}), ...(ornaments ? { ornaments } : {}) };
  return inKeyOf(phrase, { hand, ...made, chart: whole }, fifths, change.arg === MODE_COLOURS.minor ? 'minor' : 'major');
}

/** A pitch of a grace note or an ornament. */
interface PitchOf { spelling: Spelling; midi: number }

/** The pitches of the phrase's graces and ornaments, each with the notes it stands on. */
function signsIn(chart: Chart, notes: readonly ChartNote[]): { readonly spelling: Spelling; readonly on: readonly ChartNote[] }[] {
  const on = (at: { readonly track: string; readonly tick: number }) => notes.filter((n) => n.track === at.track && n.tick === at.tick);
  return [
    ...(chart.graces ?? []).map((g) => ({ spelling: g.pitch.spelling, on: on(g) })),
    ...(chart.ornaments ?? []).flatMap((o) => [o.upper, o.lower].flatMap((p) => (p ? [{ spelling: p.spelling, on: on(o) }] : []))),
  ].filter((p) => p.on.length > 0);
}

/** The phrase's voices, each in time order and with the bar after it, for its last note is read by what follows; a voice in chords is as many lines as its widest chord has notes, counted from the top. */
function linesOf(chart: Chart, notes: readonly ChartNote[]): Map<string, ChartNote[]> {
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
function homeless(chart: Chart, notes: readonly ChartNote[], degree: (s: Spelling) => number): boolean {
  const homes = notes.filter((n) => degree(n.spelling) === 0);
  if (homes.length !== 1) return homes.length === 0;
  const ticks = notes.map((n) => n.tick), home = homes[0]!;
  return home.dur <= chart.ppq && home.tick !== Math.min(...ticks) && home.tick !== Math.max(...ticks);
}

/** A tune with nothing under it that ends on its third, with no home note in its last bar. */
function restsOnThird(notes: readonly ChartNote[], degree: (s: Spelling) => number): boolean {
  const alone = new Set(notes.map((n) => n.track)).size === 1 && new Set(notes.map((n) => n.tick)).size === notes.length;
  const last = notes.reduce((a, b) => (b.tick > a.tick ? b : a));
  return alone && degree(last.spelling) === THIRD && !notes.some((n) => n.bar === last.bar && degree(n.spelling) === 0);
}

/**
 * The sixths and sevenths a tune turned minor keeps as they were. A seventh leads up to the home note and stays high, but where
 * the line walks down through it to the sixth; a sixth stays high where it climbs into a high seventh. Null where a line would then
 * step from a low sixth to a high seventh.
 */
function raisedIn(lines: readonly (readonly ChartNote[])[], phrase: ReadonlySet<ChartNote>, degree: (s: Spelling) => number): Set<ChartNote> | null {
  const raised = new Set<ChartNote>();
  for (const line of lines) {
    // a key struck again is one note of the line
    const runs = line.reduce<ChartNote[][]>((all, n) => { const last = all.at(-1); if (last?.[0]!.midi === n.midi) last.push(n); else all.push([n]); return all; }, []);
    const at = (i: number) => (runs[i] ? degree(runs[i][0]!.spelling) : -1);
    const move = (i: number) => (runs[i] && runs[i - 1] ? runs[i][0]!.midi - runs[i - 1]![0]!.midi : 0);
    const down = (i: number) => move(i) < 0 && move(i) >= -2;
    const high = new Set<number>();
    for (let i = runs.length - 1; i >= 0; i--) {
      if (at(i) === SEVENTH && !(at(i + 1) === SIXTH && down(i + 1) && (!high.has(i + 1) || (at(i - 1) === 0 && down(i))))) high.add(i);
      if (at(i) === SIXTH && at(i + 1) === SEVENTH && move(i + 1) > 0 && move(i + 1) <= 2 && high.has(i + 1) && !(at(i - 1) === SEVENTH && down(i) && at(i - 2) === 0 && down(i - 1))) high.add(i);
    }
    for (const i of high) for (const n of runs[i]!) raised.add(n);
  }
  const between = (d: number) => d === SIXTH || d === SEVENTH;
  const gap = lines.some((line) => line.some((n, i) => {
    const before = line[i - 1];
    if (!before || !phrase.has(n) || !phrase.has(before) || Math.abs(n.midi - before.midi) > 2) return false;
    const [a, b] = [degree(before.spelling), degree(n.spelling)];
    return a !== b && between(a) && between(b) && raised.has(before) !== raised.has(n);
  }));
  return gap ? null : raised;
}

/** The first two notes that sound together and would not: one letter high and low at once, a high sixth on the low third, or a semitone (or a major seventh) the phrase did not have. */
function clashes(notes: readonly ChartNote[], moves: ReadonlyMap<ChartNote, Spelling>, degree: (s: Spelling) => number): { at: ChartNote; why: string } | null {
  const now = (n: ChartNote) => moves.get(n) ?? n.spelling, apart = (a: number, b: number) => ((a - b) % 12 + 12) % 12, grinds = (d: number) => d === 1 || d === 11;
  for (const a of notes) {
    for (const b of notes) {
      if (a === b || a.tick >= b.tick + b.dur || b.tick >= a.tick + a.dur) continue;
      const midi = (n: ChartNote) => spellingToMidi(now(n)), away = apart(midi(a), midi(b));
      if (a.spelling.step === b.spelling.step && now(a).alter !== now(b).alter) return { at: a, why: 'one note would be high and low at once' };
      if (grinds(away) && !grinds(apart(a.midi, b.midi))) return { at: a, why: 'two notes a semitone apart' };
      if (degree(a.spelling) === SIXTH && degree(b.spelling) === THIRD && away === 6 && apart(a.midi, b.midi) !== 6) return { at: a, why: 'a high sixth over the low third' };
    }
  }
  return null;
}
