/**
 * A First sight passage in a style of jazz (ft_1_58 rule 4): a tune over chords (`solo/chorus.ts`) written on the staff in
 * swing, or as a waltz in even eighths, for one hand, or for the right hand over a left hand that plays the chords' own notes. Pure.
 */
import type { BackingKey } from '../backing/degree.ts';
import { signatureAlter } from '../trainer/scaleChart.ts';
import { STEPS, STEP_SEMITONES, abcPitch, pitchClass, type Spelling } from '../chart/pitch.ts';
import { PPQ } from '../chart/time.ts';
import type { LevelDefinition } from '../chart';
import { melodiesOf, sharesWindow } from '../generate/similarity.ts';
import { abcKey } from '../editor/key.ts';
import { checkPiece } from '../piece/check.ts';
import type { Random } from '../random.ts';
import { COLOUR_SCALES, type Cell } from '../solo/cells.ts';
import { chordsOf, makeChorus, type ChorusChord, type ChorusForm, type StyleName } from '../solo/chorus.ts';
import { chordAt, type SoloNote } from '../solo/solo.ts';
import type { PoolContext } from '../templates';

/** What a style's tunes are made of: its riffs, lines and closes, and the chords they go over. */
export interface StyleBook {
  readonly cells: Readonly<Record<StyleName, readonly Cell[]>>;
  /** The cells of a waltz in manouche, of three beats. */
  readonly waltz: readonly Cell[];
  readonly forms: readonly ChorusForm[];
}

type Span = { readonly low: number; readonly high: number };

/** `AX-3 provisional:` the signatures a passage is written in: C and A minor, F and D minor, G and E minor. */
const KEYS = [0, -1, 1] as const;
/** `AX-3 provisional:` manouche plays its minor keys three times as often as its major ones; cool the other way round, twice; a blues has sevenths on major. */
const MODE_WEIGHT: Readonly<Record<StyleName, Readonly<Record<BackingKey['mode'], number>>>> = { manouche: { minor: 3, major: 1 }, cool: { minor: 1, major: 2 }, blues: { minor: 0, major: 1 } };
/** `AX-3 provisional:` how likely the right hand plays alone, with a left hand under it, and the left hand alone. */
const HANDS = [['RH', 3], ['both', 4], ['LH', 2]] as const;
/** `AX-3 provisional:` where the tune lies on each staff, at most two ledger lines out; over a left hand it keeps clear of it. */
const TUNE: Readonly<Record<'RH' | 'both' | 'LH', Span>> = { RH: { low: 57, high: 84 }, both: { low: 60, high: 84 }, LH: { low: 40, high: 64 } };
/** The left hand's bass notes and its chords of two notes, an octave each: from here, or from the row's lowest key where that is higher. */
const BASS_FROM = 41;
const SHELL_FROM = 48;

/**
 * What the left hand plays: the bass note held, the bass note and the fifth, two notes of the chord held, la pompe, the
 * bass on one and three with the chord after each (in a waltz the bass and two chords), the shuffle of a blues, the fifth and the sixth over the bass by turns, or a
 * bass that walks up the chord to its sixth. `from`: the first level that reads it.
 */
const TEXTURES = [
  { kind: 'held', from: 5, weight: { manouche: 1, cool: 2, blues: 1 } },
  { kind: 'fifth', from: 5, weight: { manouche: 3, cool: 1, blues: 1 } },
  { kind: 'shell', from: 6, weight: { manouche: 0, cool: 4, blues: 1 } },
  { kind: 'pompe', from: 7, weight: { manouche: 6, cool: 0, blues: 0 } },
  { kind: 'shuffle', from: 7, weight: { manouche: 0, cool: 0, blues: 5 } },
  { kind: 'walk', from: 7, weight: { manouche: 0, cool: 0, blues: 3 } },
] as const;
type Texture = (typeof TEXTURES)[number]['kind'];

/** What the phrases of a tune are called, by how many it has. */
const PHRASES = { 2: ['question', 'answer'], 3: ['question', 'question again', 'answer'] } as const;

/** Drafts of a passage before giving up. */
const TRIES = 40;

