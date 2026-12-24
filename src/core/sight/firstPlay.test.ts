// Covers ft_1_49.AC10: a piece's first play is its first sight, once, with what its clock could measure.
import { describe, expect, it } from 'vitest';
import { compilePiece } from '../piece/compile';
import { TempoMode, type JudgeEvent, type NoteEvent } from '../judge';
import { Transport } from '../transport';
import { endsFirstSight, pieceSight, startsFirstSight, unseenPiece, type PlayedBefore } from './firstPlay';
import { addPieceSight, EMPTY_SIGHT_LOG, sightLogSchema } from './log';

const abc = 'X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=60\nK:C\nC D E F | G F E D |]\n';
const meta = JSON.stringify({ id: 'tune', title: 't', level: 1, status: 'draft', hands: ['RH'], phrases: [], styles: [], tags: [], source: 's', license: 'CC0-1.0', generator: { kind: 'test' } });
const chart = compilePiece({ abc, meta, abcFile: 'a', metaFile: 'm' }).chart!;
const at = new Date(Date.UTC(2000, 0, 5, 10));

/** The tune on the strict clock, each note on time but those in `skip`, which are never played. */
function strictPlay(skip: readonly number[]): JudgeEvent[] {
  const transport = new Transport(chart, { tempoPercent: 100 });
  const mode = new TempoMode(chart, transport, { gradeHold: false });
  const on = (midi: number, timeMs: number): NoteEvent => ({ kind: 'on', midi, velocity: 80, timeMs, source: 'test' });
  mode.handle(on(0, 0));
  const events: JudgeEvent[] = [];
  chart.notes.forEach((note, i) => {
    if (skip.includes(i)) return;
    const t = transport.timeOfTick(note.tick)!;
    events.push(...mode.advance(t), ...mode.handle(on(note.midi, t)));
  });
  return [...events, ...mode.advance(transport.timeOfTick(chart.notes.at(-1)!.tick)! + 5000)];
}

const fresh: PlayedBefore = { attempts: [], practice: { bars: [] } };
const other = { pieceId: 'other' }, tune = { pieceId: 'tune' };

describe('an unseen piece', () => {
  it('ft_1_49.AC10 is one no bar of which was played, learned or heard', () => {
    expect(unseenPiece('tune', fresh)).toBe(true);
    expect(unseenPiece('tune', { attempts: [other], practice: { bars: [other], coldBars: [other], wholePlays: [other] }, learning: { other: { lastDay: '2000-01-01' } }, heardFirst: ['other'], sight: {} })).toBe(true);
    const met: PlayedBefore[] = [
      { ...fresh, attempts: [tune] },
      { ...fresh, practice: { bars: [tune] } },
      { ...fresh, practice: { bars: [], coldBars: [tune] } },
      { ...fresh, practice: { bars: [], wholePlays: [tune] } },
      { ...fresh, learning: { tune: { lastDay: '2000-01-01' } } },
      { ...fresh, heardFirst: ['tune'] },
      { ...fresh, sight: { heard: ['tune'] } },
      { ...fresh, sight: { pieces: [{ piece: 'tune', at: at.toISOString(), day: '2000-01-05', tempoPercent: 100, notes: 8, right: 8 }] } },
    ];
    for (const save of met) expect(unseenPiece('tune', save)).toBe(false);
  });

  it('ft_1_49.AC10 stays unseen when only its learning was opened and nothing played', () => {
    expect(unseenPiece('tune', { ...fresh, learning: { tune: { lastDay: null } } })).toBe(true);
  });
});

describe('a play that is a first sight', () => {
  const start = { unseen: true, inBook: true, asGiven: false, section: false, hand: undefined };
  const end = { whole: true, autoPlayed: false, young: false, noteNames: 0, keyLight: false };

  it('ft_1_49.AC10 starts as the whole of an unseen piece of the book', () => {
    expect(startsFirstSight(start)).toBe(true);
  });
  it.each([['a piece met before', { unseen: false }], ['a draft', { inBook: false }], ['learning or the intro', { asGiven: true }], ['a section', { section: true }], ['one hand', { hand: 'RH' }]])('ft_1_49.AC10 is not %s', (_, change) => {
    expect(startsFirstSight({ ...start, ...change })).toBe(false);
  });
  it('ft_1_49.AC10 counts when it reached the end with no help', () => {
    expect(endsFirstSight(end)).toBe(true);
  });
  it.each([['left before its end', { whole: false }], ['by the auto-player', { autoPlayed: true }], ['on a young player\'s staff', { young: true }], ['with a note named', { noteNames: 1 }], ['with a key lit', { keyLight: true }]])('ft_1_49.AC10 does not count %s', (_, change) => {
    expect(endsFirstSight({ ...end, ...change })).toBe(false);
  });
});

describe('the record of a first play', () => {
  const play = { at, day: '2000-01-05', tempoPercent: 80, chart, result: { notes: 8, firstTryCorrect: 7 } };

  it('ft_1_49.AC10 on the strict clock has the notes right on time, the beats kept and the slips recovered from', () => {
    expect(pieceSight({ ...play, strict: strictPlay([2, 3]) })).toEqual({
      piece: 'tune', at: at.toISOString(), day: '2000-01-05', tempoPercent: 80, notes: 8, right: 6, kept: { beats: 8, beatsKept: 6, slips: 2, recovered: 1 },
    });
  });

  it('ft_1_49.AC10 where the music waited it has the notes right at the first key and no pulse', () => {
    expect(pieceSight({ ...play, strict: null })).toEqual({ piece: 'tune', at: at.toISOString(), day: '2000-01-05', tempoPercent: 80, notes: 8, right: 7 });
  });

  it('ft_1_49.AC10 is kept once a piece, apart from the counted passages, and an older log reads without it', () => {
    const record = pieceSight({ ...play, strict: null });
    const log = addPieceSight(EMPTY_SIGHT_LOG, record);
    expect(log).toEqual({ passages: [], pieces: [record] });
    expect(addPieceSight(log, { ...record, right: 1 })).toBe(log);
    expect(sightLogSchema.parse(log)).toEqual(log);
    expect(sightLogSchema.parse({ passages: [] })).toEqual({ passages: [] });
  });
});
