/**
 * Chords for a tune that stands alone (ft_1_81): nothing under it says which chord is meant, so the habits of simple songs
 * help: home and the fifth's chord come most, chords change on first beats, the fifth's chord goes home, and a song ends at
 * home. Every chord of a pulse comes with how sure it is, from all the ways through the tune at once (forward-backward).
 * Measured on 937 folk tunes with written chords (ft_1_81). Pure.
 */
import type { Chart } from '../chart/schema.ts';
import { homeClasses, type Sounding } from '../musicality/index.ts';
import { pitchClass, together, type Pulse } from '../musicality/sounding.ts';
import { CHORD_TONES, type ChordSuffix } from './degree.ts';

export interface FoundChord {
  readonly pulse: Pulse;
  /** The root's pitch class; null where the tune rests before any chord. */
  readonly root: number;
  readonly suffix: ChordSuffix;
  /** 0 to 1: how often a chord this sure is the one a songbook writes. */
  readonly sure: number;
}

/** The chords a simple song uses, by half steps over the home note, and how often it stands on each (parts of 100). `AX-3 provisional:` */
const HABITS: Readonly<Record<'major' | 'minor', readonly (readonly [root: number, suffix: ChordSuffix, often: number])[]>> = {
  major: [[0, '', 45], [7, '', 27], [5, '', 14], [2, 'm', 5], [9, 'm', 5], [2, '', 3], [4, 'm', 1], [4, '', 0.5], [9, '', 0.5], [10, '', 0.3]],
  minor: [[0, 'm', 45], [7, '', 14], [10, '', 12], [5, 'm', 7], [3, '', 9], [8, '', 6], [7, 'm', 4], [5, '', 2], [2, 'dim', 0.5], [2, '', 0.5]],
};
/** How much likelier than its habit the home chord is after the fifth's, and as the last of all. `AX-3 provisional:` */
const HOME_AFTER_FIFTH = 2.5;
const HOME_AT_END = 8;
/** How likely a chord changes at a bar line, in the middle of a bar and on another beat. `AX-3 provisional:` */
const CHANGE = { bar: 0.55, half: 0.2, weak: 0.06 } as const;
/** How likely a tune's note (an eighth of it) is one of the chord's, another of the key, or foreign to both, a note. `AX-3 provisional:` */
const NOTE = { chord: 0.23, key: 0.06, foreign: 0.006 } as const;
/** The weight of what is heard against the habits, each eighth of a tune saying less than a new witness would. `AX-3 provisional:` */
const HEARD_WEIGHT = 0.55;
const EIGHTH = 240;

const logSum = (logs: readonly number[]): number => {
  const top = Math.max(...logs);
  return top + Math.log(logs.reduce((s, x) => s + Math.exp(x - top), 0));
};

export function tuneChords(chart: Chart, sounding: Sounding): FoundChord[] {
  const { pulses, notes } = sounding;
  if (pulses.length === 0) return [];
  const { own, tonic, mode } = homeClasses(chart, 0);
  const states = HABITS[mode].map(([up, suffix, often]) => {
    const root = pitchClass(tonic + up);
    return { up, root, suffix, often: Math.log(often / 100), tones: new Set(CHORD_TONES[suffix].map((t) => pitchClass(root + t))) };
  });
  const heard = pulses.map((pulse) => {
    const here = notes.filter((n) => together(n, pulse) > 0);
    return states.map((s) => HEARD_WEIGHT * here.reduce((sum, n) => {
      const pc = pitchClass(n.midi);
      return sum + (together(n, pulse) / EIGHTH) * Math.log(s.tones.has(pc) ? NOTE.chord : own.has(pc) ? NOTE.key : NOTE.foreign);
    }, 0));
  });
  const move = (from: number, to: number, pulse: Pulse): number => {
    const change = pulse.place === 0 ? CHANGE.bar : pulse.pulses % 2 === 0 && pulse.place === pulse.pulses / 2 ? CHANGE.half : CHANGE.weak;
    if (from === to) return Math.log(1 - change);
    return Math.log(change) + states[to]!.often + (states[from]!.up === 7 && states[to]!.up === 0 ? Math.log(HOME_AFTER_FIFTH) : 0);
  };
  const forward: number[][] = [states.map((s, i) => s.often + heard[0]![i]!)];
  for (let p = 1; p < pulses.length; p++) forward.push(states.map((_, to) => heard[p]![to]! + logSum(states.map((_s, from) => forward[p - 1]![from]! + move(from, to, pulses[p]!)))));
  const backward: number[][] = new Array<number[]>(pulses.length);
  backward[pulses.length - 1] = states.map((s) => (s.up === 0 ? Math.log(HOME_AT_END) : 0));
  for (let p = pulses.length - 2; p >= 0; p--) backward[p] = states.map((_, from) => logSum(states.map((_s, to) => move(from, to, pulses[p + 1]!) + heard[p + 1]![to]! + backward[p + 1]![to]!)));
  return pulses.map((pulse, p) => {
    const both = states.map((_, i) => forward[p]![i]! + backward[p]![i]!);
    const all = logSum(both);
    const best = both.indexOf(Math.max(...both));
    return { pulse, root: states[best]!.root, suffix: states[best]!.suffix, sure: Math.exp(both[best]! - all) };
  });
}
