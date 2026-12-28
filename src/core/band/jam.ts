/**
 * A jam (ft_1_82 rule 27): friends of a high level who have gathered play together, to a beat, in the style those who are there have in
 * common. One keeps the rhythm; another has the tune, then each has a round of its own making over the same chords while others hold
 * long notes behind, they trade four bars, and the tune comes back with a second voice under it. Tunes and solos are joined out of
 * the styles' own phrases (`src/core/solo/`), so no jam is played twice. Pure, and the same for the same seed.
 */
import { chordInKey } from '../backing/degree.ts';
import { roundOf } from '../backing/round.ts';
import { backingTrackSchema, playedBars, type BackingTrack, type Feel } from '../backing/track.ts';
import { MS_PER_SECOND } from '../chart';
import { pitchClass } from '../chart/pitch.ts';
import { PPQ } from '../chart/time.ts';
import type { CharacterId } from '../contracts';
import { Random } from '../random.ts';
import { COLOUR_SCALES, type Cell } from '../solo/cells.ts';
import { makeChorus, type ChorusChord, type StyleName } from '../solo/chorus.ts';
import { soloChords, speak } from '../solo/saxLead.ts';
import { chordAt, makeSolo, type SoloChord, type SoloNote } from '../solo/solo.ts';
import { ringsOn, VOICE_SAMPLES, type VoiceInstrument, type VoiceNote } from '../sound/sceneVoices';
import type { MeetingTune, Stretch } from './meeting.ts';
import { rhythmGround, type StylePlayer } from './styleTune.ts';

const BAR = 4 * PPQ;

export type JamStyleId = 'swing' | 'blues' | 'rumba' | 'bossa';

/** What a jam can be in: its chords in parts of eight or twelve bars, how the rhythm is kept, and out of whose phrases its tune and its solos are joined. */
export interface JamStyle {
  readonly id: JamStyleId;
  readonly feel: Feel;
  /** Eighths long and short. */
  readonly swings: boolean;
  readonly mode: 'major' | 'minor';
  /** Keys as signatures, one drawn. */
  readonly fifths: readonly number[];
  readonly bpm: readonly [number, number];
  readonly parts: readonly string[];
  /** The bars of a phrase of its tune, and the book its phrases are from. */
  readonly phrase: number;
  readonly cells: StyleName;
  /** How loud the rhythm is under those who lead, of what its instrument plays alone. */
  readonly under: number;
}

/** `AX-3 provisional:` */
export const JAM_STYLES: readonly JamStyle[] = [
  { id: 'swing', feel: 'pompe', swings: true, mode: 'minor', fifths: [-1, -2, 0], bpm: [176, 208], parts: ['i6 | i6 | V7 | V7 | V7 | V7 | i6 | i6', 'I7 | I7 | iv6 | iv6 | iiø7 | V7 | i6 | V7'], phrase: 4, cells: 'manouche', under: 0.42 },
  { id: 'blues', feel: 'walk', swings: true, mode: 'major', fifths: [1, -1, 0], bpm: [92, 124], parts: ['I7 | IV7 | I7 | I7 | IV7 | IV7 | I7 | I7 | V7 | IV7 | I7 | V7'], phrase: 4, cells: 'blues', under: 0.6 },
  { id: 'rumba', feel: 'rumba', swings: false, mode: 'minor', fifths: [0, -1], bpm: [176, 196], parts: ['i | VII | VI | V7 | i | VII | VI | V7', 'iv | iv | i | i | VI | VI | V7 | V7'], phrase: 4, cells: 'manouche', under: 0.42 },
  { id: 'bossa', feel: 'bossa', swings: false, mode: 'minor', fifths: [1, 0, -1], bpm: [104, 124], parts: ['i7 | iv7 | VII7 | IIImaj7 | iiø7 | V7 | i7 | i7', 'VImaj7 | iv7 | VII7 | IIImaj7 | iiø7 | V7 | i7 | V7'], phrase: 4, cells: 'cool', under: 0.6 },
];

