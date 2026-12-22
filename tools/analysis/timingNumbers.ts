/**
 * The guessed numbers that the timing lab's recordings can check (core_24, slice 2), as `guessedNumbers.ts` holds those a
 * backup can: read from the sessions the game writes while pieces are played (ft_Y_27 rule 1). Answers hang together by
 * session. `AX-3 provisional:` every `meant`, `NEAR_KEYS` and `NEAR_MS`.
 */
import { BOUNCE_MS, DOUBLE_PRESS_MS } from '../../src/core/judge/wait';
import { PULSE_RULES } from '../../src/core/learn/pulse';
import { median } from '../../src/core/median';
import { ROW_KIND, type LogRow, type LogSession } from '../../src/core/timing/midiLog';
import { DOUBLE_MS, reviewSession } from '../../src/core/timing/review';
import { NOTE_TRAINER_CHORD_WINDOW_MS } from '../../src/core/trainer/noteTrainer';
import type { Answer, GuessedNumber } from './realPlay';

/** A finger that slips strikes a key this close to the right one (semitones), within this time of it. */
const NEAR_KEYS = 2;
const NEAR_MS = 150;
/** Fewer notes with a due time, or clock messages, than this say nothing of a session. */
const LEAST_DUE = 10;
const LEAST_CLOCKS = 100;

const bySession = (sessions: readonly LogSession[], answers: (session: LogSession) => readonly Omit<Answer, 'on'>[]) =>
  sessions.flatMap((session, i) => answers(session).map((a) => ({ ...a, on: `${i}` })));

/** How long before or after a right key each wrong key beside it came. */
function slipsOf({ rows }: LogSession): number[] {
  const right = rows.filter((r) => r.kind === ROW_KIND.correct);
  const near = (wrong: LogRow) => right.filter((r) => r.b1 !== wrong.b1 && Math.abs(r.b1 - wrong.b1) <= NEAR_KEYS).map((r) => Math.abs(r.songMs - wrong.songMs));
  return rows.filter((r) => r.kind === ROW_KIND.wrong).map((wrong) => Math.min(Infinity, ...near(wrong))).filter((ms) => ms <= NEAR_MS);
}

export const TIMING_NUMBERS: readonly GuessedNumber<readonly LogSession[]>[] = [
  {
    id: 'press.double', doc: 'ft_0_08', by: 'share', unit: '%', least: 300, together: 0,
    today: () => `DOUBLE_PRESS_MS ${DOUBLE_PRESS_MS} ms, BOUNCE_MS ${BOUNCE_MS} ms`,
    measures: `keys struck again within ${DOUBLE_MS} ms and judged wrong, of the right keys`, meant: () => [0, 0.01],
    under: '', over: 'a second touch is judged a mistake too often: raise DOUBLE_PRESS_MS',
    read: (sessions) => new Map([['', bySession(sessions, (s) => {
      const { counts, findings } = reviewSession(s);
      return counts.correct === 0 ? [] : [{ value: findings.filter((f) => f.kind === 'double').length, of: counts.correct }];
    })]]),
  },
  {
    id: 'press.slip', doc: 'ft_0_17', by: 'share', unit: '%', least: 20,
    today: () => `NOTE_TRAINER_CHORD_WINDOW_MS ${NOTE_TRAINER_CHORD_WINDOW_MS} ms`,
    measures: 'of the wrong keys struck beside a right one, those inside the window that forgives them', meant: () => [0.8, 1],
    under: 'slips come further apart than the window: raise NOTE_TRAINER_CHORD_WINDOW_MS', over: '',
    read: (sessions) => new Map([['', bySession(sessions, (s) => slipsOf(s).map((ms) => ({ value: ms <= NOTE_TRAINER_CHORD_WINDOW_MS ? 1 : 0 })))]]),
  },
  {
    id: 'pulse.floor', doc: 'ft_1_64', by: 'middle', unit: 'ms', least: 5,
    today: () => `PULSE_RULES.floorMs ${PULSE_RULES.floorMs} ms`,
    measures: "spread of the keyboard's own clock as it reaches the game", meant: () => [0, PULSE_RULES.floorMs / 3],
    under: '', over: "the cable's jitter eats the narrowest band: raise PULSE_RULES.floorMs",
    read: (sessions) => new Map([['', bySession(sessions, ({ clock }) => (clock.sdMs === null || clock.count < LEAST_CLOCKS ? [] : [{ value: clock.sdMs }]))]]),
  },
  {
    id: 'tempo.offset', doc: 'core_01', by: 'middle', unit: 'ms', least: 8,
    today: () => "System config's delay of the keyboard, named in brackets",
    measures: "a Tempo pass's right keys against the beat, late above 0", meant: () => [-30, 30],
    under: 'keys are judged early: lower the delay by about this much', over: 'keys are judged late: raise the delay by about this much',
    read: (sessions) => {
      const parts = new Map<string, Answer[]>();
      bySession(sessions, (s) => {
        const late = s.rows.filter((r) => r.kind === ROW_KIND.correct && Number.isFinite(r.expectedMs)).map((r) => r.songMs - r.expectedMs);
        return late.length < LEAST_DUE ? [] : [{ value: median(late)! }];
      }).forEach((answer) => {
        const part = `${sessions[Number(answer.on)]!.context.midiLateMs ?? '0'} ms taken off`;
        parts.set(part, [...(parts.get(part) ?? []), answer]);
      });
      return parts;
    },
  },
];
