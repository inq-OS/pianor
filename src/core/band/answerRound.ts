/**
 * What the traveler asks (ft_1_83 rule 1): an answer to a phrase. Two bars of one of their ballads sound on the guitar and stop
 * in the air; the student makes up the two that answer, in the same rhythm, and brings them home. First only the answer's end is
 * missing, then all of it, then all of it in a key with a sharp or a flat. Which keys are right is what an ending of one's own
 * takes (ft_1_75), and no note stands three times running. The questions stand in `content/band/questions.json`. Pure.
 */
import { z } from 'zod';
import { chartSchema, PPQ, type Chart, type ChartNote } from '../chart';
import { diatonicIndex, spellingToMidi, type Spelling } from '../chart/pitch.ts';
import { openSpellings, type ChosenEnding } from '../ending';
import { Random } from '../random';
import { callChart, callSchema, drawCall, type BirdCall } from './birdCall.ts';

export type Question = BirdCall;

export const questionsSchema = z.strictObject({ schemaVersion: z.literal(1), questions: z.array(callSchema) });

/** How many letters a note of the answer may lie from the one before it: a fifth. */
const REACH = 4;

/** The question and its answer on one line. The answer's notes are stand-ins, each near the question's own, so it can be asked for. */
export function answerRound(questions: readonly Question[], counted: number, seed: string, last?: string): ChosenEnding | null {
  const question = drawCall(questions, counted, new Random(`answer#${seed}`), last);
  if (!question) return null;
  const asks = callChart(question), length = asks.bars.at(-1)!.endTick, { length: bars } = asks.bars;
  const answer = answerRhythm(asks).map((n) => ({ ...n, tick: n.tick + length, bar: n.bar + bars }));
  const given = counted === 0 ? answer.filter((n) => n.bar === bars) : [];
  const written = chartSchema.parse({
    ...asks, notes: [...asks.notes, ...answer],
    bars: [...asks.bars, ...asks.bars.map((b) => ({ index: b.index + bars, startTick: b.startTick + length, endTick: b.endTick + length }))],
  });
  const round: ChosenEnding = {
    piece: question.tune, bars: { from: 0, to: bars * 2 - 1 }, written, move: REACH, varied: true,
    missing: answer.slice(given.length).map((_, i) => asks.notes.length + given.length + i),
  };
  return { ...round, written: withAnswer(round, answer) };
}

/** The question's rhythm as its answer has it: the last beat is one note, so the answer comes to rest. */
function answerRhythm({ notes, bars, meterMap }: Chart): ChartNote[] {
  const end = bars.at(-1)!.endTick, beat = (PPQ * 4) / meterMap[0]!.den, from = end - beat * (meterMap[0]!.den === 8 ? 3 : 1);
  const kept = notes.filter((n) => n.tick <= from), last = kept.at(-1)!;
  return [...kept.slice(0, -1), { ...last, dur: end - last.tick }];
}

/** The round's chart with a right note in each missing place: of those open there, the one nearest the question's. */
function withAnswer(round: ChosenEnding, answer: readonly ChartNote[]): Chart {
  const placed: Spelling[] = [];
  for (const i of round.missing) {
    const near = diatonicIndex(answer[i - (round.written.notes.length - answer.length)]!.spelling);
    placed.push(openSpellings(round, placed).reduce((best, s) => (Math.abs(diatonicIndex(s) - near) < Math.abs(diatonicIndex(best) - near) ? s : best)));
  }
  const notes = round.written.notes.map((n, i) => { const s = placed[round.missing.indexOf(i)]; return s ? { ...n, spelling: s, midi: spellingToMidi(s) } : n; });
  const midis = notes.map((n) => n.midi);
  return { ...round.written, notes, range: { low: Math.min(...midis), high: Math.max(...midis) } };
}
