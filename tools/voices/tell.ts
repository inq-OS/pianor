/**
 * Telling the characters apart (ft_1_70 rule 4, program-voices M4): a counting classifier over what a phrase plays, its
 * meter, major or minor, bar rhythms, moves between notes and between degrees of the scale, learned from phrases of known voice. Each
 * trait's say can be read, so what it hears is what sets a voice apart. Pure.
 */
import { sliceChart, type Chart } from '../../src/core/chart';
import { barShapes } from '../../src/core/templates';
import { degreesOf } from './tunebook';

/** A tune in stretches as long as the longest made pair, so a classifier learns from phrases of the length it is asked about. */
export const stretchesOf = (chart: Chart, bars = 8): Chart[] =>
  Array.from({ length: Math.ceil(chart.bars.length / bars) }, (_, i) => sliceChart(chart, bars * i, Math.min(chart.bars.length, bars * (i + 1)) - 1));

/** What a phrase shows, as countable words. */
export function wordsOf(chart: Chart): string[] {
  const meter = chart.meterMap[0]!;
  const words = [`meter ${meter.num}/${meter.den}`, `mode ${chart.keyMap[0]!.mode}`];
  const degrees = degreesOf(chart);
  degrees.slice(1).forEach((d, i) => words.push(`degree ${degrees[i]! + 1} to ${d + 1}`));
  for (const bar of barShapes(chart).filter((b, _, all) => b.hand === all[0]!.hand)) {
    words.push(`rhythm ${bar.cell}`);
    const steps = bar.steps ?? [];
    for (let i = 1; i < steps.length; i++) {
      const move = steps[i]! - steps[i - 1]!;
      words.push(`move ${Math.abs(move) >= 3 ? `${Math.sign(move) > 0 ? 'up' : 'down'} by a leap` : move}`);
    }
  }
  return words;
}

export interface Teller {
  /** The voice each phrase sounds most like. */
  name(words: readonly string[]): string;
  /** How near a phrase is to a voice: the mean log chance of its words there; nearer is higher. */
  near(words: readonly string[], voice: string): number;
  /** The words that speak most for `voice` against the others, the strongest first. */
  traits(voice: string, count: number): string[];
}

/** Learns each voice's words; a word's kind (its first word) is weighed on its own, so a long phrase's moves do not drown its meter. */
export function learnVoices(examples: ReadonlyMap<string, readonly (readonly string[])[]>): Teller {
  const kindOf = (word: string) => word.split(' ')[0]!;
  const vocabulary = new Map<string, Set<string>>();
  for (const phrases of examples.values()) for (const w of phrases.flat()) vocabulary.set(kindOf(w), (vocabulary.get(kindOf(w)) ?? new Set()).add(w));
  const counts = new Map([...examples].map(([voice, phrases]) => {
    const by = new Map<string, number>();
    const all = new Map<string, number>();
    for (const w of phrases.flat()) { by.set(w, (by.get(w) ?? 0) + 1); all.set(kindOf(w), (all.get(kindOf(w)) ?? 0) + 1); }
    return [voice, { by, all }] as const;
  }));
  const chance = (voice: string, word: string) => {
    const { by, all } = counts.get(voice)!;
    return Math.log(((by.get(word) ?? 0) + 0.5) / ((all.get(kindOf(word)) ?? 0) + 0.5 * (vocabulary.get(kindOf(word))?.size ?? 1)));
  };
  const voices = [...examples.keys()];
  return {
    near: (words, voice) => words.reduce((sum, w) => sum + chance(voice, w), 0) / words.length,
    name: (words) => {
      const known = words.filter((w) => vocabulary.get(kindOf(w))?.has(w));
      const score = (voice: string) => known.reduce((sum, w) => sum + chance(voice, w), 0);
      return voices.reduce((best, v) => (score(v) > score(best) ? v : best));
    },
    traits: (voice, count) =>
      [...vocabulary.values()].flatMap((words) => [...words])
        .map((word) => {
          const mine = counts.get(voice)!;
          const others = voices.filter((v) => v !== voice);
          return { word, gain: (mine.by.get(word) ?? 0) * (chance(voice, word) - others.reduce((s, v) => s + chance(v, word), 0) / others.length) };
        })
        .sort((a, b) => b.gain - a.gain).slice(0, count).map((t) => t.word),
  };
}
