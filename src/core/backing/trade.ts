/**
 * Trading bars (ft_1_81 slice 2): over a backing the game plays four bars, the player answers with four, and so on round the
 * form. The game's bars are a song's own tune where one lies over the form, else a phrase made over the chords (`phrase.ts`),
 * which takes up the rhythm the player's last answer began with. What the player plays in their bars is written down as it
 * was played and judged by nobody. Pure: the player of the backing asks bar by bar what to play (`notesAt`), and the screen what to show.
 */
import type { Chart } from '../chart/schema.ts';
import { keyAlters } from '../chart/key.ts';
import { STEPS, STEP_SEMITONES, pitchClass, type Spelling } from '../chart/pitch.ts';
import { swungTick, unswungTick } from '../chart/swing.ts';
import { PPQ, isCompound, msPerBeat, pulseTicks, pulsesPerBar, ticksPerBar } from '../chart/time.ts';
import { toChart } from '../editor/chart.ts';
import { spellKey } from '../editor/playEntry.ts';
import { KEY_HIGH, KEY_LOW, emptyPiece, type EditorPiece } from '../editor/model.ts';
import { TAKE_GRID_TICKS, writeTake, type TakeGrid, type TakeKey } from '../editor/recordTake.ts';
import { Random } from '../random.ts';
import type { Length } from '../templates/index.ts';
import { chordInKey, type DegreeChord } from './degree.ts';
import { canSwing } from './feel.ts';
import { chordSpellings } from './fittingNotes.ts';
import { TRADE_BARS, chordAtTick, makePhrase, tradeCells, type PhraseContent } from './phrase.ts';
import { tuneShift, type BackingTune, type Lead, type LeadNote, type Round } from './round.ts';
import { makeRiffs } from '../solo/riffTrade.ts';
import { SAX_RANGE, canSolo, oneAtATime, soloChords, speak, spokenBar, type Spoken } from '../solo/saxLead.ts';
import type { SoloChord } from '../solo/solo.ts';
import { chordHints, hintsFrom } from './chordHints.ts';
import { chordsShape, playedBars, type BackingTrack, type PlayedBar } from './track.ts';

/** The game's own voice over the band. `AX-3 provisional:` */
const VELOCITY = 88;
/** The shortest step a line of the trade is written in; an answer's keys stand on a grid of their own before that. */
const LINE_GRID: TakeGrid = 'sixteenth';
const LINE_STEP = TAKE_GRID_TICKS[LINE_GRID];
/** Under this key (the G below middle C) an answer needs the left hand's staff too. */
const ONE_STAFF_LOW = 55;
/** A rhythm of the player's the game can take up: notes enough to know it again, few enough to sing. */
const TAKEN_UP = { least: 2, most: 8 } as const;

/** `AX-3 provisional:` where its riffs lie: middle C to the E at the top of the treble staff, so that they are read without ledger lines over it. */
const RIFF_RANGE = { low: 60, high: 76 } as const;
/** How many riffs of its last turns a new one does not take the rhythm of. */
const REMEMBERS = 4;

/** Four bars of one side. */
export interface TradeTurn {
  readonly who: 'game' | 'player';
  /** Its first bar, counted from the start of the play. */
  readonly from: number;
  /** That bar's place in the form. */
  readonly place: number;
  /** The chord the turn after it begins on. */
  readonly then: DegreeChord;
  readonly track: BackingTrack;
  readonly bars: readonly PlayedBar[];
  /** The game's notes, in ticks from the turn's start. */
  readonly notes: readonly TakeKey[];
}

/** A key the player pressed, in bars from the start of the play; `up` null while it is held. */
interface Pressed {
  readonly midi: number;
  readonly down: number;
  readonly up: number | null;
}

export interface TradeNow {
  /** Whose bars sound now; null before the first. */
  readonly turn: TradeTurn['who'] | null;
  /** The bar of that turn, 0 to 3: its last one also when the next turn is late, so a screen never looks for a fifth. */
  readonly bar: number | null;
  /** The game's last four bars and the player's last four: the one line answers the other. */
  readonly game: TradeTurn | null;
  readonly player: TradeTurn | null;
  /** The bar before the player's: the pulses left of it and the chord the player begins on; else null. */
  readonly countIn: { readonly left: number; readonly chord: DegreeChord } | null;
}

/** Whether a track's meter has rhythms to trade in. */
export const canTrade = (track: BackingTrack, content: PhraseContent): boolean => tradeCells(content.cells, track.meter).length > 0;

const swings = (track: BackingTrack) => track.swing && canSwing(track);

