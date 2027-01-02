import type { Direction } from './directions.ts';
import type { Chart } from './schema.ts';
import { roadTick } from './roadMap.ts';
import { PPQ, type BarSpan, type TempoChange } from './time.ts';

/**
 * Words written along a staff (core_09.AC88): the terms of printed music, kept in the chart as `directions` of the kind
 * `words` with the text as written. `tempo`: how fast, over the staff at the start or a new section, with a tempo of its own;
 * `slower`, `faster`, `held`, `back`, `first`: what the music does to its tempo from there; `character`: how to play;
 * `loudness`: slowly louder or softer, where the print writes *cresc.* or *dim.* for a hairpin, or a loudness in words (*sempre piano*, and *poco f*, which old prints write *pf*) (shown, no sound of its own yet); `hand`: which hand takes the note; `pedal`: the left pedal.
 */
export type WordKind = 'tempo' | 'slower' | 'faster' | 'held' | 'quicker' | 'back' | 'first' | 'character' | 'loudness' | 'hand' | 'pedal';

/** The quarter-note tempo each tempo word stands for where the score writes no number. `AX-3 provisional:` */
export const TEMPO_WORDS: Readonly<Record<string, number>> = {
  prestissimo: 200,
  presto: 176,
  vivacissimo: 168,
  vivace: 156,
  vivo: 156,
  allegro: 132,
  allegretto: 116,
  moderato: 112,
  comodo: 104,
  commodo: 104,
  andantino: 96,
  andante: 88,
  adagietto: 76,
  adagio: 70,
  larghetto: 63,
  lento: 52,
  largo: 50,
  grave: 40,
};

/** The quarter-note tempo of the first tempo word in a text ("Allegro ma non troppo" is 132), if any. */
export function tempoFromWords(text: string): number | undefined {
  for (const word of text.toLowerCase().split(/[^a-zà-ÿ]+/)) {
    const bpm = Object.hasOwn(TEMPO_WORDS, word) ? TEMPO_WORDS[word] : undefined;
    if (bpm !== undefined) return bpm;
  }
  return undefined;
}

const TERMS: Readonly<Record<Exclude<WordKind, 'tempo'>, readonly string[]>> = {
  slower: ['rit', 'ritar', 'ritard', 'ritardando', 'rall', 'rallen', 'rallent', 'rallentando', 'allarg', 'allargando', 'calando', 'morendo', 'smorz', 'smorzando', 'slentando', 'perdendosi'],
  faster: ['accel', 'accelerando', 'stringendo', 'string'],
  held: ['riten', 'ritenuto', 'meno mosso', 'etwas langsamer', 'lentamente'],
  quicker: ['più mosso', 'piu mosso', 'più animato', 'piu animato'],
  back: ['a tempo', 'in tempo'],
  first: ['tempo i', 'tempo primo'],
  character: [
    'dolce', 'dol', 'dolcissimo', 'cantabile', 'cantando', 'maestoso', 'espressivo', 'espress', 'espr', 'con espressione', 'con espress', 'espressione', 'legato', 'non legato', 'legatissimo', 'duro', 'leggiero', 'leggiermente', 'leggero', 'legg', 'grazioso',
    'con grazia', 'con brio', 'con moto', 'con fuoco', 'con anima', 'giocoso', 'scherzando', 'scherzoso', 'marciale', 'veloce', 'en galop', 'al galop', 'à la valse', 'all\'ungherese', 'tranquillo', 'sostenuto', 'sosten', 'sost', 'marcato', 'marc', 'largamente', 'a piacere', 'recit', 'recitativo', 'staccato', 'stacc',
    'animato', 'semplice', 'agitato', 'mesto', 'energico', 'risoluto', 'pesante', 'teneramente', 'sotto voce', 'mezza voce', 'simile', 'sim', 'rubato', 'robusto', 'ironico', 'parlando', 'allegramente',
    'con spirito', 'brillante', 'compiacevole', 'tenero', 'animoso', 'leggiere', 'leggieramente', 'innocentemente', 'tranquillamente', 'con allegrezza', 'glissicato', 'patetico', 'vigoroso', 'pomposo', 'serioso',
    'piacevole', 'leggierissimo', 'accuratamente', 'dolente', 'leggierm', 'velocissimo', 'con bravura', 'marcatissimo', 'martellato', 'tenute', 'delicatamente', 'delicato', 'minore', 'maggiore',
    'lusingando', 'alla polacca', 'con tenerezza', 'con dolcezza', 'con affetto', 'affettuoso', 'con afflizione', 'con molta espressione', 'con gravità', 'con discrezione', 'ad libitum', 'ten', 'tenuto',
  ],
  loudness: ['cresc', 'crescendo', 'dim', 'dimin', 'diminuendo', 'decresc', 'decrescendo', 'sempre piano', 'sempre forte', 'poco f', 'poco forte', 'sempre f', 'sempre ff', 'sempre p', 'sempre pp', 'più f', 'piu f', 'più p', 'piu p', 'rinf', 'rinforzando', 'rfz', 'mfp', 'sfp'],
  hand: ['m d', 'm s', 'm g', 'r h', 'l h'],
  pedal: ['una corda', 'u c', 'tre corde', 't c', 'tutte le corde'],
};

