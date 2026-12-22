/**
 * Practice logs of invented students on bars whose difficulty is planted (core_08 rule 23): what `playedDifficulty.ts` must find
 * again, and how many days of play it takes to find it. The planted difficulty never comes from the game's own score, so
 * finding it proves the tool and nothing about the score. Entries are the game's own `BarPlay`, marked `auto`. Seeded.
 */
import type { BarPlay, PracticeLog } from '../../src/core/progression/practiceLog';
import { Random } from '../../src/core/random';

export interface Planted {
  /** Bars in the piece, each with a difficulty of its own (logits, spread 1). */
  hard: number[];
  /** One log a student. */
  logs: PracticeLog[];
}

const gauss = (r: Random) => Math.sqrt(-2 * Math.log(1 - r.next())) * Math.cos(2 * Math.PI * r.next());

/** How far a day's play of a bar strays from what the student can (logits). */
const DAY_NOISE = 0.5;

/**
 * `students` play every bar of one piece once a day for `days` days, slower at first where a bar is hard for them, as people do. Every
 * day is a little better or worse for each bar, bars get easier with days, and a few keys in a hundred go wrong whatever is known.
 */
export function plantedPlays({ bars, students, days, seed, pieceId = 'planted', dayNoise = DAY_NOISE }: { bars: number; students: number; days: number; seed: string; pieceId?: string; dayNoise?: number }): Planted {
  const random = new Random(seed);
  const hard = Array.from({ length: bars }, () => gauss(random));
  const logs = Array.from({ length: students }, (): PracticeLog => {
    const level = 1.2 + 0.6 * gauss(random), learns = 0.4 + 0.2 * random.next();
    const plays: BarPlay[] = [];
    for (let day = 0; day < days; day++) {
      // the whole piece at one speed, or the harder half slower: speed goes with difficulty, which a plain share of right keys would miss
      const slow = random.next() < 0.7;
      hard.forEach((h, bar) => {
        const tempoPercent = slow && h > 0 ? 50 : 100;
        const logit = level - h - 0.9 * Math.log2(tempoPercent / 100) + learns * Math.log1p(day) + dayNoise * gauss(random);
        const right = 0.97 / (1 + Math.exp(-logit));
        const notes = random.int(3, 9);
        const firstTry = Array.from({ length: notes }, () => random.chance(right)).filter(Boolean).length;
        plays.push({ at: new Date(Date.UTC(2000, 0, 1 + day, 10, 0, bar)).toISOString(), pieceId, bar, notes, firstTry, timing: null, mode: 'wait', tempoPercent, section: null, misses: [], auto: true });
      });
    }
    return { bars: plays };
  });
  return { hard, logs };
}

/** A score of the planted bars that is off by `noise` of their spread, on a scale of its own: what the plays have to mend. */
export function roughScore(hard: readonly number[], seed: string, noise = 0.75): number[] {
  const random = new Random(`score ${seed}`);
  return hard.map((h) => 10 + 4 * (h + noise * gauss(random)));
}