/** In a major key the notes from outside it: a raised first and fourth, a lowered third, sixth and seventh, as letters over the home note. */
const OUTSIDE: Readonly<Record<number, number>> = { 1: 0, 3: 2, 6: 3, 8: 5, 10: 6 };
function outsider(track: BackingTrack, midi: number): Pick<Spelling, 'step' | 'alter'> | undefined {
  const { root, tones } = chordInKey(track, { degree: 1, alter: 0, suffix: '' });
  const letter = track.mode === 'major' ? OUTSIDE[pitchClass(midi - tones[0]!)] : undefined;
  if (letter === undefined) return undefined;
  const step = STEPS[(STEPS.indexOf(root.step) + letter) % 7]!;
  const off = pitchClass(midi - STEP_SEMITONES[step]);
  const alter = off > 6 ? off - 12 : off;
  return Math.abs(alter) < 2 ? { step, alter } : undefined;
}

/** A key as written over a chord: the chord's own letter, else the scale's, else one of the track's other chords (a blues has its B flat all through), else as notes from outside a key are used to be. */
export function spellOver(track: BackingTrack, chord: DegreeChord, midi: number): Spelling {
  const signature = keyAlters(track.fifths);
  const own = chordSpellings(track, chord);
  const others = playedBars(track).flatMap((b) => b.chords.flatMap((c) => chordSpellings(track, c.chord)));
  const scale = STEPS.map((step) => ({ step, alter: signature[step] }));
  const found = [...own, ...scale, ...others].find((s) => Math.abs(s.alter) < 2 && pitchClass(STEP_SEMITONES[s.step] + s.alter) === pitchClass(midi))
    ?? outsider(track, midi);
  if (!found) return spellKey(track, midi);
  return { ...found, octave: Math.round((midi - found.alter - STEP_SEMITONES[found.step]) / 12) - 1 };
}

/** Four empty bars in the track's key and meter. */
function pageOf(track: BackingTrack, hands: 'RH' | 'both'): EditorPiece {
  const { num, den } = track.meter;
  const piece = emptyPiece({ title: '', hands, beats: num as EditorPiece['beats'], ...(den === 4 ? {} : { unit: den as 2 | 8 }), bars: TRADE_BARS });
  return { ...piece, bars: TRADE_BARS, fifths: track.fifths, mode: track.mode };
}

/** A line of the trade before anybody has played it. */
export const blankLine = (track: BackingTrack): Chart => toChart(pageOf(track, 'RH'), { id: 'trade-blank' });

/** Four bars of the player's from bar `from` of the play, nothing played yet: what lies ahead of them. */
export function emptyTurn(track: BackingTrack, from: number, place: number): TradeTurn {
  const all = playedBars(track);
  const bars = Array.from({ length: TRADE_BARS }, (_, i) => all[(place + i) % all.length]!);
  return { who: 'player', from, place, track, bars, notes: [], then: all[(place + TRADE_BARS) % all.length]!.chords[0]!.chord };
}

/** The chords of `ticks` from `from` on, round the form of `whole` ticks, counted from 0. */
function chordsFrom(chords: readonly SoloChord[], from: number, ticks: number, whole: number): SoloChord[] {
  return Array.from({ length: Math.ceil((from + ticks) / whole) }, (_, lap) => chords.map((c) => ({ ...c, tick: c.tick + lap * whole - from }))).flat()
    .filter((c) => c.tick + c.ticks > 0 && c.tick < ticks);
}

export class Trade implements Lead {
  private turns: TradeTurn[] = [];
  private keys: Pressed[] = [];
  /** The bar of the form and the track the bar after the last one asked for should have. */
  private next: { bar: number; place: number; shape: string } | null = null;
  /** Whether each bar of the play is heard swung: a switch may be pressed in the middle of a turn. */
  private readonly swung = new Map<number, boolean>();
  /** The game's bars as a saxophone says them, once for each turn. */
  private readonly spoken = new WeakMap<TradeTurn, readonly Spoken[] | null>();
  /** The rhythms of its last riffs, and whether its last turn was one: the next then takes up the player's rhythm. */
  private riffs: readonly string[] = [];
  private riffed = false;
  /** With a tune: the game plays it only every other turn, and answers the player in the ones between (ft_1_93). */
  alternates = false;
  /** The game's turns since the trade began. */
  private told = 0;
  /** The player's bars that come next, kept so that they are written once. */
  private coming: TradeTurn | null = null;
  private readonly drawn = new Map<TradeTurn, { keys: string; chart: Chart }>();

