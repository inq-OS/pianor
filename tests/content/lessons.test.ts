// Covers ft_1_39.AC3, ft_1_39.AC5, ft_1_39.AC6 on every shipped lesson: each plays from its show to a gold medal
// by a student who reads every note right, on the staff it says, inside the keyboard it draws.
import { describe, expect, it } from 'vitest';
import catalogJson from '../../content/lessons/catalog.json';
import { spellingToMidi } from '../../src/core/chart/pitch';
import { loadCatalog } from '../../src/core/lessons/catalog';
import { lessonChart } from '../../src/core/lessons/chart';
import { keyboardRange } from '../../src/core/lessons/keyboard';
import { loadLessons, standingMarks, type LessonItem } from '../../src/core/lessons/lesson';
import { rhythmQuestion } from '../../src/core/lessons/rhythm';
import { LessonRun, playedSteps } from '../../src/core/lessons/run';
import { lessonSourceSchema } from '../../src/core/lessons/source';
import type { NoteEvent } from '../../src/core/judge/types';
import { BEAT_MS, soundsOf } from '../../src/core/lessons/sounds';
import { handRuns, runOf } from '../../src/core/rhythm';
import { isStringKey } from '../../src/core/text/strings';
import { LESSON_SOURCES, LESSONS } from '../../src/game/lessonContent';
import { shippedLessonJsons } from '../fixtures/shippedLessons';

const sources = shippedLessonJsons().map((json) => lessonSourceSchema.parse(json));

/** Whether the rhythm trainer's judge counts a bar whose every note is struck and held as written. */
function tappedAsWritten(item: LessonItem): boolean {
  const run = runOf(rhythmQuestion(item, 72));
  const key = (kind: 'on' | 'off', midi: number, timeMs: number) => run.key({ kind, midi, velocity: 80, timeMs, source: 'test' });
  key('on', 60, 0);
  const hands = handRuns(run), taps = hands.flatMap((hand, h) => hand.asked().map(({ from, to }, i) => {
    // notes are played on their own keys; two hands tap each on its side
    const midi = hands.length === 1 ? item.answer[i]! : hand.question.step === 'play' ? hand.question.chart.notes[i]!.midi : [72, 48][h]!;
    return [['on', midi, hand.transport.timeOfTick(from)!], ['off', midi, hand.transport.timeOfTick(to)! - 40]] as const;
  }));
  for (const [kind, midi, at] of taps.flat().sort((a, b) => a[2] - b[2])) key(kind, midi, at);
  run.advance(hands[0]!.transport.timeOfTick(hands[0]!.length)! + 1);
  return run.counts;
}

/** Plays a phrase whose touch is asked the way Kiur plays it, on the keyboard with touch. */
function playedAsWritten(run: LessonRun, item: LessonItem, from: number): void {
  const { sounds } = soundsOf(item);
  const keys = sounds.flatMap((s) => s.notes.map((i) => item.answer[i]!).flatMap((midi) => [
    { kind: 'on', midi, velocity: s.velocity, loudness: s.velocity / 127, timeMs: from + s.from * BEAT_MS },
    { kind: 'off', midi, velocity: 0, timeMs: from + s.to * BEAT_MS },
  ]));
  const last = keys.sort((a, b) => a.timeMs - b.timeMs).map((key) => run.press({ ...key, source: 'test' } as NoteEvent)).filter((said) => said.verdict !== 'ignored').at(-1);
  expect(last, item.spelled ? JSON.stringify(item.answer) : '').toMatchObject({ verdict: 'right', itemDone: true });
}

