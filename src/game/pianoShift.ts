import type Phaser from 'phaser';
import { PIANO_SHIFT } from '../core/piano/shiftWatch';
import { MICROPHONE_SOURCE } from '../io/keyboard';
import { markTipFor } from './markTip';

/** A key a trainer judged, at the step `stepIndex` of the round `run`. */
interface TrainerKey {
  readonly source: string;
  readonly midi: number;
  readonly verdict: string;
  readonly stepIndex: number;
  readonly run: string;
}

/**
 * Tells the watch of a piano on Transpose (ft_1_89 rule 9) a key judged against one note read from the staff: `note`, played by
 * `key` on this piano; null for a chord. Returns the tip that names the sign, the first time this player sees it. Never fed by
 * what is played by ear, where every note off by one step is the student's own wrong start.
 */
export function watchPianoShift(scene: Phaser.Scene, heard: TrainerKey, note: number | null, key: number | null): string | null {
  const { verdict } = heard;
  if (heard.source === MICROPHONE_SOURCE || (verdict !== 'correct' && verdict !== 'wrong')) return null;
  PIANO_SHIFT.judged({ midi: heard.midi, verdict, stepIndex: heard.stepIndex }, note, heard.run, key);
  return verdict === 'wrong' && PIANO_SHIFT.shift !== 0 ? markTipFor(scene, 'shift') : null;
}