  /** `grid` is the shortest note an answer is written in; `tune` the song's own, which the game plays in its bars; `blown`, a saxophone says them. */
  constructor(private readonly content: PhraseContent, private readonly seed: string, private readonly grid: TakeGrid, public tune: BackingTune | null = null, public blown = false) {}

  /** What the game plays in bar `bar` of the play, which is bar `place` of the round: asked once for each bar, in order. */
  notesAt(bar: number, place: number, round: Round): readonly LeadNote[] {
    const { track } = round;
    const shape = chordsShape(track);
    let turn = this.turns.at(-1);
    // other chords or a jump: what was begun fits no more, and the game begins again
    const broken = !turn || this.next?.bar !== bar || this.next.place !== place || this.next.shape !== shape;
    if (broken) {
      this.riffed = false;
      this.told = 0;
    }
    if (broken || bar >= turn!.from + TRADE_BARS) {
      turn = this.begin(broken || turn!.who === 'player' ? 'game' : 'player', bar, place, track);
      this.turns = [...this.turns.slice(-3), turn];
      const first = this.turns[0]!.from - 1;
      this.keys = this.keys.filter((k) => k.down >= first);
      for (const old of this.swung.keys()) if (old < first) this.swung.delete(old);
    }
    this.swung.set(bar, swings(track));
    this.next = { bar: bar + 1, place: (place + 1) % round.bars, shape };
    const full = ticksPerBar(track.meter, PPQ);
    const start = (bar - turn!.from) * full;
    const msPerTick = msPerBeat(track.bpm) / PPQ;
    const said = this.blown && canSolo(track) ? this.said(turn!) : null;
    if (said) return spokenBar(said, start, full, msPerTick);
    const heard = (tick: number) => (swings(track) ? swungTick(tick) : tick);
    return turn!.notes.filter((n) => n.down >= start && n.down < start + full)
      .map((n) => ({ midi: n.midi, velocity: VELOCITY, startMs: (heard(n.down) - start) * msPerTick, endMs: (heard(n.up!) - start) * msPerTick }));
  }

  /** The turn on the saxophone, at the pitches the line shows; null where they lie outside its range, and the guitar or piano plays them. */
  private said(turn: TradeTurn): readonly Spoken[] | null {
    const known = this.spoken.get(turn);
    if (known !== undefined) return known;
    const reaches = turn.notes.every((n) => n.midi >= SAX_RANGE.low && n.midi <= SAX_RANGE.top);
    const spoken = !reaches ? null : speak(oneAtATime(turn.notes.map((n) => ({ midi: n.midi, tick: n.down, dur: n.up! - n.down }))), Random.derive(this.seed, `said-${turn.from}`));
    this.spoken.set(turn, spoken);
    return spoken;
  }

  private begin(who: TradeTurn['who'], from: number, place: number, track: BackingTrack): TradeTurn {
    const turn = { ...emptyTurn(track, from, place), who };
    if (who === 'player') return turn;
    const tells = !this.alternates || this.told++ % 2 === 0;
    return { ...turn, notes: (tells ? this.tuneOver(track, place, playedBars(track).length) : null) ?? this.phraseOver(track, turn.bars, place, from) };
  }

  /** The song's tune in the four bars from `place`, or null where it has none, rests, or has notes the line cannot show as they are heard: between the sixteenths (a triplet), or in this key past the ends of the keyboard. */
  private tuneOver(track: BackingTrack, place: number, bars: number): TakeKey[] | null {
    if (!this.tune) return null;
    const full = ticksPerBar(track.meter, PPQ);
    const shift = tuneShift(this.tune, track);
    const own = Array.from({ length: TRADE_BARS }, (_, i) => {
      const start = ((place + i) % bars) * full;
      return this.tune!.notes.filter((n) => n.tick >= start && n.tick < start + full)
        .map((n) => ({ midi: n.midi + shift, down: n.tick - start + i * full, up: Math.min(TRADE_BARS * full, n.end - start + i * full) }));
    }).flat();
    return own.length > 1 && own.every((n) => n.down % LINE_STEP === 0 && n.up % LINE_STEP === 0 && n.midi >= KEY_LOW && n.midi <= KEY_HIGH) ? own : null;
  }

  private phraseOver(track: BackingTrack, bars: readonly PlayedBar[], place: number, from: number): TakeKey[] {
    const takenUp = this.takenUp(track);
    const riffs = this.riffed && takenUp ? null : this.riffsOver(track, bars, place, from);
    this.riffed = riffs !== null;
    if (riffs) return riffs;
    const phrase = makePhrase(track, bars.map((b) => b.chords), this.content, Random.derive(this.seed, from), takenUp);
    return (phrase ?? []).map((n) => ({ midi: n.midi, down: n.tick, up: n.tick + n.dur }));
  }

