/**
 * The tonal model of the old books (core_21 rule 31): how their right hands move, and the tails of the key fit and the
 * surprise of their phrases, which a made pair must stay inside. Each phrase's surprise is read with its own number left
 * out of the counts, so the books' tail is that of a phrase the model has not seen, as a made pair is.
 */
import { keyFit, melodyOf, moveCounts, surpriseOf, tailsOf, TONAL_MODEL_SCHEMA_VERSION, type TonalModel } from '../../src/core/templates/tonal.ts';
import type { FoundTune } from './foundPhrases.ts';

export interface TunedPhrase {
  piece: string;
  bars: [number, number];
  keyFit: number;
  surprise: number;
}

export function buildTonalModel(tunes: readonly FoundTune[]): { model: TonalModel; phrases: TunedPhrase[] } {
  const melodies = tunes.map((t) => melodyOf(t.notes));
  const counts = moveCounts(melodies);
  const byPiece = new Map<string, number[][]>();
  tunes.forEach((t, i) => byPiece.set(t.piece, [...(byPiece.get(t.piece) ?? []), melodies[i]!]));
  const without = new Map([...byPiece].map(([piece, ms]) => [piece, moveCounts(ms)]));
  const phrases = tunes.map((t, i) => ({ piece: t.piece, bars: t.bars, keyFit: keyFit(t.notes).fit, surprise: surpriseOf(counts, melodies[i]!, without.get(t.piece)) }));
  const round = (x: number) => Math.round(x * 1000) / 1000;
  const tails = (values: number[]) => {
    const t = tailsOf(values);
    return { low: round(t.low), high: round(t.high) };
  };
  return {
    model: { schemaVersion: TONAL_MODEL_SCHEMA_VERSION, counts, keyFit: tails(phrases.map((p) => p.keyFit)), surprise: tails(phrases.map((p) => p.surprise)) },
    phrases,
  };
}