/** `AX-3 provisional:` every number here. */
const RULES = {
  /** Bars the rhythm begins with alone, and those of a turn where they trade. */
  intro: 4, trade: 4,
  /** From this richness on (0 to 1) each has two rounds, and they trade. */
  long: 0.75, trades: 0.4,
  /** How loud: the one who leads, by a note's own velocity; the second voice; those who hold long notes; an accordion that keeps the rhythm. */
  lead: 1.15, second: 0.55, held: 0.2, squeezed: 0.6,
  /** How far a line keeps from the ends of its instrument, half steps, and how wide it is at most. */
  margin: 2, tune: 19, solo: 24,
  /** The same talk and way of taking an idea up as the saxophone over a backing track. */
  talk: 0.5, develop: 0.6,
  /** Tries for a tune before a solo stands in for it. */
  tries: 6,
  /** Seconds the last chord rings, a struck string rings on, and the share a long note is held. */
  last: 3, ringsOn: 0.12, long_note: 0.94,
  stretch: 4,
} as const;

/** Whether somebody can keep the rhythm for a jam: on strings, or with nobody who has any, on the accordion. */
export const keepsRhythm = (instrument: VoiceInstrument): boolean => ringsOn(instrument) || instrument === 'accordion';

export interface JamRequest {
  readonly id: string;
  readonly style: JamStyle;
  /** Who keeps the rhythm, and the others in the order of their solos: the first has the tune. */
  readonly rhythm: StylePlayer;
  readonly leads: readonly StylePlayer[];
  /** 0 to 1: how much of a jam it is. */
  readonly rich: number;
  /** Slower and softer, for rain and the night. */
  readonly soft?: boolean;
  readonly cells: Readonly<Record<StyleName, readonly Cell[]>>;
  readonly level: number;
}

interface Range { readonly low: number; readonly high: number }
/** Where in its instrument a line of at most `span` half steps lies. */
function rangeOf(instrument: VoiceInstrument, span: number): Range {
  const all = VOICE_SAMPLES[instrument], low = all[0] + RULES.margin, high = all.at(-1)! - RULES.margin, spare = Math.max(0, high - low - span);
  return { low: low + Math.floor(spare / 2), high: high - Math.ceil(spare / 2) };
}

/** A line of the jam: who plays it, its notes in ticks from the jam's beginning. */
interface Line { readonly by: StylePlayer; readonly notes: readonly SoloNote[]; readonly loud: number }

/** The chords as the composer of tunes reads them: a bar each. */
function barChords(track: BackingTrack, chords: readonly SoloChord[]): ChorusChord[] {
  return playedBars(track).map((bar, i) => ({ tick: i * BAR, ticks: BAR, root: chordAt(chords, i * BAR).root, colour: track.feel === 'walk' ? 'blue' : chordAt(chords, i * BAR).colour, keyed: chordInKey(track, bar.chords[0]!.chord) }));
}

/** The note under `midi` that goes with it: a third where the chord's scale has one there, else a fourth. */
function under(midi: number, chord: SoloChord): number {
  const { scale } = COLOUR_SCALES[chord.colour];
  return [3, 4, 5].map((d) => midi - d).find((m) => scale.includes(pitchClass(m - chord.root))) ?? midi - 12;
}

class Jam {
  private readonly track: BackingTrack;
  private readonly chords: readonly ChorusChord[];
  /** The bars of one round of the chords. */
  private readonly bars: number;
  private readonly random: Random;
  private readonly lines: Line[] = [];

  constructor(private readonly r: JamRequest) {
    const { style } = r;
    this.random = Random.derive('jam', r.id);
    const names = style.parts.map((_, i) => 'ABCDEF'[i]!), [low, high] = style.bpm;
    this.track = backingTrackSchema.parse({
      schemaVersion: 1, fifths: this.random.pick(style.fifths), mode: style.mode, meter: { num: 4, den: 4 }, bpm: Math.round((low + this.random.next() * (high - low)) * (r.soft ? 0.72 : 1)), feel: style.feel, swing: style.swings, sound: 'guitar', guitar: 'nylon',
      sections: style.parts.map((bars, i) => ({ name: names[i]!, bars })), form: names,
    });
    this.chords = barChords(this.track, soloChords(this.track));
    this.bars = this.chords.length;
  }

  private moved(notes: readonly SoloNote[], bar: number): SoloNote[] {
    return notes.map((n) => ({ ...n, tick: n.tick + bar * BAR }));
  }

  /** The chords from bar `from` on, `bars` of them, as if the round began there. */
  private from(from: number, bars: number): ChorusChord[] {
    return Array.from({ length: bars }, (_, i) => ({ ...this.chords[(from + i) % this.bars]!, tick: i * BAR }));
  }