  /** The saxophone's own bars: a riff the student reads, said over each chord; null where none fits, and a phrase is made. */
  private riffsOver(track: BackingTrack, bars: readonly PlayedBar[], place: number, from: number): TakeKey[] | null {
    if (!this.blown || !canSolo(track) || !this.content.riffs?.length) return null;
    const full = ticksPerBar(track.meter, PPQ);
    const letters = (n: { tick: number; midi: number }) => {
      const s = spellOver(track, chordAtTick(bars.map((b) => b.chords), track.meter, n.tick), n.midi);
      return s.octave * STEPS.length + STEPS.indexOf(s.step);
    };
    const made = makeRiffs({
      chords: chordsFrom(soloChords(track), place * full, TRADE_BARS * full, playedBars(track).length * full), cells: this.content.riffs, range: RIFF_RANGE,
      home: chordInKey(track, { degree: 1, alter: 0, suffix: '' }).tones[0]!, key: STEPS.map((step) => pitchClass(STEP_SEMITONES[step] + keyAlters(track.fifths)[step])), heard: this.riffs,
      reads: (notes) => notes.every((n, i) => i === 0 || Math.abs(letters(n) - letters(notes[i - 1]!)) <= this.content.widest),
    }, Random.derive(this.seed, `riff-${from}`));
    if (!made) return null;
    this.riffs = [made.rhythm, ...this.riffs].slice(0, REMEMBERS);
    return made.notes.map((n) => ({ midi: n.midi, down: n.tick, up: n.tick + n.dur }));
  }

  /** The rhythm of the first bar of the player's last answer, where it is one the game can play. */
  private takenUp(track: BackingTrack): Length[] | null {
    const last = this.turns.filter((t) => t.who === 'player').at(-1);
    if (!last || last.track.meter.num !== track.meter.num || last.track.meter.den !== track.meter.den) return null;
    const full = ticksPerBar(track.meter, PPQ);
    const chart = this.written(last);
    const starts = [...new Set(chart.notes.filter((n, i) => n.tick < full && !chart.notes.some((m, k) => k < i && m.tieNext && m.midi === n.midi && m.tick + m.dur === n.tick)).map((n) => n.tick))].sort((a, b) => a - b);
    if (starts.length < TAKEN_UP.least || starts.length > TAKEN_UP.most || starts.some((s) => s % (PPQ / 2) !== 0)) return null;
    // each note lasts to the next one: the beginnings are the rhythm
    const notes = starts.map((s, i) => ({ ticks: (starts[i + 1] ?? full) - s, rest: false }));
    return starts[0]! > 0 ? [{ ticks: starts[0]!, rest: true }, ...notes] : notes;
  }

  /** A key pressed and let go, at a moment in bars from the start of the play. */
  press(midi: number, at: number): void {
    this.release(midi, at);
    this.keys.push({ midi, down: at, up: null });
  }

  release(midi: number, at: number): void {
    this.keys = this.keys.map((k) => (k.midi === midi && k.up === null ? { ...k, up: Math.max(k.down, at) } : k));
  }

  /** What to show at a moment, in bars from the start of the play. */
  now(at: number): TradeNow {
    const begun = this.turns.filter((t) => t.from <= at);
    const turn = begun.at(-1) ?? null;
    const last = (who: TradeTurn['who']) => begun.filter((t) => t.who === who).at(-1) ?? null;
    const left = turn?.who === 'game' ? turn.from + TRADE_BARS - at : Infinity;
    const bar = turn && Math.min(TRADE_BARS - 1, Math.floor(at - turn.from));
    return { turn: turn?.who ?? null, bar, game: last('game'), player: last('player'), countIn: left <= 1 && turn ? { left: Math.max(1, Math.ceil(left * pulsesPerBar(turn.track.meter) - 1e-6)), chord: turn.then } : null };
  }

  /** The bar a turn ends at: a change of chords or a jump cuts it short. */
  private endOf(turn: TradeTurn): number {
    return Math.min(turn.from + TRADE_BARS, this.turns.find((t) => t.from > turn.from)?.from ?? Infinity);
  }

  /** A moment as written ticks from a turn's start: swung bars are written even. */
  tickOf(turn: TradeTurn, at: number): number {
    const heard = (at - turn.from) * ticksPerBar(turn.track.meter, PPQ);
    return this.swungAt(turn, at) ? unswungTick(heard) : heard;
  }

