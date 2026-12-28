// Covers ft_1_39.AC13: rhythm in a lesson, its text, its bars and how a bar ends an item.
import { describe, expect, it } from 'vitest';
import catalogJson from '../../../content/lessons/catalog.json';
import dottedNotes from '../../../content/lessons/dotted-notes.json';
import eighthNotes from '../../../content/lessons/eighth-notes.json';
import noteValues from '../../../content/lessons/note-values.json';
import rests from '../../../content/lessons/rests.json';
import type { NoteEvent } from '../judge';
import { lessonGenerators } from '../plans/testRun';
import { lessonCards } from '../recall/cards';
import { placesOf, RhythmRun, runOf, TAP_MIDI } from '../rhythm';
import { isStringKey } from '../text/strings';
import { loadCatalog } from './catalog';
import { keyboardOn } from './keyboard';
import { lessonItems, loadLessons } from './lesson';
import { beatsFor, isRhythm, parseRhythm, rhythmItems, rhythmQuestion, strikes } from './rhythm';
import { LESSON_RULES, LessonRun, playedSteps } from './run';
import { lessonSourceSchema } from './source';

const source = lessonSourceSchema.parse(rests);
const right = { counts: true, ms: [0, 1, 2] }, missed = { counts: false, ms: [] };
const on = (midi: number, timeMs: number): NoteEvent => ({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' });
/** A run at `step`, every bar before it played right. */
function runAt(step: string, pay?: ConstructorParameters<typeof LessonRun>[2]): LessonRun {
  const run = new LessonRun(source, 'seed', pay);
  run.next();
  while (run.step() !== step) run.bar(right);
  return run;
}

describe('rhythm as text', () => {
  it('ft_1_39.AC13 reads lengths, dots, rests and ties, bar by bar', () => {
    expect(parseRhythm('4. 8 r4 4 | 2~ 2')).toEqual([
      { lengths: [{ ticks: 720, rest: false }, { ticks: 240, rest: false }, { ticks: 480, rest: true }, { ticks: 480, rest: false }] },
      { lengths: [{ ticks: 960, rest: false, tie: true }, { ticks: 960, rest: false }] },
    ]);
  });

  it('ft_1_39.AC13 reads a second dot as half of the first', () => {
    expect(parseRhythm('2.. 8 | 4.. 16 2').map((bar) => bar.lengths.map((l) => l.ticks))).toEqual([[1680, 240], [840, 120, 960]]);
    for (const text of ['2.. 4', '2... 16', '8t.. 4']) expect(isRhythm(text), text).toBe(false);
  });

  it('refuses a length it does not know, a bar that is not four beats, a rest tied, and a bar with nothing to strike', () => {
    for (const text of ['4 4 4', '4 4 4 4 4', '3 4 4', '4 4 r4~ 4', 'r1', '', '4 4 2 |', '4 4 2~']) expect(isRhythm(text), text).toBe(false);
    expect(isRhythm('4 4 2 | 1')).toBe(true);
  });

  it('ft_1_39.AC13 reads a meter from its bar on, and measures joined into one bar', () => {
    expect(parseRhythm('2 2 | 3/4: 2 4 | 4 4 4 + 2 4 | 2/4: 2 | 4/4: 1').map((b) => [b.meter?.num, b.lengths.length])).toEqual([[undefined, 2], [3, 2], [3, 5], [2, 1], [undefined, 1]]);
    for (const text of ['3/4: 4 4 4 4', '2/4: 2 4', '7/4: 1 2 4', '5/4: 1', '3/8: 4', '7/8: 2.. 8', '3/4 2 4', '3/4: 2 + 4 4 4 4', '4 4 2 +', '1 + 1 + 1 + 1 + 1']) expect(isRhythm(text), text).toBe(false);
  });

  it('ft_1_39.AC13 takes a tie over the bar line of one bar, but not out of it nor into a rest', () => {
    const [item] = rhythmItems('4 4 2~ + 4 4 2');
    expect(item!.answer).toHaveLength(5);
    expect(rhythmQuestion(item!, 60).chart).toMatchObject({ bars: [{ startTick: 0 }, { startTick: 1920, endTick: 3840 }], notes: [{ bar: 0 }, { bar: 0 }, { bar: 0, tieNext: true }, { bar: 1, tick: 1920 }, { bar: 1 }, { bar: 1 }] });
    for (const text of ['4 4 2~ | 4 4 2', '4 4 2~ + r4 4 2']) expect(isRhythm(text), text).toBe(false);
  });

  it('ft_1_39.AC13 reads the measures in brackets as those with no click, after one that has it', () => {
    expect(parseRhythm('4 4 2 + (2 2) + (1)')[0]!.clicked).toBe(1);
    expect(parseRhythm('4 4 2 + 2 2')[0]!.clicked).toBeUndefined();
    for (const text of ['(4 4 2)', '(2 2) + 1', '2 2 + (1) + 1', '2 2 + (1', '2 2 + 1)']) expect(isRhythm(text), text).toBe(false);
  });

  it('ft_1_39.AC13 reads three triplet eighths on one beat, and no fewer nor off it', () => {
    const [item] = rhythmItems('8t 8t 8t 4 8t 8t 8t 4');
    expect(rhythmQuestion(item!, 60).chart.tuplets).toMatchObject([{ startTick: 0, actual: 3 }, { startTick: 960, actual: 3 }]);
    for (const text of ['8t 8t 4 2 8', '8 8t 8t 8t 8 2', '8t 8t 8 8t 8 2', '8t. 8t 2 4']) expect(isRhythm(text), text).toBe(false);
  });

  it('ft_1_39.AC13 reads two eighths in the time of three, and five or six sixteenths on a beat, as one group each', () => {
    const tuplets = (text: string) => rhythmQuestion(rhythmItems(text)[0]!, 60).chart.tuplets?.map((t) => [t.startTick, t.actual, t.normal]);
    expect(tuplets('6/8: 8d 8d 8 8 8')).toEqual([[0, 2, 3]]);
    expect(tuplets('4 16q 16q 16q 16q 16q 2')).toEqual([[480, 5, 4]]);
    expect(tuplets('16s 16s 16s 16s 16s 16s 8t 8t 8t 2')).toEqual([[0, 6, 4], [480, 3, 2]]);
    for (const text of ['8d 8d 2 8', '6/8: 8d 8 8d 8', '6/8: 8t 8t 8t 8 4.', '16q 16q 16q 16q 4 2', '6/8: 8 8d 8d 4']) expect(isRhythm(text), text).toBe(false);
  });

  it('ft_1_39.AC13 reads a meter with its groups named, and asks quick notes slower and beats of an eighth faster', () => {
    const [plain, turned] = rhythmItems('7/8: 4 4 4. | 3+2+2/8: 4. 4 4');
    expect(rhythmQuestion(plain!, 60).chart.meterMap[0]).toMatchObject({ num: 7, den: 8 });
    expect(rhythmQuestion(turned!, 60).chart.meterMap[0]).toMatchObject({ num: 7, den: 8, groups: [3, 2, 2] });
    const beats = (text: string) => beatsFor(rhythmItems(text)[0]!, 72);
    expect([beats('4 4 2'), beats('7/8: 4 4 4.'), beats('6/8: 4. 4.')]).toEqual([72, 144, 72]);
    expect(beats('32 32 32 32 32 32 32 32 4 2')).toBeLessThan(45);
  });

  it('ft_1_39.AC13 asks sixteenth notes at a pace a beginner can tap, in 3/8 too, and no slower where eighths are the quickest', () => {
    const beats = (text: string) => beatsFor(rhythmItems(text)[0]!, 72);
    expect([beats('2/4: 16 16 16 16 4'), beats('2/4: 8. 16 4'), beats('2/4: 8 8 8 8')]).toEqual([60, 60, 72]);
    expect([beats('3/8: 8 16 16 8'), beats('3/8: 8 8 8')]).toEqual([120, 144]);
  });

  it('ft_1_39.AC13 reads a repeated bar and rests of many bars, written as their signs', () => {
    const { chart } = rhythmQuestion(rhythmItems('4 8 8 2 + % + % + 1')[0]!, 60);
    expect([chart.notes.length, chart.barRepeats]).toEqual([13, [{ track: 'play', bar: 1 }, { track: 'play', bar: 2 }]]);
    expect(rhythmQuestion(rhythmItems('4 4 2 + r1 + r1 + 1')[0]!, 60).chart.restRuns).toEqual([{ startBar: 1, endBar: 2 }]);
    expect(rhythmQuestion(rhythmItems('4 4 2 + r1 + 1')[0]!, 60).chart.restRuns).toBeUndefined();
    for (const text of ['% + 1', '%', '4 4 2 | %']) expect(isRhythm(text), text).toBe(false);
  });

  it('ft_1_39.AC13 judges the quickest notes in their time', () => {
    for (const text of ['32 32 32 32 8 4 2', '4 16q 16q 16q 16q 16q 2', '16s 16s 16s 16s 16s 16s 4 2', '6/8: 8d 8d 4.', '2+3/4: 2 2.', '7/8: 8 8 4 4.']) {
      const [item] = rhythmItems(text), beats = beatsFor(item!, 72), play = (late: (i: number) => number) => {
        const run = new RhythmRun(rhythmQuestion(item!, beats));
        run.key(on(TAP_MIDI, 0));
        const { chart } = run.question, ms = (tick: number) => run.transport.timeOfTick(tick)!;
        chart.notes.forEach((note, i) => { run.key(on(TAP_MIDI, ms(note.tick) + late(i))); run.key({ ...on(TAP_MIDI, ms(note.tick + note.dur * 0.9)), kind: 'off' }); });
        run.advance(ms(chart.bars.at(-1)!.endTick) + 2000);
        return run.counts;
      };
      expect(play(() => 0), text).toBe(true);
      expect(play((i) => (i % 2 === 0 ? 0 : 30)), text).toBe(true);
    }
  });

  it('ft_1_39.AC13 writes 2/2 under its sign where the bar says so, and asks it as 2/2', () => {
    const [numbers, sign] = rhythmItems('2/2: 2 4 4 | cut: 2 4 4').map((item) => rhythmQuestion(item, 60).chart);
    expect(numbers!.meterMap).toEqual([{ tick: 0, num: 2, den: 2 }]);
    expect(sign!.meterMap).toEqual([{ tick: 0, num: 2, den: 2, sign: 'cut' }]);
    expect(sign!.tempoMap).toEqual(numbers!.tempoMap);
    expect(isRhythm('cut: 2. 2')).toBe(false);
  });
  it('ft_1_39.AC13 reads 2/2 and the meters of three eighths to a beat, and asks each at the same beats a minute', () => {
    const quarters = ['4 4 4 4', '2/2: 2 2', '6/8: 4. 8 8 8', '9/8: 4. 4 8 4.', '12/8: 2. 4 8 4.'].map((text) => {
      const { chart } = rhythmQuestion(rhythmItems(text)[0]!, 72);
      return [`${chart.meterMap[0]!.num}/${chart.meterMap[0]!.den}`, chart.tempoMap[0]!.bpm, chart.bars.length];
    });
    expect(quarters).toEqual([['4/4', 72, 1], ['2/2', 144, 1], ['6/8', 108, 1], ['9/8', 108, 1], ['12/8', 108, 1]]);
    for (const text of ['6/8: 2 2', '6/8: 8t 8t 8t 4. 8', '2/2: 2. 2']) expect(isRhythm(text), text).toBe(false);
  });

  it('ft_1_39.AC13 reads a pick-up, whose beats its last measure gives back, and no silent click with one', () => {
    const [item] = rhythmItems('3/4: 4 ^ 2 4 + 2');
    expect(item!.rhythm).toMatchObject({ pickup: 480 });
    const { chart } = rhythmQuestion(item!, 60);
    expect(chart.bars.map((b) => b.endTick)).toEqual([480, 1920, 2880]);
    expect(chart.notes.map((n) => n.bar)).toEqual([0, 1, 1, 2]);
    for (const text of ['3/4: 4 ^ 2 4 + 2.', '3/4: 2. ^ 2 4 + 2', '3/4: 4 ^ 2 4 + (2)', '3/4: ^ 2 4 + 2', '4 ^ 1 + 1 + 1 + 2.']) expect(isRhythm(text), text).toBe(false);
    expect(isRhythm('8 ^ 4 4 4 4 + 4 4 4 8')).toBe(true);
  });

  it('ft_1_39.AC13 makes one item a bar, tapped on one line, or played with its own notes', () => {
    expect(rhythmItems('4 r4 2 | 1').map((i) => i.answer)).toEqual([[TAP_MIDI, TAP_MIDI], [TAP_MIDI]]);
    const played = rhythmItems('4 4 2 | 1', [60, 62, 64, 65]);
    expect(played.map((i) => i.answer)).toEqual([[60, 62, 64], [65]]);
    expect(rhythmQuestion(played[0]!, 60)).toMatchObject({ step: 'play', chart: { notes: [{ midi: 60, tick: 0 }, { midi: 62, tick: 480 }, { midi: 64, tick: 960, dur: 960 }] } });
    expect(rhythmQuestion(played[0]!, 60, true).step).toBe('hear');
  });

  it('never asks the same bar twice in a row', () => {
    const items = lessonItems({ kind: 'rhythm', bars: ['4 4 2', '2 4 4', '1'] }, 'seed', 60).map((i) => JSON.stringify(i.rhythm!.lengths));
    expect(items.every((bar, i) => i === 0 || bar !== items[i - 1])).toBe(true);
    expect(new Set(items).size).toBe(3);
  });
});

describe('a lesson on rhythm (ft_1_39.AC13)', () => {
  it('ft_1_39.AC13 asks its bars one by one through its steps, no key lit and no keyboard under the staff', () => {
    const run = new LessonRun(source, 'seed');
    expect(playedSteps(source).some(keyboardOn)).toBe(false);
    run.next();
    expect(run.step()).toBe('copy');
    expect(run.lit()).toEqual([]);
    expect(run.awaited()).toBeNull();
    // a key is no answer here: the bar is
    expect(run.press(on(60, 0)).verdict).toBe('ignored');
    const names = new Set<string>();
    for (let i = 0; i < 3; i++) {
      names.add(run.barAsked()!);
      expect(run.step()).toBe('copy');
      expect(run.bar(right).verdict).toBe('right');
    }
    expect(names.size).toBe(3);
    expect(run.step()).toBe('pitfall');
  });

  it('ft_1_39.AC13 a bar that does not count is asked again and empties Try\'s clean run', () => {
    const run = runAt('try');
    expect(run.numbered()).toBe(true);
    run.bar(right);
    run.bar(right);
    expect(run.numbered()).toBe(false);
    expect(run.cleanRun()).toBe(2);
    const { rhythm } = run.current()!, before = run.barAsked();
    expect(run.bar(missed)).toEqual({ verdict: 'missed' });
    expect(run.cleanRun()).toBe(0);
    expect(run.current()!.rhythm).toEqual(rhythm);
    expect(run.barAsked()).not.toBe(before);
    // the numbers come back to help
    expect(run.numbered()).toBe(true);
    run.bar(right);
    for (let i = 0; i < LESSON_RULES.rhythmRun; i++) run.bar(right);
    expect(run.step()).toBe('playAlong');
  });

  it('ft_1_39.AC13 the check has no numbers and its medal comes from the bars right the first time', () => {
    const run = runAt('check');
    expect(run.numbered()).toBe(false);
    run.bar(missed);
    while (run.step() === 'check') run.bar(right);
    expect(run.checkScore()).toEqual({ firstTry: 4, of: 5 });
    expect(run.medal()).toBe('silver');
  });

  it('ft_0_10.AC17 a bar is paid once, by its lengths', () => {
    const paid: string[] = [];
    const run = runAt('pitfall', (item) => { paid.push(item); return 1; });
    paid.length = 0;
    run.bar(missed);
    run.bar(right);
    expect(paid).toEqual(['lesson:rests:480-r480-960']);
  });

  it('ft_0_10.AC17 the same lengths in another meter, or with the click gone, are another bar', () => {
    const paid = ['4/4: 4 4 4 4 + 4 4 4 4', '2/4: 4 4 + 4 4 + 4 4 + 4 4', '2/2: 4 4 4 4 + 4 4 4 4', '4 ^ 4 4 4 4 + 4 4 4', '4 4 4 4 + (4 4 4 4)'].map((rhythm) => {
      let name = '';
      const source = lessonSourceSchema.parse({ ...rests, steps: [{ kind: 'copy', blocks: [{ type: 'staff', notes: Array(8).fill(71), marks: [], rhythm }, { type: 'task' }] }] });
      new LessonRun(source, 'seed', (item) => { name = item; return 1; }).bar(right);
      return name;
    });
    expect(new Set(paid).size).toBe(5);
  });

  it('every bar of the lessons is one the trainer\'s judge counts when it is tapped as written', () => {
    for (const item of [...rhythmItems('4 4 4 4 | 2 2 | 1 | 4. 8 4. 8 | 8 8 8 8 2 | r4 4 4 4 | 2 r2 | 4 ^ 2 2 + 2. | 4 4 4 ^ 1~ + 4 | 8 ^ 4 4 4 4 + 4 4 4 r8 | 2/2: 2 4 4 | 6/8: 8 8 8 4. | 4 8 4 8 | 8 ^ 4 8 4 8 + 4. 4 | 9/8: 4. 4. 4. | 12/8: 2. 4 8 4.')]) {
      const run = new RhythmRun(rhythmQuestion(item, 72));
      run.key(on(60, 0));
      for (const { from, to } of run.asked()) {
        run.key(on(60, run.transport.timeOfTick(from)!));
        run.key({ ...on(60, run.transport.timeOfTick(to)! - 40), kind: 'off' });
      }
      run.advance(run.transport.timeOfTick(run.length)! + 1);
      expect(run.counts, run.question.bar.id).toBe(true);
    }
  });

  it('ft_1_39.AC13 the check asks every new sign whatever the draw, and never the same bar twice in a row', () => {
    const signs: [unknown, string, (l: { ticks: number; rest: boolean }) => boolean][] = [
      [noteValues, 'whole note', (l) => l.ticks === 1920], [rests, 'half rest', (l) => l.rest && l.ticks === 960],
      [eighthNotes, 'eighth note', (l) => l.ticks === 240], [dottedNotes, 'dotted half', (l) => l.ticks === 1440], [dottedNotes, 'dotted quarter', (l) => l.ticks === 720],
    ];
    for (const [raw, id, sign] of signs) {
      const [lesson] = loadLessons([raw], loadCatalog(catalogJson), isStringKey);
      for (let seed = 0; seed < 60; seed++) {
        const items = lessonItems(lesson!.check.items, `${seed}`, lesson!.check.count);
        expect(items.some((q) => q.rhythm!.lengths.some(sign)), `${id} ${seed}`).toBe(true);
        const many = lessonItems(lesson!.check.items, `${seed}`, 14).map((q) => JSON.stringify(q.rhythm));
        expect(many.every((bar, i) => bar !== many[i - 1])).toBe(true);
      }
    }
  });

  it('leaves its later reviews to the rhythm trainer: no recall card, and no test item', () => {
    const [lesson] = loadLessons([noteValues], loadCatalog(catalogJson), isStringKey);
    expect(lessonCards(lesson!, '2000-01-01T00:00:00.000Z', 1)).toEqual([]);
    expect(lessonGenerators([lesson!]).size).toBe(0);
  });

  it('refuses a rhythm that does not strike the notes it stands with', () => {
    const wrong = JSON.parse(JSON.stringify(noteValues).replace('[71,71,71]', '[71,71]')) as unknown;
    expect(() => loadLessons([wrong], loadCatalog(catalogJson), isStringKey)).toThrow(/does not strike/);
  });

  const written = (steps: unknown[]) => new LessonRun(lessonSourceSchema.parse({ ...rests, steps }), 'seed');
  const bars = { type: 'staff', notes: [71, 71], marks: [], rhythm: '2 2' }, task = { type: 'task' };

  it('a step with keys or a sound of its own asks those, not the bars before it', () => {
    const run = written([{ kind: 'copy', blocks: [bars, task] }, { kind: 'copy', blocks: [{ type: 'keys', notes: [60] }, task] }, { kind: 'copy', blocks: [task] }]);
    run.bar(right);
    expect([run.barAsked(), run.current()!.answer]).toEqual([null, [60]]);
    run.press(on(60, 0));
    // with nothing of its own it asks the staff before it again
    expect(run.barAsked()).not.toBeNull();
  });

  it('a rhythm that no longer strikes the notes a teacher changed gives way to them', () => {
    const run = written([{ kind: 'playAlong', blocks: [{ ...bars, notes: [60, 62, 64] }, task] }]);
    expect([run.barAsked(), run.current()!.answer]).toEqual([null, [60, 62, 64]]);
  });

  it('a new batch of bars does not open with the bar just asked', () => {
    const items = { kind: 'rhythm' as const, bars: ['4 4 2', '2 4 4', '1'] }, [last] = rhythmItems('1');
    for (let seed = 0; seed < 50; seed++) expect(lessonItems(items, `${seed}`, 1, last)[0]!.rhythm).not.toEqual(last!.rhythm);
  });
});

describe('swing and both hands', () => {
  const run = (text: string) => runOf(rhythmQuestion(rhythmItems(text)[0]!, 60));
  const on = (midi: number, timeMs: number) => ({ kind: 'on' as const, midi, velocity: 80, timeMs, source: 'test' });
  const off = (midi: number, timeMs: number) => ({ ...on(midi, timeMs), kind: 'off' as const, velocity: 0 });
  /** Taps a bar at 60 beats a minute, its second eighths `share` of a beat after the first. */
  function tapped(text: string, share: number): { counts: boolean; marks: readonly string[] } {
    const bar = run(text) as RhythmRun;
    bar.key(on(60, 0));
    const start = bar.transport.timeOfTick(0)!;
    for (const { from, to } of placesOf(bar.question.chart).sounds) {
      const at = (tick: number) => start + (Math.floor(tick / 480) + (tick % 480 === 0 ? 0 : share)) * 1000;
      bar.key(on(60, at(from)));
      bar.key(off(60, at(to) - 40));
    }
    bar.advance(start + 4001);
    return { counts: bar.counts, marks: bar.marks() };
  }

  it('ft_1_39.AC13 a swung bar counts long and short, and tells an even pair as early', () => {
    expect(tapped('swing: 8 8 4 8 8 4', 2 / 3).counts).toBe(true);
    expect(tapped('swing: 8 8 4 8 8 4', 1 / 2)).toEqual({ counts: false, marks: ['right', 'early', 'right', 'right', 'early', 'right'] });
    expect(tapped('even: 8 8 4 8 8 4', 1 / 2).counts).toBe(true);
    expect(tapped('even: 8 8 4 8 8 4', 2 / 3).marks[1]).toBe('late');
  });

  it('ft_1_39.AC13 refuses a pick-up in a bar asked for its feel, whose swing would start off the beat', () => {
    expect([isRhythm('swing: 8 8 4 8 8 4'), isRhythm('8 ^ 8 8 4 4 8'), isRhythm('swing: 8 ^ 8 8 4 4 8'), isRhythm('even: 8 ^ 8 8 4 4 8')]).toEqual([true, true, false, false]);
  });

  it('ft_1_39.AC13 a bar of two hands takes each hand on its own side of the keyboard', () => {
    const [item] = rhythmItems('3/4: 4 4 4 // 4. 4.');
    expect(item!.answer).toHaveLength(5);
    const tap = (left: number) => {
      const bar = runOf(rhythmQuestion(item!, 60));
      bar.key(on(60, 0));
      const start = bar.transport.timeOfTick(0)!;
      for (const [midi, from] of [[72, 0], [left, 0], [72, 1000], [left, 1500], [72, 2000]] as const) bar.key(on(midi, start + from));
      for (const midi of [72, left]) bar.key(off(midi, start + 2950));
      bar.advance(start + 3001);
      return bar.counts;
    };
    expect(tap(48)).toBe(true);
    // both rhythms with one hand
    expect(tap(74)).toBe(false);
  });

  it('refuses a left hand that is no whole measure', () => {
    for (const text of ['4 4 4 4 // 4 4', '4 ^ 4 4 4 // 1', '4 4 4 4 // r1', '1 // 1 // 1']) expect(isRhythm(text)).toBe(false);
    expect(strikes('3/4: 4 4 4 // 4. 4. | 2. // 4 4 4', [60, 62, 64, 48, 50, 60, 48, 50, 52])).toBe(true);
  });
});

it('refuses a swing in a meter of eighths, and a group of none', () => {
  for (const text of ['swing: 7/8: 4 4 4.', 'swing: 6/8: 4. 4.', '0+5/4: 4 4 4 2', '5+0/8: 4 4.']) expect(isRhythm(text), text).toBe(false);
});

describe('a meter that changes on the way (ft_1_39.AC13)', () => {
  const item = () => rhythmItems('2/4: 4 4 + 4/4: 4 4 2 + 3/4: 2 4')[0]!;
  it('is written and counted in its own bars', () => {
    const { chart } = rhythmQuestion(item(), 60);
    expect(chart.meterMap.map(({ tick, num }) => [tick, num])).toEqual([[0, 2], [960, 4], [2880, 3]]);
    expect(chart.bars.map((b) => b.endTick)).toEqual([960, 2880, 4320]);
  });
  it('clicks the first beat of each bar, in the playing heard first too', () => {
    const run = new RhythmRun(rhythmQuestion(item(), 60, true));
    run.key({ kind: 'on', midi: 0, velocity: 80, timeMs: 0, source: 'game' });
    const plan = run.metronome()!, downs: number[] = [], own = run.heardAt()[0]!.fromMs / 1000;
    const turns = [{ beat: 0, beatsPerBar: plan.beatsPerBar }, ...plan.changes!];
    for (let n = 0; n < own + 18; n++) { const at = turns.filter((t) => t.beat <= n).at(-1)!; if ((n - at.beat) % at.beatsPerBar === 0) downs.push(n - own); }
    expect(downs.filter((n) => n >= 0)).toEqual([0, 2, 6, 9, 11, 15]);
    // the count before it is whole bars of the first meter: 1 2 1 2
    expect(downs.filter((n) => n < 0)).toEqual([-4, -2]);
    // the student's own bars begin where the game's end
    expect(run.playing((own + 8.9) * 1000)).toBe(true);
    expect(run.playing((own + 9.1) * 1000)).toBe(false);
  });
  it('is refused beside a pick-up, a silent click or a meter of another beat', () => {
    for (const text of ['4/4: 4 ^ 4 4 4 4 + 3/4: 4 4', '4/4: 1 + (3/4: 2.)', '4/4: 1 + 6/8: 4. 4.', '4/4: 1 + 9/4: 1']) expect(isRhythm(text), text).toBe(false);
    expect(isRhythm('3/4: 2. + 4/4: 1 | 2.')).toBe(true);
  });
});
