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

/** Pieces with a planted difficulty (logits, spread 1) and a length. */
export interface PlantedPiece {
  id: string;
  hard: number;
  bars: number;
  /** Written for one hand alone. */
  hand?: 'LH' | 'RH';
}

/**
 * One invented student's weeks with whole pieces (core_08 rule 26): four a day out of the eight met last, met roughly from easy
 * to hard as in life; every day the student has grown a little, a piece goes better each day it was played before, and each
 * day of a piece is a good one or a bad one. A hard piece is played slowly at first. `auto` marks the plays as simulated.
 */
export function plantedPieceDays(pieces: readonly PlantedPiece[], { weeks, seed, auto = true }: { weeks: number; seed: string; auto?: boolean }): PracticeLog {
  const random = new Random(seed);
  const level = 1.5 + 0.5 * gauss(random);
  const met = pieces.map((piece) => ({ piece, at: piece.hard + 0.8 * gauss(random), days: 0 })).sort((a, b) => a.at - b.at);
  const bars: BarPlay[] = [];
  for (let day = 0; day < weeks * 7; day++) {
    const last = Math.min(met.length, 5 + Math.floor((day * (met.length - 5)) / (weeks * 7)));
    const today = new Set(Array.from({ length: 4 }, () => random.int(Math.max(0, last - 8), last - 1)));
    [...today].forEach((which, turn) => {
      const own = met[which]!;
      const dayLuck = 0.4 * gauss(random);
      const tempoPercent = own.piece.hard > 0.3 && own.days < 3 ? 60 : 100;
      for (let bar = 0; bar < own.piece.bars; bar++) {
        const logit = level + (0.12 * day) / 7 - own.piece.hard - DAY_NOISE * gauss(random) + dayLuck + 0.5 * Math.log1p(own.days) - 0.9 * Math.log2(tempoPercent / 100);
        const right = 0.97 / (1 + Math.exp(-logit));
        const notes = random.int(3, 9);
        const firstTry = Array.from({ length: notes }, () => random.chance(right)).filter(Boolean).length;
        bars.push({ at: new Date(Date.UTC(2000, 0, 1 + day, 10, turn, bar % 60)).toISOString(), pieceId: own.piece.id, bar, notes, firstTry, timing: null, mode: 'wait', tempoPercent, section: null, misses: [], hands: Object.fromEntries((own.piece.hand ? [own.piece.hand] : ['LH', 'RH']).map((hand) => [hand, { notes, firstTry }])), ...(auto ? { auto: true } : {}) });
      }
      own.days++;
    });
  }
  return { bars };
}
