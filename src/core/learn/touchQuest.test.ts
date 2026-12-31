// Covers ft_1_68.AC1 (when Touch appears), ft_1_68.AC3 (what each choice asks) and ft_1_68.AC4 (what counts).
import { describe, expect, it } from 'vitest';
import { chartFromAbc, chartWith } from '../../../tests/helpers/charts';
import { ARTICULATION_PLAYBACK } from '../chart/articulations';
import { touchOf, type NoteTouch, type Touch } from '../trainer/touch';
import { DEFAULT_LEARN_SETTINGS, learnProgressSchema, START_PROGRESS, startOver } from './progress';
import { SIDE_QUEST_RULES } from './sideQuests';
import { afterTouchRun, askTouch, questTouches, START_TOUCH, touchChunks, touchQuestFits, touchQuestStatus, touchRun, type TouchProgress } from './touchQuest';

const judged = (verdict: 'right' | 'short' | 'long'): NoteTouch => ({ kind: 'judged', share: 0.7, gapMs: 100, touch: 'portato', verdict });
const right = (n: number, of: number): NoteTouch[] => Array.from({ length: of }, (_, i) => judged(i < n ? 'right' : 'short'));
const portato = (n: number): Touch[] => Array.from({ length: n }, () => 'portato');
/** A run of `of` asked notes with `n` in band. */
const run = (n: number, of: number, clean = true) => touchRun(portato(of), right(n, of), clean);

describe('what the Touch quest asks (ft_1_68 rule 3)', () => {
  it('ft_1_68.AC3 as marked: a dot staccato, a dot under a slur portato, a slur legato but not its last note, unmarked notes nothing', () => {
    const piece = chartFromAbc('.C D (E F | G) A (.B .c) | c4 | c4 |');
    expect(questTouches(piece)).toEqual(['staccato', null, 'legato', 'legato', null, null, 'portato', 'portato', null, null]);
  });

  it('ft_1_68.AC3 a wedge is asked as a staccatissimo, and held as the game plays it, it is right', () => {
    expect(questTouches(chartFromAbc('!wedge!C !tenuto!.D E F | c4 |')).slice(0, 2)).toEqual(['staccatissimo', 'portato']);
    expect(touchOf(ARTICULATION_PLAYBACK.staccatissimoShare, 300)).toBe('staccatissimo');
  });

  it('ft_1_68.AC3 at a repeat a note is asked only what both its passes can give: a slur over the repeat sign ends at the jump', () => {
    const piece = { ...chartFromAbc('C D E (F | G) A B c |'), repeats: [{ startBar: 0, endBar: 0 }] };
    expect(questTouches(piece)).toEqual(Array.from({ length: 8 }, () => null));
    // under every note legato the bar's last note runs into the same key again at the jump
    const back = { ...chartFromAbc('C D E C | G A B c |'), repeats: [{ startBar: 0, endBar: 0 }] };
    expect(questTouches(back, 'legato').slice(0, 5)).toEqual(['legato', 'legato', 'legato', null, 'legato']);
  });

  it('ft_1_68.AC3 every note portato asks it of every note, but not of the last, whose release comes after the run', () => {
    expect(questTouches(chartFromAbc('C D E F | G4 |'), 'portato')).toEqual(['portato', 'portato', 'portato', 'portato', null]);
  });

  it('ft_1_68.AC3 a key written in both hands at once is one press and asked once, and one struck again before it ends is asked nothing, so every note asked can be right', () => {
    const rh = (tick: number, midi: number, dur = 480) => ({ tick, dur, midi });
    const lh = (tick: number, midi: number, dur = 480) => ({ tick, dur, midi, track: 'lh' });
    // C4 in both hands on beat 1; the left hand's half note E4 struck again by the right hand inside it
    const piece = chartWith([rh(0, 60), lh(0, 60), rh(480, 62), lh(480, 64, 960), rh(960, 64), rh(1440, 65)]);
    const asked = questTouches(piece, 'portato');
    expect(asked.filter((_, i) => piece.notes[i]!.tick === 0).sort()).toEqual([null, 'portato'].sort());
    expect(asked[piece.notes.findIndex((n) => n.dur === 960)]).toBeNull();
  });

  it('legato is not asked where the next key is the same one or a rest follows: neither can be tied over', () => {
    expect(questTouches(chartFromAbc('C C D z | E F G2 |'), 'legato')).toEqual([null, 'legato', null, 'legato', 'legato', null]);
  });

  it('a fermata is held as long as the student likes, so its note is asked no touch', () => {
    expect(questTouches(chartFromAbc('C !fermata!D E F | G4 |'), 'portato')[1]).toBeNull();
    // the fermata on the bar the note is tied into
    expect(questTouches(chartFromAbc('C2 D2- | !fermata!D4 | E4 |'), 'staccato')).toEqual(['staccato', null, null, null]);
  });

  it('ft_1_68.AC1 it appears with a marked note a bar on average, or once a touch was chosen for the piece', () => {
    const marked = chartFromAbc('.C .D E F | C4 | C4 |'), plain = chartFromAbc('C D E F | C4 | C4 |');
    expect(touchQuestFits(marked, undefined)).toBe(false); // two marks in three bars
    expect(touchQuestFits(chartFromAbc('.C .D .E F | C4 | C4 |'), undefined)).toBe(true);
    expect(touchQuestFits(plain, undefined)).toBe(false);
    expect(touchQuestFits(plain, askTouch(undefined, 'portato'))).toBe(true);
  });
});