/** Words that go with a term and say how much of it, or which part. */
const DEGREES = ['poco a poco', 'un poco', 'poco', 'molto', 'assai', 'ma non troppo', 'non troppo', 'ma non tanto', 'non tanto', 'non molto', 'piu', 'più', 'sempre', 'ben', 'e', 'ed', 'quasi', 'tutto', 'più tosto', 'piu tosto', 'ma', 'di', 'il basso', 'il canto'];

const BY_TERM = new Map<string, WordKind | null>([
  ...DEGREES.map((d): [string, null] => [d, null]),
  ...Object.entries(TERMS).flatMap(([kind, terms]) => terms.map((t): [string, WordKind] => [t, kind as WordKind])),
  ['tempo di minuetto', 'tempo'],
  ['tempo di valse', 'tempo'],
  ['tempo di valze', 'tempo'],
  ['mouvement de valse', 'tempo'],
  ['tempo di polacca', 'tempo'],
  ['tempo di marcia', 'tempo'],
  ['marcia', 'tempo'],
  ['fanfare', 'tempo'],
  ...Object.keys(TEMPO_WORDS).map((t): [string, WordKind] => [t, 'tempo']),
]);
const LONGEST = 4;

/**
 * What a text over a staff is, or undefined when a part of it is no term the game knows: "Allegro ma non troppo" is a tempo,
 * "poco rit." slower, "Andante cantabile" a tempo. The first term that is not a degree decides, but a change of tempo goes before one of loudness.
 */
export function wordKind(text: string): WordKind | undefined {
  const tokens = text.toLowerCase().split(/[\s.,]+/).filter((t) => t !== '');
  let kind: WordKind | undefined;
  for (let i = 0; i < tokens.length;) {
    let taken = Math.min(LONGEST, tokens.length - i);
    while (taken > 0 && !BY_TERM.has(tokens.slice(i, i + taken).join(' '))) taken--;
    if (taken === 0) return undefined;
    const next = BY_TERM.get(tokens.slice(i, i + taken).join(' ')) ?? undefined;
    // "dim. e rit.": the tempo follows the word that changes it, wherever that stands
    if (kind === undefined || (kind === 'loudness' && changesTempo(next))) kind = next;
    i += taken;
  }
  return kind;
}

/** Whether a text can stand before a note as a word along the staff: known, no tempo word (which has a number of its own), written on one line. */
export const isStaffWord = (text: string): boolean => /^\S+( \S+)*$/.test(text) && ![undefined, 'tempo'].includes(wordKind(text));

