/** The delay the timing lab measured on this computer, as a value a tunable can take with one press (ft_1_63 rule 11). Pure. */
import { deriveDelays, latestRuns, proposedOffset, type DelayRun } from './delays';
import type { Tunable } from '../system/tunable';

export interface MeasuredDelay {
  /** Whole milliseconds, as the page's fields are typed. */
  readonly ms: number;
  readonly from: string;
  /** Whether the tunable may hold it: a result outside its bounds is a bad measurement, not a delay. */
  readonly fits: boolean;
}

/** What the timing lab's newest results say `tunable` should be; null for one that is no delay, or with no result. */
export function measuredDelay(tunable: Pick<Tunable, 'id' | 'min' | 'max'>, runs: readonly DelayRun[]): MeasuredDelay | null {
  const at = (value: number, from: string): MeasuredDelay => {
    const ms = Math.round(value);
    return { ms, from, fits: ms >= tunable.min && ms <= tunable.max };
  };
  if (tunable.id === 'input.midi.lateMs') {
    const proposed = proposedOffset(runs);
    return proposed && at(proposed.ms, proposed.from === 'microphone' ? 'microphone tests' : 'metronome match');
  }
  if (tunable.id === 'input.midi.keyboardClickLateMs') {
    const { keyboardOut, keyIn } = latestRuns(runs);
    if (!keyboardOut || !keyIn) return null;
    return at(deriveDelays({ keyboardOut: keyboardOut.valueMs, keyIn: keyIn.valueMs }).midiRoundTripMs!, 'MIDI there and back');
  }
  return null;
}