type Note = Pick<Spelling, 'step' | 'alter'>;
const letterAt = (step: Spelling['step'], up: number) => STEPS[(((STEPS.indexOf(step) + up) % 7) + 7) % 7]!;
/** A pitch written on this letter, or null where it would need more than one sign, or one on a letter that sounds as a white key. */
function onLetter(step: Spelling['step'], pc: number): Note | null {
  const alter = ((pitchClass(pc - STEP_SEMITONES[step]) + 6) % 12) - 6;
  return Math.abs(alter) > 1 || (alter === 1 && (step === 'E' || step === 'B')) || (alter === -1 && (step === 'C' || step === 'F')) ? null : { step, alter };
}
/** The letters a chord's scale goes over its root, by half steps: the kinds with a fifth lowered or a sixth write it so. */
const LETTERS: Readonly<Record<'plain' | 'flat5' | 'dim', readonly number[]>> = {
  plain: [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6],
  flat5: [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6],
  dim: [0, 1, 1, 2, 2, 3, 4, 4, 5, 6, 6, 6],
};

/** The lowered third or fifth over a chord of a blues. */
const isBlue = (chord: ChorusChord, midi: number) => chord.colour === 'blue' && [3, 6].includes(pitchClass(midi - chord.root));

/** How a note over a chord is written: as the chord's own scale, else leaning into the next note from the letter beside it. */
export function spelledOver(chord: ChorusChord, midi: number, next: number | null, nextSpelled: Note | null, key: BackingKey): Note {
  const half = pitchClass(midi - chord.root);
  const table = LETTERS[chord.colour === 'hd' ? 'flat5' : chord.colour === 'dim' ? 'dim' : 'plain'];
  const own = onLetter(letterAt(chord.keyed.root.step, table[half]!), midi);
  // the lowered third and fifth of a blues lean as a note from outside does
  const blue = isBlue(chord, midi);
  if (blue && next === midi) return nextSpelled!;
  if (own && !blue && COLOUR_SCALES[chord.colour].scale.includes(half)) return own;
  const lean = next !== null && nextSpelled !== null && Math.abs(next - midi) === 1 ? onLetter(letterAt(nextSpelled.step, next > midi ? -1 : 1), midi) : null;
  if (lean) return lean;
  const inKey = STEPS.map((step) => onLetter(step, midi)).find((n) => n !== null && n.alter === signatureAlter(key.fifths, n.step));
  const any = STEPS.map((step) => onLetter(step, midi)).find((n) => n !== null && (key.fifths < 0 ? n.alter <= 0 : n.alter >= 0));
  return own ?? inKey ?? any!;
}

/** The tune's notes written, the last first, as each may lean into the one after it. */
export function spellTune(notes: readonly SoloNote[], chords: readonly ChorusChord[], key: BackingKey): Spelling[] {
  const out: Spelling[] = [], bar = chords[0]!.ticks;
  for (let i = notes.length - 1; i >= 0; i--) {
    const { midi, tick, dur } = notes[i]!;
    // a note taken early over the bar line is the next chord's
    const over = tick % bar + dur > bar ? (Math.floor(tick / bar) + 1) * bar : tick;
    const written = spelledOver(chordAt(chords, over) as ChorusChord, midi, notes[i + 1]?.midi ?? null, out[0] ?? null, key);
    out.unshift({ ...written, octave: Math.round((midi - written.alter - STEP_SEMITONES[written.step]) / 12) - 1 });
  }
  // a key struck again keeps its name
  return out.reduce<Spelling[]>((all, s, i) => {
    const { midi, tick } = notes[i]!, chord = chordAt(chords, tick) as ChorusChord;
    const again = i > 0 && midi === notes[i - 1]!.midi && (isBlue(chord, midi) || !COLOUR_SCALES[chord.colour].scale.includes(pitchClass(midi - chord.root)));
    return [...all, again ? all[i - 1]! : s];
  }, []);
}

/** Notes struck together, or a rest where there are none. */
interface Sound {
  readonly tick: number;
  readonly dur: number;
  readonly notes: readonly Spelling[];
}