/** What a word does to the tempo, for the words that do something. */
export const changesTempo = (kind: WordKind | undefined): kind is 'slower' | 'faster' | 'held' | 'quicker' | 'back' | 'first' =>
  kind === 'slower' || kind === 'faster' || kind === 'held' || kind === 'quicker' || kind === 'back' || kind === 'first';

/**
 * How far the words move the tempo, as shares of the tempo they start from. `AX-3 provisional:` all of them. A *rit.* or
 * *accel.* gets there step by step, a step a quarter, over at most `bars` bars or to the next change; *ritenuto* and *più mosso* at once.
 */
export const TEMPO_CHANGE = { slower: 0.7, faster: 1.3, held: 0.8, quicker: 1.2, bars: 2 } as const;

const rounded = (bpm: number) => Math.round(bpm * 100) / 100;

/** A tempo a score writes; `passing` for a step of a change it writes out itself, which *a tempo* does not go back to. */
export type WrittenTempo = TempoChange & { passing?: true };
type WordEvent = { tick: number; track: string; kind: 'slower' | 'faster' | 'held' | 'quicker' | 'back' | 'first' };
/** What happens to the tempo at one tick: a written tempo or a way back first, then at most one change from there. */
interface TempoEvent {
  tick: number;
  written?: WrittenTempo;
  back?: 'back' | 'first';
  change?: 'slower' | 'faster' | 'held' | 'quicker';
  /** The player leaves here for a place further on: `keep` the tempo before what is skipped, `restore` it at that place, each way by its number. */
  keep?: number[];
  restore?: number;
}

/** The words that change the tempo: a *rit.* the other hand writes too, while the first still runs, is the same one; not after a `stop`, a new tempo or an ending. */
function wordEvents(directions: readonly Pick<Direction, 'kind' | 'track' | 'startTick' | 'text'>[], endOf: (tick: number) => number, stops: readonly number[]): WordEvent[] {
  const out: WordEvent[] = [];
  for (const d of [...directions].sort((a, b) => a.startTick - b.startTick)) {
    const kind = d.kind === 'words' ? wordKind(d.text ?? '') : undefined;
    if (!changesTempo(kind)) continue;
    const last = out.at(-1);
    if (last && last.kind === kind && last.track !== d.track && d.startTick < (kind === 'held' || kind === 'quicker' ? last.tick + 1 : endOf(last.tick)) && !stops.some((s) => s > last.tick && s <= d.startTick)) continue;
    out.push({ tick: d.startTick, track: d.track, kind });
  }
  return out;
}

type Road = Pick<Chart, 'repeats' | 'roadMap'>;
/** Ticks the player skips on a later pass: from the first ending to the second, and from the end of the To Coda bar to the coda. */
interface SkipWay {
  from: number;
  to: number;
}

function skipWays(bars: readonly BarSpan[], { repeats, roadMap }: Road): SkipWay[] {
  const tickOf = (sign: 'toCoda' | 'coda') => {
    const mark = roadMap?.find((s) => s.sign === sign);
    // signs that lead nowhere are refused elsewhere
    return mark && bars[mark.bar] ? roadTick(mark, bars) : undefined;
  };
  const from = tickOf('toCoda'), to = tickOf('coda');
  const ways = (repeats ?? []).flatMap(({ endings: e }) => (e && bars[e.second.startBar] ? [{ from: bars[e.first.startBar]!.startTick, to: bars[e.second.startBar]!.startTick }] : []));
  if (from !== undefined && to !== undefined) ways.push({ from, to });
  return ways.filter((way) => way.from < way.to);
}

