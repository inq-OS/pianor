/**
 * The student's left hand under a tune of the band (ft_1_83 rule 7, step 4): which keys belong to one chord, at which place it
 * stands and at what pace the band goes on from it. Pure; the times are the song clock's.
 */
import { followRate } from '../judge/timing.ts';
import { LEAD_RULES, type Lead } from './following.ts';

/** `AX-3 provisional:` how long the band waits for the other keys of a chord, unless `enough` are down; how long after its first key one still joins it, and while a key of it is down up to which share of its length (a small hand rolls its chords); and how many times its length a chord may last before it counts as a pause to think. */
export const CHORD_RULES = { settleMs: 70, enough: 3, gatherMs: 250, held: 0.5, pause: 1.6 } as const;

/** What the band is to do now: go on from `place` with the chord just given (`first`), or take the key in that joined it. */
export interface ChordTaken {
  readonly place: number;
  readonly first: boolean;
  /** How fast the band goes, times the pace set. */
  readonly rate: number;
}

export class ChordPlay {
  /** The keys at each place: those just given, else the ones of the time before; none where there never were any. */
  readonly keys: number[][];
  private next = 0;
  private rate = 1;
  private readonly down = new Set<number>();
  /** The place whose chord the band has gone on from, before the last one given. */
  private before: number | null = null;
  private last: { place: number; at: number; told: 'nothing' | 'first' | 'all' } | null = null;

  /** `lengths`: how long each place lasts at the pace set, in ms. */
  constructor(private readonly lengths: readonly number[], kept: readonly (readonly number[])[] = []) {
    this.keys = lengths.map((_, i) => [...(kept[i] ?? [])]);
  }

  /** The place the next chord goes to; null after the last. */
  get awaited(): number | null {
    return this.next < this.lengths.length ? this.next : null;
  }

  /** Where the band stands, in places: a chord it has not taken yet (`take`) is still awaited, or what falls together with it would sound without it. */
  get lead(): Lead {
    const { last } = this;
    return last?.told === 'nothing' ? { played: this.before, awaited: last.place } : { played: last?.place ?? null, awaited: this.awaited };
  }

  press(midi: number, at: number): void {
    const { last } = this, own = last ? this.keys[last.place]! : [], held = own.some((key) => this.down.has(key));
    this.down.add(midi);
    if (last && at - last.at <= Math.max(CHORD_RULES.gatherMs, held ? (this.lengths[last.place]! / this.rate) * CHORD_RULES.held : 0)) {
      // a finger that bounces gives nothing new
      if (own.includes(midi) && at - last.at <= CHORD_RULES.gatherMs) return;
      if (!own.includes(midi)) {
        this.keys[last.place] = [...own, midi].sort((a, b) => a - b);
        if (last.told === 'all') last.told = 'first';
        return;
      }
    }
    if (this.awaited === null) return;
    if (last) {
      const length = this.lengths[last.place]! / this.rate, took = at - last.at;
      if (took <= length * CHORD_RULES.pause) this.rate = followRate(this.rate, this.lengths[last.place]! / took, LEAD_RULES);
    }
    this.before = last?.place ?? null;
    this.keys[this.next] = [midi];
    this.last = { place: this.next++, at, told: 'nothing' };
  }

  release(midi: number): void {
    this.down.delete(midi);
  }

  /** The next chord goes to `place`, whatever was given there; the pace stays. */
  goTo(place: number): void {
    this.next = place;
    this.last = null;
  }

  /** What there is for the band to do at `now`; null where there is nothing new. */
  take(now: number): ChordTaken | null {
    const { last } = this;
    if (!last || last.told === 'all') return null;
    const first = last.told === 'nothing';
    if (first && this.keys[last.place]!.length < CHORD_RULES.enough && now - last.at < CHORD_RULES.settleMs) return null;
    last.told = 'all';
    return { place: last.place, first, rate: this.rate };
  }
}