  /** The tune over the chords, in the leader's instrument: each part of it a question and its answer. */
  private tune(leader: StylePlayer): SoloNote[] {
    const range = rangeOf(leader.instrument, RULES.tune), length = this.bars / this.r.style.parts.length;
    return this.r.style.parts.flatMap((_, part) => {
      const chords = this.from(part * length, length), ask = { style: this.r.style.cells, phrase: RULES.stretch, key: this.track, chords, cells: this.r.cells[this.r.style.cells], range, reads: () => true, ties: true };
      let made: SoloNote[] | null = null;
      for (let i = 0; i < RULES.tries && !made; i++) made = makeChorus(ask, this.random);
      return this.moved(made ?? this.solo(leader, part * length, length), part * length);
    });
  }

  /** `bars` bars of `player`'s own making from bar `from` of the round. */
  private solo(player: StylePlayer, from: number, bars: number): SoloNote[] {
    const phrases = makeSolo({ chords: this.from(from, bars), cells: this.r.cells[this.r.style.cells], range: rangeOf(player.instrument, RULES.solo), talk: RULES.talk, develop: RULES.develop }, this.random);
    return phrases.flatMap((p) => p.notes.map((n) => ({ ...n, dur: Math.min(n.dur, bars * BAR - n.tick) })));
  }

  /** A second voice under `tune` for `player`, moved by octaves to where its instrument is; none where it finds no room below or beside it. */
  private second(tune: readonly SoloNote[], player: StylePlayer): SoloNote[] {
    const own = tune.filter((n) => n.dur >= PPQ || n.tick % PPQ === 0).map((n) => ({ ...n, midi: under(n.midi, chordAt(this.chords, n.tick)) }));
    const { low, high } = rangeOf(player.instrument, 99), fits = (move: number) => own.filter((n) => n.midi + move >= low && n.midi + move <= high);
    const move = [0, -12, 12].find((m) => fits(m).length > own.length * 0.9);
    return move === undefined ? [] : fits(move).map((n) => ({ ...n, midi: n.midi + move }));
  }

  /** Long notes behind a solo, a chord to a note, each as near the last as can be. */
  private held(player: StylePlayer, voice: number): SoloNote[] {
    const { low, high } = rangeOf(player.instrument, 14);
    let last = Math.round((low + high) / 2) + (voice === 0 ? 2 : -3);
    const notes: SoloNote[] = [];
    for (const c of this.chords) {
      const tones = COLOUR_SCALES[c.colour].rests.slice(1, 4), keys = Array.from({ length: high - low + 1 }, (_, i) => low + i).filter((k) => tones.includes(pitchClass(k - c.root)));
      const midi = keys.reduce((best, k) => (Math.abs(k - last) < Math.abs(best - last) ? k : best), keys[0] ?? last), before = notes.at(-1);
      if (before?.midi === midi && before.dur === BAR) notes[notes.length - 1] = { ...before, dur: 2 * BAR };
      else notes.push({ tick: c.tick, dur: BAR, midi });
      last = midi;
    }
    return notes;
  }

  /** Who holds long notes while `leads` play: two at most of those who blow or bow. */
  private behind(leads: readonly StylePlayer[], at: number): void {
    const free = this.r.leads.filter((p) => !leads.includes(p) && !ringsOn(p.instrument)).slice(0, 2);
    free.forEach((by, voice) => this.lines.push({ by, notes: this.moved(this.held(by, voice), at), loud: RULES.held }));
  }

  /** The whole order of it: how many bars it takes. */
  private arrange(): number {
    const { leads, rich } = this.r, leader = leads[0]!, tune = this.tune(leader);
    let at = RULES.intro;
    this.lines.push({ by: leader, notes: this.moved(tune, at), loud: RULES.lead });
    at += this.bars;
    for (const by of leads.length > 1 ? [...leads.slice(1), leader] : leads) {
      const bars = this.bars * (rich >= RULES.long ? 2 : 1);
      this.lines.push({ by, notes: this.moved(this.solo(by, 0, bars), at), loud: RULES.lead });
      for (let r = 0; r < bars / this.bars; r++) if (rich >= RULES.trades || r > 0) this.behind([by], at + r * this.bars);
      at += bars;
    }
    if (rich >= RULES.trades && leads.length > 1) {
      for (let i = 0; i < this.bars / RULES.trade; i++) {
        const by = leads[i % leads.length]!, from = i * RULES.trade;
        this.lines.push({ by, notes: this.moved(this.solo(by, from, RULES.trade), at + from), loud: RULES.lead });
      }
      at += this.bars;
    }
    this.lines.push({ by: leader, notes: this.moved(tune, at), loud: RULES.lead });
    const second = leads.slice(1).map((by) => ({ by, notes: this.second(tune, by) })).find(({ notes }) => notes.length > 0);
    if (second) this.lines.push({ ...second, notes: this.moved(second.notes, at), loud: RULES.lead * RULES.second });
    this.behind(second ? [leader, second.by] : [leader], at);
    return at + this.bars;
  }