/** All that moves the tempo, by tick. */
function tempoEvents(written: readonly WrittenTempo[], words: readonly WordEvent[], ways: readonly SkipWay[]): TempoEvent[] {
  const events = new Map<number, TempoEvent>();
  const at = (tick: number) => events.get(tick) ?? events.set(tick, { tick }).get(tick)!;
  ways.forEach((way, i) => {
    (at(way.from).keep ??= []).push(i);
    at(way.to).restore = i;
  });
  for (const w of written) at(w.tick).written = w;
  for (const { tick, kind } of words) {
    if (kind === 'back' || kind === 'first') at(tick).back ??= kind;
    else at(tick).change ??= kind;
  }
  return [...events.values()].sort((a, b) => a.tick - b.tick);
}

/**
 * The tempo map of a piece from the tempos it writes with a number or a tempo word (`written`, the first at tick 0) and the
 * words that change it (core_09.AC89): slower and faster by steps, *a tempo* back to the last written tempo, *Tempo I* to the
 * first. A second ending starts in the tempo the first one started in, for it is played instead of it;
 * the coda in the one at the *To Coda* (core_09.AC92).
 */
export function tempoMapWith(written: readonly WrittenTempo[], directions: readonly Pick<Direction, 'kind' | 'track' | 'startTick' | 'text'>[], bars: readonly BarSpan[], road: Road = {}): TempoChange[] {
  const end = bars.at(-1)!.endTick, first = written[0]!.bpm;
  const reachOf = (tick: number) => bars[Math.min(bars.length - 1, bars.findIndex((b) => tick < b.endTick) + TEMPO_CHANGE.bars - 1)]!.endTick;
  const ways = skipWays(bars, road);
  const events = tempoEvents(written, wordEvents(directions, reachOf, [...written.map((w) => w.tick), ...ways.flatMap((w) => [w.from, w.to])]), ways);
  const out: TempoChange[] = [];
  const push = (tick: number, bpm: number) => {
    if (out.at(-1)?.tick === tick) out.pop();
    if (out.at(-1)?.bpm !== rounded(bpm)) out.push({ tick, bpm: rounded(bpm) });
  };
  const kept: { steady: number; now: number }[] = [];
  let steady = first, now = first;
  events.forEach(({ tick, keep, restore, written: own, back, change }, i) => {
    for (const way of keep ?? []) kept[way] = { steady, now };
    if (restore !== undefined) ({ steady, now } = kept[restore]!);
    if (own) {
      now = own.bpm;
      if (!own.passing) steady = now;
    } else if (back) now = steady = back === 'first' ? first : steady;
    if (change === 'held' || change === 'quicker') now *= TEMPO_CHANGE[change];
    push(tick, now);
    if (change !== 'slower' && change !== 'faster') return;
    const from = now, goal = now * TEMPO_CHANGE[change];
    const steps = Math.max(1, Math.ceil((Math.min(end, events[i + 1]?.tick ?? end, reachOf(tick)) - tick) / PPQ));
    // the first note of the piece keeps the tempo it is written in, which is the piece's own
    const share = (step: number) => (tick === 0 ? (step - 1) / Math.max(1, steps - 1) : step / steps);
    for (let step = 1; step <= steps; step++) push(tick + (step - 1) * PPQ, from + (goal - from) * share(step));
    now = goal;
  });
  return out;
}

/** The tempo in force at a tick. */
export const bpmAt = (map: readonly TempoChange[], tick: number): number => (map.filter((t) => t.tick <= tick).at(-1) ?? map[0]!).bpm;

/** How many times the tempo of a chart changes for the player: the steps of one *rit.* or *accel.* are one change. */
export function tempoChanges(tempoMap: readonly TempoChange[]): number {
  let count = 0;
  for (let i = 1; i < tempoMap.length; i++) {
    const [before, last, now] = [tempoMap[i - 2], tempoMap[i - 1]!, tempoMap[i]!];
    const goesOn = before !== undefined && now.tick - last.tick === PPQ && Math.sign(now.bpm - last.bpm) === Math.sign(last.bpm - before.bpm);
    if (!goesOn) count++;
  }
  return count;
}
