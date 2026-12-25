// Covers core_17 rule 11 on the desk: a question to pick from three, written there.
import { describe, expect, it } from 'vitest';
import { lessonSourceSchema, type Pick3 } from '../lessons/source';
import { askPick, changeOption, optionAsk, pickLacks, setOption, setPickKind } from './pickEdit';
import { playAnswer, pressAnswer } from './ownAnswer';

const lesson = lessonSourceSchema.parse({ schemaVersion: 2, id: 'mine', version: 1, topic: 'D1', needs: [], steps: [{ kind: 'copy', blocks: [{ type: 'task', ask: { notes: [60] } }] }] });
const pickOf = (made: typeof lesson): Pick3 => { const task = made.steps[0]!.blocks[0]!; if (task.type !== 'task' || !task.pick) throw new Error('no pick'); return task.pick; };
const asked = pickOf(askPick(lesson, 0, 0));
const kept = (pick: Pick3) => lessonSourceSchema.parse({ ...lesson, steps: [{ kind: 'copy', blocks: [{ type: 'task', pick }] }] });

describe('a pick written on the desk', () => {
  it('begins with three answers of words not written yet, which it says', () => {
    expect(asked).toEqual({ of: 'words', options: [{ text: '…' }, { text: '…' }, { text: '…' }], right: 0 });
    expect(pickLacks(asked)).toBe('words');
    const said = ['Major', 'minor', 'major '].reduce((pick, text, i) => setOption(pick, i, { text }), asked);
    expect(pickLacks(said)).toBe('same');
    expect(pickLacks(setOption(said, 2, { text: 'diminished' }))).toBeNull();
  });

  it('says when one answer begins another, for it could not be picked by playing', () => {
    const staff = setPickKind(asked, 'staff');
    expect(pickLacks(setOption(staff, 2, { notes: [60, 63, 67], chords: [3] }))).toBe('begins');
    expect(pickLacks(setOption(staff, 2, { notes: [60, 64] }))).toBe('begins');
    expect(pickLacks(setOption(staff, 2, { notes: [65, 60] }))).toBeNull();
  });

  it('is of notes on a staff or of lit keys, each pressed or played in; lit keys are always together', () => {
    const staff = setPickKind(asked, 'staff');
    expect(pickLacks(staff)).toBeNull();
    const line = changeOption(staff, 1, (ask) => pressAnswer(ask, 65));
    expect(optionAsk(line, 1)).toEqual({ notes: [62, 65] });
    expect(optionAsk(line, 0)).toEqual({ notes: [60] });
    const keys = changeOption(setPickKind(line, 'keys'), 1, (ask) => playAnswer(ask, 69, false, false));
    expect(optionAsk(keys, 1)).toEqual({ notes: [62, 65, 69], chords: [3] });
    for (const pick of [asked, staff, line, keys, setPickKind(keys, 'words')]) expect(pickOf(kept(pick))).toEqual(pick);
  });
});