/** Lengths one sign writes. */
const SIGNS = [1920, 1440, 960, 720, 480, 240, 160];
/** A length as signs tied together, cut at the middle of the bar where the note does not begin on a beat that shows it. */
function signsOf(tick: number, dur: number, bar: number): number[] {
  const at = tick % bar, half = bar / 2;
  // a bar of three has no middle: a long note off the beat shows the beat it reaches
  if (bar === 3 * PPQ) {
    const off = at % PPQ;
    return off > 0 && dur > PPQ + off ? [PPQ - off, ...signsOf(tick + PPQ - off, dur - PPQ + off, bar)] : SIGNS.includes(dur) ? [dur] : [PPQ, ...signsOf(tick + PPQ, dur - PPQ, bar)];
  }
  if (at < half && at + dur > half && at % (2 * PPQ) !== 0 && !(at === PPQ && dur === 2 * PPQ)) return [...signsOf(tick, half - at, bar), ...signsOf(tick + half - at, dur - half + at, bar)];
  const out: number[] = [];
  for (let left = dur; left > 0;) {
    const next = SIGNS.find((s) => s <= left)!;
    out.push(next);
    left -= next;
  }
  return out;
}

const THIRD = PPQ / 3;
const lengthOf = (ticks: number) => (ticks === THIRD ? '2' : String((ticks * 4) / PPQ));

/** A sound held over a bar line, in two that are tied. */
const cutAtBars = (sounds: readonly Sound[], bar: number) => sounds.flatMap((s): (Sound & { tied?: boolean })[] => {
  const end = (Math.floor(s.tick / bar) + 1) * bar;
  return s.tick + s.dur <= end ? [s] : [{ ...s, dur: end - s.tick, tied: true }, { ...s, tick: end, dur: s.tick + s.dur - end }];
});

/** One hand in ABC (`L:1/16`), its rests beat by beat, a whole bar's rest as one. */
function handAbc(sounds: readonly Sound[], bars: number, fifths: number, barTicks: number): string {
  return Array.from({ length: bars }, (_, bar) => {
    const inBar = cutAtBars(sounds, barTicks).filter((s) => s.tick >= bar * barTicks && s.tick < (bar + 1) * barTicks);
    if (inBar.length === 0) return `z${lengthOf(barTicks)}`;
    // a written sign holds for its pitch to the bar line
    const held = new Map<string, number>();
    const words: string[] = [];
    let at = bar * barTicks, thirds = 0;
    const restTo = (end: number) => {
      while (at < end) {
        const into = at % barTicks;
        const ticks = barTicks === 4 * PPQ && into % (2 * PPQ) === 0 && end - at >= 2 * PPQ ? 2 * PPQ : Math.min(end - at, PPQ - (into % PPQ));
        words.push(`z${lengthOf(ticks)}`);
        at += ticks;
      }
    };
    for (const s of inBar) {
      restTo(s.tick);
      const signs = signsOf(s.tick, s.dur, barTicks);
      signs.forEach((ticks, i) => {
        const written = s.notes.map((n) => {
          const place = `${n.step}${n.octave}`;
          const now = held.get(place) ?? signatureAlter(fifths, n.step);
          held.set(place, n.alter);
          return (n.alter === now ? '' : n.alter === 1 ? '^' : n.alter === -1 ? '_' : '=') + abcPitch(n.step, n.octave);
        });
        const triplet = ticks === THIRD && thirds++ % 3 === 0 ? '(3' : '';
        words.push(triplet + (written.length > 1 ? `[${written.join('')}]` : written[0]!) + lengthOf(ticks) + (i < signs.length - 1 || s.tied ? '-' : ''));
      });
      at = s.tick + s.dur;
    }
    restTo((bar + 1) * barTicks);
    return words.join(' ');
  }).join(' | ');
}