  /** A line as its player blows, bows or plucks it, in seconds. */
  private spoken({ by, notes, loud }: Line): VoiceNote[] {
    const second = 60 / this.track.bpm / PPQ, plucks = ringsOn(by.instrument), { level } = this.r;
    if (loud === RULES.held) return notes.map((n) => ({ midi: n.midi, at: n.tick * second, length: n.dur * second * RULES.long_note, level: loud * level, slur: false, slide: 0 }));
    const said = notes.length === 0 ? [] : speak(notes, this.random, this.r.style.swings ? undefined : (tick) => tick);
    return said.map((n) => ({
      midi: n.midi, at: n.start * second, length: (n.end - n.start) * second + (plucks ? RULES.ringsOn : 0), level: Math.min(1, (n.velocity / 127) * loud * level), slur: !plucks && n.from !== null, slide: plucks ? 0 : n.scoop,
    }));
  }

  play(): MeetingTune {
    const { r, track } = this, bar = (60 / track.bpm) * 4, bars = this.arrange(), round = roundOf(track), end = bars * bar;
    const once = rhythmGround(track, round, r.rhythm.instrument, r.level * r.style.under * (r.rhythm.instrument === 'accordion' ? RULES.squeezed : 1)), length = this.bars * bar;
    // it begins with the last bars of the round, which lead into the first
    const ground = Array.from({ length: Math.ceil(bars / this.bars) + 1 }, (_, i) => once.map((n) => ({ ...n, at: n.at + RULES.intro * bar + (i - 1) * length }))).flat().filter((n) => n.at >= -0.001 && n.at < end - 0.001);
    const home = this.chords[0]!, close = (by: StylePlayer, midi: number, level: number, late = 0): { by: StylePlayer; notes: VoiceNote[] } => ({ by, notes: [{ midi, at: end + late, length: RULES.last - late, level: level * r.level, slur: false, slide: 0 }] });
    const parts = [
      { by: r.rhythm, notes: ground }, ...this.lines.map((line) => ({ by: line.by, notes: this.spoken(line) })),
      ...once.filter((n) => n.at < bar / 4).map((n, i) => close(r.rhythm, n.midi, 0.35, i * 0.03)),
      ...r.leads.slice(0, 3).map((by, i) => { const { low, high } = rangeOf(by.instrument, 14); return close(by, Array.from({ length: high - low + 1 }, (_, k) => low + k).find((k) => pitchClass(k - home.root) === [0, 7, 3][i]! || (i === 2 && pitchClass(k - home.root) === 4 && COLOUR_SCALES[home.colour].rests.includes(4))) ?? low, 0.3); }),
    ];
    const cuts = [...Array.from({ length: Math.ceil(bars / RULES.stretch) }, (_, i) => i * RULES.stretch * bar), end + RULES.last];
    const everybody = [r.rhythm, ...r.leads];
    const stretches = cuts.slice(1).map((to, i): Stretch => ({
      seconds: to - cuts[i]!,
      plays: everybody.flatMap(({ character, instrument }) => {
        const own = parts.filter((p) => p.by.character === character).flatMap((p) => p.notes).filter((n) => n.at >= cuts[i]! - 0.001 && n.at < to - 0.001).map((n) => ({ ...n, at: Math.max(0, n.at - cuts[i]!) })).sort((a, b) => a.at - b.at);
        return own.length > 0 ? [{ character, instrument, notes: own }] : [];
      }),
    }));
    return { id: r.id, leads: r.rhythm.character, who: everybody.map((p) => p.character), stretches };
  }
}

/** The jam as they play it. The one who keeps the rhythm carries it: without them it ends. */
export const jamTune = (request: JamRequest): MeetingTune => new Jam(request).play();
