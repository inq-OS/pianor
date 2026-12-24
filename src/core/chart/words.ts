import type { Direction } from './directions.ts';
import { PPQ, type BarSpan, type TempoChange } from './time.ts';

/**
 * Words written along a staff (core_09.AC88): the terms of printed music, kept in the chart as `directions` of the kind
 * `words` with the text as written. `tempo`: how fast, over the staff at the start or a new section, with a tempo of its own;
 * `slower`, `faster`, `held`, `back`, `first`: what the music does to its tempo from there; `character`: how to play;
 * `hand`: which hand takes the note; `pedal`: the left pedal.
 */
export type WordKind = 'tempo' | 'slower' | 'faster' | 'held' | 'back' | 'first' | 'character' | 'hand' | 'pedal';

/** The quarter-note tempo each tempo word stands for where the score writes no number. `AX-3 provisional:` */
export const TEMPO_WORDS: Readonly<Record<string, number>> = {
  prestissimo: 200,
  presto: 176,
  vivacissimo: 168,
  vivace: 156,
  allegro: 132,
  allegretto: 116,
  moderato: 112,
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
  slower: ['rit', 'ritard', 'ritardando', 'rall', 'rallentando', 'allarg', 'allargando', 'calando', 'morendo', 'smorzando'],
  faster: ['accel', 'accelerando', 'stringendo', 'string'],
  held: ['riten', 'ritenuto', 'meno mosso'],
  back: ['a tempo', 'in tempo'],
  first: ['tempo i', 'tempo primo'],
  character: [
    'dolce', 'dolcissimo', 'cantabile', 'cantando', 'maestoso', 'espressivo', 'espress', 'con espressione', 'legato', 'leggiero', 'leggero', 'legg', 'grazioso',
    'con grazia', 'con brio', 'con moto', 'con fuoco', 'con anima', 'giocoso', 'scherzando', 'tranquillo', 'sostenuto', 'sost', 'marcato', 'staccato',
    'animato', 'semplice', 'agitato', 'mesto', 'energico', 'risoluto', 'pesante', 'teneramente', 'sotto voce', 'mezza voce', 'simile', 'sim',
  ],
  hand: ['m d', 'm s', 'm g', 'r h', 'l h'],
  pedal: ['una corda', 'u c', 'tre corde', 't c', 'tutte le corde'],
};

/** Words that go with a term and say how much of it. */
const DEGREES = ['poco a poco', 'un poco', 'poco', 'molto', 'assai', 'ma non troppo', 'non troppo', 'ma non tanto', 'non tanto', 'piu', 'più', 'sempre', 'ben', 'e', 'ed', 'quasi'];

const BY_TERM = new Map<string, WordKind | null>([
  ...DEGREES.map((d): [string, null] => [d, null]),
  ...Object.entries(TERMS).flatMap(([kind, terms]) => terms.map((t): [string, WordKind] => [t, kind as WordKind])),
  ...Object.keys(TEMPO_WORDS).map((t): [string, WordKind] => [t, 'tempo']),
]);
const LONGEST = 4;

/**
 * What a text over a staff is, or undefined when a part of it is no term the game knows: "Allegro ma non troppo" is a tempo,
 * "poco rit." slower, "Andante cantabile" a tempo. The first term that is not a degree decides.
 */
export function wordKind(text: string): WordKind | undefined {
  const tokens = text.toLowerCase().split(/[\s.,]+/).filter((t) => t !== '');
  let kind: WordKind | undefined;
  for (let i = 0; i < tokens.length;) {
    let taken = Math.min(LONGEST, tokens.length - i);
    while (taken > 0 && !BY_TERM.has(tokens.slice(i, i + taken).join(' '))) taken--;
    if (taken === 0) return undefined;
    kind ??= BY_TERM.get(tokens.slice(i, i + taken).join(' ')) ?? undefined;
    i += taken;
  }
  return kind;
}

/** What a word does to the tempo, for the words that do something. */
export const changesTempo = (kind: WordKind | undefined): kind is 'slower' | 'faster' | 'held' | 'back' | 'first' =>
  kind === 'slower' || kind === 'faster' || kind === 'held' || kind === 'back' || kind === 'first';

/**
 * How far the words move the tempo, as shares of the tempo they start from. `AX-3 provisional:` all of them. A *rit.* or
 * *accel.* gets there step by step, a step a quarter, over at most `bars` bars or to the next change; *ritenuto* at once.
 */
export const TEMPO_CHANGE = { slower: 0.7, faster: 1.3, held: 0.8, bars: 2 } as const;

const rounded = (bpm: number) => Math.round(bpm * 100) / 100;

/**
 * The tempo map of a piece from the tempos it writes with a number or a tempo word (`written`, the first at tick 0) and the
 * words that change it (core_09.AC89): slower and faster by steps, *a tempo* back to the last written tempo, *Tempo I* to the first.
 */
export function tempoMapWith(written: readonly TempoChange[], directions: readonly Pick<Direction, 'kind' | 'startTick' | 'text'>[], bars: readonly BarSpan[]): TempoChange[] {
  type Event = { tick: number; bpm: number } | { tick: number; kind: 'slower' | 'faster' | 'held' | 'back' | 'first' };
  const words = directions.flatMap((d): Event[] => {
    const kind = d.kind === 'words' ? wordKind(d.text ?? '') : undefined;
    return changesTempo(kind) ? [{ tick: d.startTick, kind }] : [];
  });
  // each hand may write the same word: once is enough; a written tempo wins over a way back to one at its place, while a *rit.* there slows from it
  const events = [...written, ...words].sort((a, b) => a.tick - b.tick || Number('kind' in a) - Number('kind' in b)).filter((e, i, all) => {
    const before = all[i - 1];
    return before?.tick !== e.tick || (!('kind' in before) && 'kind' in e && e.kind !== 'back' && e.kind !== 'first');
  });
  const end = bars.at(-1)!.endTick, first = written[0]!.bpm;
  const out: TempoChange[] = [];
  const push = (tick: number, bpm: number) => {
    if (out.at(-1)?.tick === tick) out.pop();
    if (out.at(-1)?.bpm !== rounded(bpm)) out.push({ tick, bpm: rounded(bpm) });
  };
  let steady = first, now = first;
  events.forEach((event, i) => {
    if ('bpm' in event) steady = now = event.bpm;
    else if (event.kind === 'back' || event.kind === 'first') now = steady = event.kind === 'first' ? first : steady;
    else if (event.kind === 'held') now *= TEMPO_CHANGE.held;
    else {
      const from = now, goal = now * TEMPO_CHANGE[event.kind];
      const bar = bars.findIndex((b) => event.tick < b.endTick);
      const reach = Math.min(end, events[i + 1]?.tick ?? end, bars[Math.min(bars.length - 1, bar + TEMPO_CHANGE.bars - 1)]!.endTick);
      const steps = Math.max(1, Math.ceil((reach - event.tick) / PPQ));
      // the first note of the piece keeps the tempo it is written in, which is the piece's own
      const share = (step: number) => (event.tick === 0 ? (step - 1) / Math.max(1, steps - 1) : step / steps);
      for (let step = 1; step <= steps; step++) push(event.tick + (step - 1) * PPQ, from + (goal - from) * share(step));
      now = goal;
      return;
    }
    push(event.tick, now);
  });
  return out;
}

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