/** The left hand under the tune: every bar's chord in one texture, each note in its hand's one octave, so chords follow each other closely; `turns`: a blues walks up to the fifth and home in its last two bars. */
function leftHand(chords: readonly ChorusChord[], texture: Texture, key: BackingKey, lowest: number, turns: boolean): Sound[] {
  const place = (pc: number, from: number) => from + pitchClass(pc - from);
  const bassFrom = Math.max(BASS_FROM, lowest), shellFrom = Math.max(SHELL_FROM, lowest);
  return chords.flatMap((chord, bar) => {
    const { tick, keyed, ticks } = chord;
    const spelled = (midi: number): Spelling => spellTune([{ tick, dur: 0, midi }], chords, key)[0]!;
    const bass = place(keyed.tones[0]!, bassFrom);
    const root = spelled(bass);
    // the last chord rests on its own bass
    const last = bar === chords.length - 1;
    if (texture === 'held' || (texture === 'fifth' && last)) return [{ tick, dur: ticks, notes: [root] }];
    const fifth = spelled(place(keyed.tones[2]!, bassFrom));
    // a waltz tells its three beats: the bass, the third and the fifth, in the hand's one octave without a leap
    if (texture === 'fifth' && ticks === 3 * PPQ) {
      const up = [1, 2].map((k) => pitchClass(keyed.tones[k]! - keyed.tones[0]!)) as [number, number];
      const ways = [[up[0], up[1]], [up[1] - 12, up[0] - 12], [up[0], 0], [up[1] - 12, 0]];
      const way = ways.find((w) => w.every((n) => bass + n >= bassFrom && bass + n < bassFrom + 12))!;
      return [0, ...way].map((n, i) => ({ tick: tick + i * PPQ, dur: PPQ, notes: [spelled(bass + n)] }));
    }
    if (texture === 'fifth') return [{ tick, dur: 2 * PPQ, notes: [root] }, { tick: tick + 2 * PPQ, dur: 2 * PPQ, notes: [fifth] }];
    // a blues: the sixth over the bass comes and goes
    const sixth = place(keyed.tones[0]! + 9, bass);
    const third = place(keyed.tones[1]!, bass), over = place(keyed.tones[2]!, bass);
    const long = { tick: tick + 2 * PPQ, dur: 2 * PPQ, notes: [root] };
    if (turns && (texture === 'walk' || texture === 'shuffle')) {
      if (last) return [{ ...long, tick, notes: [spelled(over)] }, long];
      if (bar === chords.length - 2) return spellTune([0, 4, 5, 6].map((half, i) => ({ tick: tick + i * PPQ, dur: PPQ, midi: bass + half })).concat({ tick: tick + ticks, dur: PPQ, midi: bass + 7 }), chords, key).slice(0, 4).map((n, i) => ({ tick: tick + i * PPQ, dur: PPQ, notes: [n] }));
    }
    if (texture === 'walk') return last ? [{ tick, dur: PPQ, notes: [root] }, { tick: tick + PPQ, dur: PPQ, notes: [spelled(over)] }, long] : [bass, third, over, sixth].map((n, i) => ({ tick: tick + i * PPQ, dur: PPQ, notes: [spelled(n)] }));
    if (texture === 'shuffle') return (last ? [over, sixth] : [over, sixth, over, sixth]).map((n, i): Sound => ({ tick: tick + i * PPQ, dur: PPQ, notes: [root, spelled(n)] })).concat(last ? [long] : []);
    // the third and the seventh, or the sixth where the chord has that: the two notes that tell it from every other
    const shell = [place(keyed.tones[1]!, shellFrom), place(keyed.tones[3] ?? keyed.tones[2]!, shellFrom)].sort((a, b) => a - b).map(spelled);
    if (texture === 'shell') return [{ tick, dur: ticks, notes: last ? [root] : shell }];
    if (ticks === 3 * PPQ) return last ? [{ tick, dur: ticks, notes: [root] }] : [[bar % 2 === 0 ? root : fifth], shell, shell].map((notes, i) => ({ tick: tick + i * PPQ, dur: PPQ, notes }));
    if (last) return [{ tick, dur: PPQ, notes: [root] }, { tick: tick + PPQ, dur: PPQ, notes: shell }, { tick: tick + 2 * PPQ, dur: 2 * PPQ, notes: [root] }];
    return [root, shell, fifth, shell].map((n, i) => ({ tick: tick + i * PPQ, dur: PPQ, notes: Array.isArray(n) ? n : [n] }));
  });
}

const letters = (s: Spelling) => s.octave * 7 + STEPS.indexOf(s.step);

export interface StylePassageRequest {
  readonly style: StyleName;
  readonly seed: string;
  readonly bars: number;
  readonly bpm: number;
  readonly row: LevelDefinition;
}