describe('a Touch run (ft_1_68 rule 3)', () => {
  it('ft_1_68.AC4 counts at 90% of the asked notes in band with every key right first time', () => {
    expect(run(18, 20)).toMatchObject({ right: 18, asked: 20, counts: true, medal: 'bronze' });
    expect(run(17, 20)).toMatchObject({ counts: false, medal: null });
    expect(run(20, 20, false)).toMatchObject({ counts: false, medal: null });
    expect(run(19, 20).medal).toBe('silver');
    expect(run(20, 20).medal).toBe('gold');
  });

  it('ft_1_68.AC4 a pause or a note never judged counts as out, a note asked nothing not at all', () => {
    const asked: (Touch | null)[] = ['portato', 'portato', 'portato', null];
    expect(touchRun(asked, [judged('right'), { kind: 'paused' }, null, judged('short')], true)).toMatchObject({ right: 1, asked: 3 });
    expect(touchRun([null], [null], true).counts).toBe(false);
  });
});

describe('the Touch quest\'s runs (ft_1_68 rules 3 and 4)', () => {
  const chunks = [{ firstBar: 0, lastBar: 3 }, { firstBar: 4, lastBar: 7 }, { firstBar: 8, lastBar: 11 }];
  const after = (p: TouchProgress, r: ReturnType<typeof run>, weak: number[] = []) => afterTouchRun(p, r, { chunks, weak });

  it('is won with the whole piece counted twice, the best medal kept', () => {
    const once = after(START_TOUCH, run(20, 20));
    expect(once).toMatchObject({ counted: 1, medal: 'gold' });
    const twice = after(once, run(18, 20));
    expect(twice).toMatchObject({ counted: 2, medal: 'gold' });
    expect(touchQuestStatus({ ...START_PROGRESS, touch: once })).toEqual({ won: false, numbers: [{ kind: 'count', done: 1, of: 2 }] });
    expect(touchQuestStatus({ ...START_PROGRESS, touch: { ...twice, counted: 5 } })).toEqual({ won: true, numbers: [{ kind: 'count', done: 2, of: 2 }] });
  });

  it('after three runs that did not count the chunks with a slip come one at a time, then the whole piece again', () => {
    let p = START_TOUCH;
    for (let i = 0; i < SIDE_QUEST_RULES.touchHelpAfter; i++) p = after(p, run(10, 20), [5, 9]);
    expect(p.chunks).toEqual([chunks[1], chunks[2]]);
    p = after(p, run(1, 5)); // a chunk that does not count is played again
    expect(p.chunks).toHaveLength(2);
    p = after(after(p, run(5, 5)), run(5, 5));
    expect(p).toEqual({ counted: 0, missed: 0, played: true });
  });

  it('ft_1_68.AC4 a chunk that never counts holds nobody: after as many tries as brought it the next one comes, then the whole piece', () => {
    let p: TouchProgress = { ...START_TOUCH, chunks: [chunks[1]!, chunks[2]!] };
    for (let i = 1; i < SIDE_QUEST_RULES.touchHelpAfter; i++) p = after(p, run(1, 5));
    expect(p.chunks).toHaveLength(2);
    p = after(p, run(1, 5));
    expect(p).toMatchObject({ missed: 0, chunks: [chunks[2]] });
    // a try that counts starts the next chunk from none
    expect(after(after(p, run(1, 5)), run(5, 5))).toEqual({ counted: 0, missed: 0, played: true });
    for (let i = 0; i < SIDE_QUEST_RULES.touchHelpAfter; i++) p = after(p, run(1, 5));
    expect(p).toEqual({ counted: 0, missed: 0, played: true });
  });

  it('a piece of one chunk stays whole', () => {
    let p = START_TOUCH;
    for (let i = 0; i < 5; i++) p = afterTouchRun(p, run(1, 20), { chunks: chunks.slice(0, 1), weak: [1] });
    expect(p.chunks).toBeUndefined();
  });

  it('another touch chosen starts the count again and keeps the medal; the same one changes nothing', () => {
    const p = { ...askTouch(START_TOUCH, 'portato'), counted: 1, medal: 'silver' as const };
    expect(askTouch(p, 'portato')).toBe(p);
    const legato = askTouch(p, 'legato');
    expect(legato).toEqual({ asked: 'legato', counted: 0, missed: 0, medal: 'silver', aside: { portato: 1 } });
    expect(askTouch(p, null)).toEqual({ counted: 0, missed: 0, medal: 'silver', aside: { portato: 1 } });
    // back to it, its counted run is still there
    expect(askTouch(legato, 'portato')).toEqual(p);
    expect(askTouch({ ...legato, counted: 1 }, 'portato')).toEqual({ ...p, aside: { legato: 1 } });
  });

  it('a run played leaves its trace, through the help and another touch, so the card keeps the sign', () => {
    let p: TouchProgress = askTouch(undefined, 'portato');
    expect(p.played).toBeUndefined();
    const at = { chunks: [{ firstBar: 0, lastBar: 3 }, { firstBar: 4, lastBar: 7 }], weak: [0] };
    for (let i = 0; i < 3; i++) p = afterTouchRun(p, run(0, 20), at);
    p = afterTouchRun(p, run(20, 20), at);
    expect(p).toEqual({ asked: 'portato', counted: 0, missed: 0, played: true });
    expect(askTouch(p, null)).toEqual({ counted: 0, missed: 0, played: true });
  });

  it('the chunks are those the piece is learned in', () => {
    const eight = chartFromAbc('C4 | D4 | E4 | F4 | G4 | A4 | B4 | c4 |');
    expect(touchChunks(eight)).toEqual([{ firstBar: 0, lastBar: 3 }, { firstBar: 4, lastBar: 7 }]);
  });

  it('is saved with the learning progress and kept when Notes start over', () => {
    const touch: TouchProgress = { asked: 'portato', counted: 1, aside: { written: 1 }, missed: 2, medal: 'bronze', chunks: [{ firstBar: 0, lastBar: 3 }] };
    const kept = { ...START_PROGRESS, touch, quests: { touch: '2000-01-02' } };
    expect(learnProgressSchema.parse(kept)).toEqual(kept);
    expect(startOver(kept, DEFAULT_LEARN_SETTINGS, '2000-01-03')).toMatchObject({ touch, quests: { touch: '2000-01-02' } });
  });
});
