// Covers ft_1_51.AC8 (chords in the record: the key, chords in pieces, the trainer's tally) and the shared record's kinds.
import { describe, expect, it } from 'vitest';
import chordsJson from '../../../content/trainer/chords.json';
import type { Chart } from '../chart';
import { buildSteps } from '../judge/steps';
import type { JudgeEvent, NoteEvent } from '../judge/types';
import { WaitMode } from '../judge/wait';
import { compilePiece } from '../piece/compile';
import { chordItem, chordOfItem, chordOfKeys, itemOfChord, PieceChordTally, pieceChords } from './chordRecord';
import { ChordRound, loadChordContent, parseChord } from './chordTrainer';
import { addItems, createQueue, dueCount, emptyKind, emptyRecord, ItemTally, itemTrouble, keepAnswers, worstItems } from './practiceRecord';
import { addToDrill, drillNotes, keepNoteAnswers, noteTrouble } from './noteDrill';

const content = loadChordContent(chordsJson);
const q = (id: string) => content.qualities.find((x) => x.id === id)!;
const dayOf = (iso: string) => iso.slice(0, 10);
const T0 = '2000-01-10T10:00:00.000Z';

function chartOf(body: string, hands: string[] = ['RH']): Chart {
  const abc = `X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=120\nK:C\n${body}`;
  const meta = { id: 't', title: 't', level: 5, status: 'draft', hands, phrases: [], source: 'test', license: 'CC0-1.0', generator: { kind: 'hand' } };
  const out = compilePiece({ abc, meta: JSON.stringify(meta) });
  if (!out.chart) throw new Error(out.diagnostics.map((d) => d.message).join('\n'));
  return out.chart;
}
let clock = 0;
const on = (midi: number): NoteEvent => ({ kind: 'on', midi, velocity: 80, timeMs: (clock += 100), source: 'test' });
const off = (midi: number): NoteEvent => ({ kind: 'off', midi, velocity: 0, timeMs: (clock += 1), source: 'test' });

describe('a chord as an item (ft_1_51.AC8)', () => {
  it('ft_1_51.AC8: one key per chord whatever its spelling, named as the trainer writes it', () => {
    expect(chordItem(10, q('minor'))).toBe('chord:Bb-minor');
    expect(chordItem(1, q('minor'))).toBe('chord:C#-minor');
    expect(chordItem(1, q('major'))).toBe('chord:Db-major');
    expect(itemOfChord(content, parseChord(content, 'A#m'))).toBe('chord:Bb-minor');
    expect(chordOfItem(content, 'chord:Bb-minor')!.name).toBe('Bbm');
    expect(chordOfItem(content, 'chord:F#-half-diminished')!.name).toBe('F#m7b5');
    expect(chordOfItem(content, 'note:60')).toBeNull();
    for (const step of content.steps) for (const name of step.chords) {
      const chord = parseChord(content, name);
      expect(chordOfItem(content, itemOfChord(content, chord))!.pitchClasses).toEqual(chord.pitchClasses);
    }
  });

  it('ft_1_51.AC8: keys make a chord in any inversion; the bass is tried as root first; two keys or a cluster make none', () => {
    expect(chordOfKeys(content.qualities, [64, 67, 72])).toBe('chord:C-major');
    expect(chordOfKeys(content.qualities, [57, 60, 64, 67])).toBe('chord:A-minor-seventh');
    expect(chordOfKeys(content.qualities, [60, 64, 67, 69])).toBe('chord:C-major-sixth');
    expect(chordOfKeys(content.qualities, [60, 64])).toBeNull();
    expect(chordOfKeys(content.qualities, [60, 61, 62])).toBeNull();
  });
});

describe('chords from played pieces (ft_1_51.AC8)', () => {
  it('ft_1_51.AC8: each hand\'s chord of a step is found; single notes are not chords', () => {
    const chart = chartOf('[CEG] [DFA] c [GBd] |]');
    expect([...pieceChords(chart, buildSteps(chart), content.qualities).entries()].map(([i, c]) => [i, c.map((x) => x.item)]))
      .toEqual([[0, ['chord:C-major']], [1, ['chord:D-minor']], [3, ['chord:G-major']]]);
  });

  it('ft_1_51.AC8: a chord played right is kept right; one with a wrong press is a miss; a chord with names shown is not kept', () => {
    const chart = chartOf('[CEG] [DFA] [GBd] z |]');
    const tally = new PieceChordTally(pieceChords(chart, buildSteps(chart), content.qualities));
    const wait = new WaitMode(chart);
    const events: JudgeEvent[] = [];
    const play = (...keys: NoteEvent[]) => { for (const k of keys) events.push(...wait.handle(k)); };
    play(on(60), on(64), on(67), off(60), off(64), off(67));
    play(on(62), on(66), off(66), on(65), on(69), off(62), off(65), off(69));
    play(on(67), on(71), on(74));
    for (const e of events) tally.judged(e);
    expect(tally.take()).toEqual([
      { item: 'chord:C-major', firstTry: true },
      { item: 'chord:D-minor', firstTry: false },
      { item: 'chord:G-major', firstTry: true, lateMs: 0 },
    ]);
    const named = new PieceChordTally(pieceChords(chart, buildSteps(chart), content.qualities));
    for (const e of events) named.judged(e.type === 'NoteJudged' ? { ...e, hints: { noteNames: true, fingers: false } } : e);
    expect(named.take()).toEqual([]);
  });

  it('ft_1_51.AC8: a wrong press meant for the other hand\'s note is not the chord\'s miss', () => {
    const tally = new PieceChordTally(new Map([[0, [{ item: 'chord:C-major', midis: [48, 52, 55] }]]]));
    const hints = { noteNames: false, fingers: false };
    const wrong: JudgeEvent = { type: 'NoteJudged', v: 2, timeMs: 0, verdict: 'wrong', midi: 74, expectedMidi: 72, reason: 'wrong-letter', direction: 'higher', stepIndex: 0, bar: 1, hints };
    const right = (midi: number): JudgeEvent => ({ type: 'NoteJudged', v: 2, timeMs: 0, verdict: 'correct', midi, noteIndex: 0, stepIndex: 0, bar: 1, firstTry: false, intervalErrorMs: null, hints });
    for (const e of [wrong, right(72), right(48), right(52), right(55)]) tally.judged(e);
    expect(tally.take()).toEqual([{ item: 'chord:C-major', firstTry: true }]);
  });

  it('ft_1_51.AC8: a chord is asked once a pass and again in the next', () => {
    const chart = chartOf('[CEG] c z2 |]');
    const tally = new PieceChordTally(pieceChords(chart, buildSteps(chart), content.qualities));
    const right = (stepIndex: number, midi: number): JudgeEvent => ({
      type: 'NoteJudged', v: 2, timeMs: 0, verdict: 'correct', midi, noteIndex: 0, stepIndex, bar: 1, firstTry: true, intervalErrorMs: 120, hints: { noteNames: false, fingers: false },
    });
    for (const e of [right(0, 60), right(0, 64), right(0, 67), right(1, 72), right(0, 60), right(0, 64), right(0, 67)]) tally.judged(e);
    expect(tally.take()).toEqual([{ item: 'chord:C-major', firstTry: true, lateMs: 120 }, { item: 'chord:C-major', firstTry: true, lateMs: 120 }]);
  });
});