/** The passage written and checked as every piece is, or the reason there is none. */
export function stylePassage(r: StylePassageRequest, book: StyleBook, context: Pick<PoolContext, 'levels' | 'styles' | 'avoid'>, random: Random) {
  const readable = (cells: readonly Cell[]) => cells.filter((c) => r.row.tuplets || c.notes.every((n) => n.len !== THIRD));
  const reasons: string[] = [];
  for (let i = 0; i < TRIES; i++) {
    const hands = r.row.hands.length > 1 ? random.weighted(HANDS) : r.row.hands[0]!;
    const fits = book.forms.filter((f) => f.style === r.style && f.phrases.flat().length === r.bars);
    const form = random.weighted(fits.map((f) => [f, MODE_WEIGHT[r.style][f.mode] / fits.filter((g) => g.mode === f.mode).length] as const));
    const phrase = form.phrases[0]!.length, ticks = form.beats * PPQ;
    const cells = readable(form.beats === 3 ? book.waltz : book.cells[r.style]);
    const key: BackingKey = { fifths: random.pick(KEYS), mode: form.mode };
    const chords = chordsOf(form, key);
    const range = { low: Math.max(TUNE[hands].low, hands === 'LH' ? r.row.range.low : 0), high: hands === 'LH' ? TUNE.LH.high : Math.min(TUNE[hands].high, r.row.range.high) };
    const reads = (notes: readonly SoloNote[]) => spellTune(notes, chords, key).every((s, k, all) => k === 0 || Math.abs(letters(s) - letters(all[k - 1]!)) <= r.row.maxLeapSteps);
    const notes = makeChorus({ style: r.style, phrase, key, chords, cells, range, reads, ties: r.row.ties }, random);
    if (!notes) {
      reasons.push('no way through the cells');
      continue;
    }
    const tune = spellTune(notes, chords, key).map((s, k): Sound => ({ tick: notes[k]!.tick, dur: notes[k]!.dur, notes: [s] }));
    const textures = TEXTURES.filter((t) => r.row.level >= t.from && t.weight[r.style] > 0 && !(form.beats === 3 && t.kind === 'held'));
    const under = hands === 'both' ? leftHand(chords, random.weighted(textures.map((t) => [t.kind, t.weight[r.style]] as const)), key, r.row.range.low, form.phrases.length > 2) : null;
    const id = `${r.style}-${r.seed}`.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const head = `X:1\nT:${id}\nM:${form.beats}/4\nL:1/16\nQ:1/4=${r.bpm}\n${form.beats === 3 ? '' : 'R:swing\n'}K:${abcKey(key.fifths, key.mode)}\n`;
    const voice = (hand: 'RH' | 'LH') => `V:${hand} clef=${hand === 'RH' ? 'treble' : 'bass'}\n`;
    const right = `${handAbc(tune, r.bars, key.fifths, ticks)} |]\n`;
    const abc = under ? `${head}${voice('RH')}${voice('LH')}V:RH\n${right}V:LH\n${handAbc(under, r.bars, key.fifths, ticks)} |]\n` : `${head}${hands === 'LH' ? voice('LH') : ''}${right}`;
    const meta = JSON.stringify({
      id, title: id, level: r.row.level, status: 'draft', hands: under ? ['RH', 'LH'] : [hands],
      phrases: form.phrases.map((_, k) => ({ name: PHRASES[form.phrases.length as 2 | 3][k]!, bars: [k * phrase + 1, (k + 1) * phrase] })),
      styles: ['exercise'], tags: [r.style], source: `made by the Pianor phrase generator (seed ${id}); original`, license: 'CC0-1.0',
      generator: { kind: 'phrase-pair', seed: id },
    });
    const { compiled: { chart }, diagnostics } = checkPiece({ folder: null, abc, meta, levels: context.levels, styles: context.styles });
    const error = diagnostics.find((d) => d.severity === 'error');
    if (!chart || error) reasons.push(error?.message ?? 'did not compile');
    else if (context.avoid && melodiesOf(chart).some((m) => sharesWindow(m, context.avoid!))) reasons.push('eight notes of a piece');
    else return { ok: true as const, abc, meta, chart, form, chords };
  }
  return { ok: false as const, reasons };
}