  /** The keys of an answer in written ticks from its start, up to the moment `at`. */
  private answer(turn: TradeTurn, at: number): TakeKey[] {
    const { track } = turn;
    const end = (this.endOf(turn) - turn.from) * ticksPerBar(track.meter, PPQ);
    const snap = (tick: number, grid: number) => Math.max(0, Math.round(tick / grid) * grid);
    const own = this.keys.map((k) => ({ midi: k.midi, down: this.tickOf(turn, k.down), up: this.tickOf(turn, k.up ?? at), grid: this.gridTicksAt(turn, k.down) }))
      .filter((k) => k.down >= -k.grid / 2 && k.down < end - k.grid / 2);
    const starts = own.map((k) => snap(k.down, k.grid)).sort((a, b) => a - b);
    const beat = isCompound(track.meter) ? pulseTicks(track.meter) : PPQ;
    return own.map(({ midi, down: pressed, up: letGo, grid }) => {
      const down = snap(pressed, grid);
      const up = Math.min(end, Math.max(down + grid, snap(letGo, grid)));
      // a key let go a little early is a note held, not a note and a rest: to the next one, or to the next beat
      const next = starts.find((s) => s >= up) ?? end;
      return { midi, down, up: Math.min(next, next - up < beat ? next : Math.ceil(up / beat) * beat) };
    });
  }

  /** Whether the bar a moment lies in is heard swung. */
  private swungAt(turn: TradeTurn, at: number): boolean {
    return this.swung.get(Math.floor(at)) ?? swings(turn.track);
  }

  /** Swung eighths are written in eighths: a finer grid would write the swing itself. */
  private gridAt(turn: TradeTurn, at: number): TakeGrid {
    return this.swungAt(turn, at) ? 'eighth' : this.grid;
  }

  /** How far apart the places are, in ticks, that a key at `at` may be written on: it goes to the nearest one. */
  gridTicksAt(turn: TradeTurn, at: number): number {
    return TAKE_GRID_TICKS[this.gridAt(turn, at)];
  }

  /**
   * The player's four bars with the notes of the chords where nothing is played yet (ft_1_93): from the first bar still
   * empty, or in the bar being played from its next beat. `hints`: which of the chart's notes those are.
   */
  guided(turn: TradeTurn, at: number): { readonly chart: Chart; readonly hints: readonly number[] } {
    const keys = this.answer(turn, Math.min(at, this.endOf(turn)));
    const from = hintsFrom(turn.track, keys, Math.max(0, this.tickOf(turn, at)));
    const chart = this.write(turn, [...keys, ...chordHints(turn.track, turn.bars.map((b) => b.chords), from)]);
    return { chart, hints: chart.notes.flatMap((n, i) => (n.tick >= from ? [i] : [])) };
  }

  /** The player's four bars from bar `from` of a play from the form's beginning, before they come. */
  ahead(track: BackingTrack, from: number): TradeTurn {
    if (this.coming?.from !== from || this.coming.track !== track) this.coming = emptyTurn(track, from, from % playedBars(track).length);
    return this.coming;
  }

  /** A turn's four bars on the staff: the game's as it plays them, the player's as far as they were played by `at`. */
  written(turn: TradeTurn, at = Infinity): Chart {
    return this.write(turn, turn.who === 'game' ? turn.notes : this.answer(turn, Math.min(at, this.endOf(turn))));
  }

  private write(turn: TradeTurn, keys: readonly TakeKey[]): Chart {
    const { track } = turn;
    const id = keys.map((k) => `${k.midi}.${k.down}.${k.up}`).join();
    const known = this.drawn.get(turn);
    if (known?.keys === id) return known.chart;
    const full = ticksPerBar(track.meter, PPQ);
    const low = keys.some((k) => k.midi < ONE_STAFF_LOW);
    const page = pageOf(track, low ? 'both' : 'RH');
    const spell = (midi: number, tick: number) => spellOver(track, chordAtTick(turn.bars.map((b) => b.chords), track.meter, tick), midi);
    const { piece } = writeTake(page, 0, keys, { staff: low ? 'auto' : 'RH', grid: LINE_GRID, now: TRADE_BARS * full, spell });
    const chart = toChart(piece, { id: `trade-${turn.who}` });
    this.drawn.set(turn, { keys: id, chart });
    for (const old of this.drawn.keys()) if (old !== turn && old !== this.coming && !this.turns.includes(old)) this.drawn.delete(old);
    return chart;
  }
}

/** The chart's notes sounding at `tick`: what to light while the game plays its bars. */
export function soundingAt(chart: Chart, tick: number): number[] {
  return chart.notes.flatMap((n, i) => (n.tick <= tick && tick < n.tick + n.dur ? [i] : []));
}
