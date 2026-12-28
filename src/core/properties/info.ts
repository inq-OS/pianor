import type { Chart } from '../chart/schema.ts';
import { beatQuarters } from '../chart/time.ts';
import { complexityOf, type Complexity } from './complexity.ts';
import type { StringKey } from '../text/strings.ts';
import { pieceFeatures, type FeatureId } from './features.ts';
import { styleNameKeys, type StyleList } from './styles.ts';

/** What the info card in the menu shows about a piece. */
export interface PieceInfo {
  /** How hard it is: the grade and its stars (d157); null when the piece has no difficulty score (no note yet, a dev sample). */
  complexity: Complexity | null;
  /** The piece's own tempo in beats of its meter a minute (`chart.tempoMap[0].bpm` in quarters; 60 for 90 in 6/8, d332), shown whatever the play mode. */
  bpm: number;
  /** The name keys of the piece's styles that the closed style list knows, in the meta file's order. */
  styles: StringKey[];
  /** Derived from the chart, in the order to list them. */
  features: FeatureId[];
}

/**
 * The stars, styles and features of a piece. `difficulty` is in points 0 to 100 (d157, core_08), `styles` those of
 * the meta file; `styleList` is the closed list that names the styles (without it a piece shows no style).
 */
export function pieceInfo(piece: { chart: Chart; styles?: readonly string[]; difficulty?: number }, styleList?: StyleList): PieceInfo {
  return {
    bpm: piece.chart.tempoMap[0]!.bpm / beatQuarters(piece.chart.meterMap[0]!, piece.chart.ppq),
    complexity: piece.difficulty === undefined ? null : complexityOf(piece.difficulty),
    styles: styleList ? styleNameKeys(styleList, piece.styles ?? []) : [],
    features: pieceFeatures(piece.chart),
  };
}