describe('the shipped lessons', () => {
  it('ft_1_39.AC6 every lesson file loads and is in the game', () => {
    expect(loadLessons(shippedLessonJsons(), loadCatalog(catalogJson), isStringKey)).toHaveLength(LESSONS.length);
    expect(sources.map((s) => s.id).sort()).toEqual([...LESSON_SOURCES.keys()].sort());
  });

  it.each(sources.map((s) => [s.id, s] as const))('ft_1_39.AC3 ft_1_39.AC5 %s runs to a gold medal, every note written as its key', (_, source) => {
    const range = keyboardRange(playedSteps(source));
    for (const seed of ['a', 'b', 'c']) {
      const run = new LessonRun(source, seed);
      const steps: string[] = [];
      for (let guard = 0; run.step() !== 'done'; guard++) {
        expect(guard).toBeLessThan(500);
        if (steps.at(-1) !== run.step()) steps.push(run.step());
        const now = run.current();
        if (!now) {
          run.next();
          continue;
        }
        if (now.rhythm) {
          run.bar({ counts: tappedAsWritten(now), ms: [guard] });
          continue;
        }
        const chart = lessonChart(now, run.asked());
        for (const note of chart.notes) expect(spellingToMidi(note.spelling)).toBe(note.midi);
        if (now.touch) {
          for (const midi of now.answer) expect(midi >= range.low && midi <= range.high, `${midi} on the keyboard`).toBe(true);
          playedAsWritten(run, now, guard * 20_000);
          continue;
        }
        // found by ear: it stands on the staff a moment
        if (now.heard && now.played === now.answer.length) {
          run.settle();
          continue;
        }
        const key = run.awaited()!.key;
        expect(key >= range.low && key <= range.high, `${key} on the keyboard`).toBe(true);
        run.press({ kind: 'on', midi: key, velocity: 80, timeMs: guard * 500 } as never);
      }
      // what does not fit on one staff is shown and copied in two rounds
      const rounds = ['playing-a-tune-by-ear', 'sonata-form', 'dances', 'figured-bass', 'modes', 'non-chord-tones', 'accompaniment-patterns', 'lines-and-spaces', 'hand-positions', 'chord-symbols', 'double-sharps-and-flats', 'five-finger-patterns', 'whole-tone-scale', 'thumb-under', 'scale-fingerings', 'arpeggio-fingerings', 'ninth-chords', 'motif-and-phrase', 'marcato-staccatissimo-portato', 'sudden-accents', 'tempo-words', 'changing-tempo', 'dal-segno-al-coda', 'octave-signs', 'courtesy-accidentals', 'grace-notes', 'appoggiatura', 'mordents', 'glissando', 'metronome-mark', 'odd-meters', 'other-tuplets', 'bar-repeats', 'simile', 'lead-sheet', 'hand-signs', 'two-voices', 'sustain-pedal', 'finding-a-heard-note', 'cadences-by-ear', 'major-or-minor-by-ear', 'a-hard-spot-slowly', 'sight-reading', 'sixteenth-notes'].includes(source.id) ? 2 : ['character-words', 'learning-a-piece-bar-by-bar'].includes(source.id) ? 3 : 1;
      expect(steps).toEqual([...Array.from({ length: rounds }, () => ['show', 'copy']).flat(), 'pitfall', 'try', 'playAlong', 'check']);
      expect(run.medal()).toBe('gold');
    }
  });

  it.each(sources.map((s) => [s.id, s] as const))('ft_1_39.AC6 %s marks only what its notes are, in a second show or pitfall too', (_, source) => {
    for (const block of source.steps.flatMap((step) => step.blocks)) if (block.type === 'staff') expect(standingMarks(block)).toEqual(block.marks);
  });

  it.each(sources.map((s) => [s.id, s] as const))('%s has six phrases to read or more, none written twice', (_, source) => {
    const task = source.steps.flatMap((s) => s.blocks).find((b) => b.type === 'task' && b.items?.kind === 'read');
    if (task?.type !== 'task' || task.items?.kind !== 'read') return;
    const phrases = task.items.of.map((p) => `${p.fifths ?? 0} ${p.notes} ${p.words?.map(([, word]) => word).join() ?? ''}`);
    expect(new Set(phrases).size).toBe(phrases.length);
    // a piece put together from its bars is not drawn from
    if (!task.items.inOrder) expect(phrases.length).toBeGreaterThanOrEqual(6);
  });
});
