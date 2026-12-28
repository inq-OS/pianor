import type Phaser from 'phaser';
import type { StaffView } from '../ui/staff/StaffView';
import type { Chart } from '../../core/chart';
import { awaitedKeys, keyPlanOf, octavesOff } from '../../core/piano/standIn';
import type { AwaitedStep } from '../../core/autoplay';
import { contextOf } from '../context';

/** Phrases listened to on the overlays (an exchange, a teaching): each one's steps are new to the auto-player (ft_1_57). */
let phrasesHeard = 0;

/** A new mark for the phrase listened to now, so its steps never share an id with an earlier phrase's. */
export function phraseMark(kind: string): string {
  phrasesHeard += 1;
  return `${kind}${phrasesHeard}`;
}

/**
 * The overlay's awaited keys to the power user's auto-player (ft_1_57.AC5), or null when it waits for none: those that play
 * them on this piano, when the phrase `chart` is too wide for it (ft_1_89 rule 7).
 */
export function tellAwaited(scene: Phaser.Scene, step: AwaitedStep | null, chart?: Chart): void {
  // the scene may be shutting down (its registry gone) when an overlay halts
  if (scene.registry as Phaser.Data.DataManager | undefined) contextOf(scene)?.awaited?.(chart ? awaitedKeys(step, keyPlanOf(chart)) : step);
}

/**
 * Marks on an overlay's staff the student's notes that this piano plays on another octave's key (ft_1_89 rule 7). `phrases` are
 * the student's, as judged, each with where its notes stand on the staff (the same notes without; -1: not there now).
 */
export function markStandIns(view: StaffView, phrases: readonly { readonly chart: Chart; readonly onStaff?: readonly number[] }[]): void {
  const octaves: (number | undefined)[] = [];
  const plans = phrases.map(({ chart }) => keyPlanOf(chart)), move = plans[0]?.move ?? 0;
  // said once by the clef only where all of it moves the same way
  const whole = move !== 0 && plans.every((plan) => plan?.move === move);
  phrases.forEach(({ chart, onStaff }, phrase) => {
    const plan = plans[phrase]!;
    octavesOff(chart, plan).forEach((off, i) => {
      const at = onStaff ? onStaff[i]! : i;
      if (at >= 0) octaves[at] = off;
    });
  });
  view.setStandIns(Array.from(octaves, (off) => off ?? 0), whole);
}