describe('the chord trainer\'s answers and the kinds side by side (ft_1_51.AC8)', () => {
  it('ft_1_51.AC8: a chord with a wrong key is one miss; a right one keeps its time', () => {
    const tally = new ItemTally();
    tally.show('chord:C-major', 0);
    tally.miss();
    tally.miss();
    tally.right(4000);
    tally.show('chord:A-minor', 4000);
    tally.right(5500);
    expect(tally.take()).toEqual([{ item: 'chord:C-major', firstTry: false }, { item: 'chord:A-minor', firstTry: true, latencyMs: 1500 }]);
  });

  it('ft_1_51.AC8: chords rank, drill and empty on their own, apart from notes', () => {
    let book = keepNoteAnswers(emptyRecord(), Array.from({ length: 4 }, () => ({ midi: 60, firstTry: false })), T0, dayOf);
    book = keepAnswers(book, [
      ...Array.from({ length: 4 }, () => ({ item: 'chord:C-major', firstTry: true, latencyMs: 1000 })),
      ...Array.from({ length: 4 }, () => ({ item: 'chord:A-minor', firstTry: false })),
    ], T0, dayOf);
    expect(itemTrouble(book, 'chord').map((r) => r.item)).toEqual(['chord:A-minor', 'chord:C-major']);
    expect(noteTrouble(book).map((r) => r.midi)).toEqual([60]);
    expect(worstItems(book, 'chord')).toEqual(['chord:A-minor']);
    book = addToDrill(addItems(book, ['chord:A-minor'], T0), [60], T0);
    expect(dueCount(book, 'chord', T0, dayOf)).toBe(1);
    expect(createQueue(book, 'chord', T0, dayOf).queue).toEqual(['chord:A-minor']);
    const reviewed = keepAnswers(book, [{ item: 'chord:A-minor', firstTry: true, latencyMs: 900 }], T0, dayOf, { drill: true });
    expect(reviewed.drill.find((c) => c.item === 'chord:A-minor')!.fsrs.reps).toBe(1);
    const emptied = emptyKind(reviewed, 'chord');
    expect(emptied.drill.map((c) => c.item)).toEqual(['note:60']);
    expect(drillNotes(emptied)).toEqual([60]);
  });
});

describe('the chord drill (ft_1_51.AC9)', () => {
  const key = (midi: number): NoteEvent => ({ kind: 'on', midi, velocity: 80, timeMs: 0, source: 'test' });
  const up = (midi: number): NoteEvent => ({ kind: 'off', midi, velocity: 0, timeMs: 0, source: 'test' });
  const playChord = (round: ChordRound, midis: number[]) => {
    const out = midis.map((m) => round.press(key(m)));
    for (const m of midis) round.press(up(m));
    return out.at(-1)!;
  };

  it('ft_1_51.AC9: asks the queue in order with no lives; a chord with a wrong key comes back returnGap chords later; over when empty', () => {
    const queue = { queue: ['chord:C-major', 'chord:A-minor', 'chord:F-major', 'chord:G-major', 'chord:D-minor'], returns: {} };
    const round = new ChordRound(content, queue, 'seed');
    expect(round.target().name).toBe('C');
    for (let i = 0; i < 5; i++) expect(round.press(key(61)).verdict).toBe('wrong');
    expect(round.state()).toMatchObject({ lives: 3, over: false });
    expect(playChord(round, [60, 64, 67])).toMatchObject({ verdict: 'correct' });
    expect([round.target().name, round.drillLeft()]).toEqual(['Am', 5]);
    playChord(round, [57, 60, 64]);
    playChord(round, [53, 57, 60]);
    playChord(round, [55, 59, 62]);
    expect(round.target().name).toBe('C');
    playChord(round, [60, 64, 67]);
    playChord(round, [50, 53, 57]);
    expect(round.state()).toMatchObject({ over: true, solved: 6 });
    expect(round.drillLeft()).toBe(0);
    expect(round.press(key(60)).verdict).toBe('over');
  });

  it('ft_1_51.AC9: a step\'s round has no drill', () => {
    expect(new ChordRound(content, 0, 'seed').drillLeft()).toBeNull();
  });
});
