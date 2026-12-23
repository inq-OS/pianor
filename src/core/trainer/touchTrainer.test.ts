// Covers ft_1_60.AC3, ft_1_60.AC4, ft_1_60.AC14.
import { describe, expect, it } from 'vitest';
import { chartSchema } from '../chart/schema.ts';
import { noteName } from '../chart/pitch.ts';
import type { NoteEvent } from '../judge/types.ts';
import { TouchRound, touchChart } from './touchTrainer.ts';

const on = (midi: number, timeMs: number): NoteEvent => ({ kind: 'on', midi, velocity: 64, timeMs, source: 'test' });
const off = (midi: number, timeMs: number): NoteEvent => ({ kind: 'off', midi, velocity: 0, timeMs, source: 'test' });

/** Play the round's line at one press every `slotMs`, each key held `share` of its slot (the last note's two beats). */
function playLine(round: TouchRound, shares: number | readonly number[], slotMs = 600): void {
  round.chart.notes.forEach((note, i) => {
    const share = typeof shares === 'number' ? shares : shares[i]!;
    const t = 1000 + i * slotMs;
    round.press(on(note.midi, t));
    round.press(off(note.midi, t + share * slotMs * (note.dur / round.chart.ppq)));
  });
}

describe('touchChart (ft_1_60.AC3)', () => {
  it('a five-finger line in C, the right hand from middle C, the left an octave lower on the bass staff', () => {
    const rh = chartSchema.parse(touchChart({ touch: 'portato', hand: 'RH' }));
    expect(rh.notes.map((n) => noteName(n.spelling))).toEqual(['C4', 'D4', 'E4', 'F4', 'G4', 'F4', 'E4', 'D4', 'C4']);
    expect(rh.notes.at(-1)!.dur).toBe(2 * rh.ppq);
    const lh = chartSchema.parse(touchChart({ touch: 'portato', hand: 'LH' }));
    expect(lh.notes[0]!.midi).toBe(48);
    expect(lh.tracks[0]).toMatchObject({ hand: 'LH', clef: 'bass' });
  });

  it('portato is dots under one slur, staccato dots alone, legato one slur alone', () => {
    const portato = touchChart({ touch: 'portato', hand: 'RH' });
    expect(portato.notes.every((n) => n.articulations?.includes('staccato'))).toBe(true);
    expect(portato.slurs).toEqual([{ track: 'play', voice: 1, startTick: 0, endTick: portato.notes.at(-1)!.tick }]);
    const staccato = touchChart({ touch: 'staccato', hand: 'RH' });
    expect(staccato.notes.every((n) => n.articulations?.includes('staccato'))).toBe(true);
    expect(staccato.slurs).toBeUndefined();
    const legato = touchChart({ touch: 'legato', hand: 'RH' });
    expect(legato.notes.some((n) => n.articulations)).toBe(false);
    expect(legato.slurs).toHaveLength(1);
  });
});

describe('TouchRound (ft_1_60.AC4)', () => {
  it('a line played portato at the student\'s own pace: every note right, finished once the last key is up', () => {
    const round = new TouchRound({ touch: 'portato', hand: 'RH' });
    playLine(round, 0.7, 700);
    const state = round.state();
    expect(state.done).toBe(true);
    expect(round.finished).toBe(true);
    expect(state.judged).toBe(9);
    expect(state.right).toBe(9);
    expect(state.touches.every((t) => t?.kind === 'judged' && t.verdict === 'right')).toBe(true);
  });

  it('the same line played legato is long for portato, and short ones are short', () => {
    const legato = new TouchRound({ touch: 'portato', hand: 'RH' });
    playLine(legato, 1.0);
    expect(legato.state().touches.every((t) => t?.kind === 'judged' && t.verdict === 'long')).toBe(true);
    const short = new TouchRound({ touch: 'portato', hand: 'RH' });
    playLine(short, 0.35);
    expect(short.state().right).toBe(0);
    expect(short.state().touches[0]).toMatchObject({ verdict: 'short', touch: 'staccato' });
  });

  it('ft_1_60.AC15 a round played portato with a wrong key before every right one but the first is all portato', () => {
    const round = new TouchRound({ touch: 'portato', hand: 'RH' });
    let ms = 0;
    round.chart.notes.forEach((n, i) => {
      if (i > 0) {
        round.press(on(n.midi + 12, ms));
        round.press(off(n.midi + 12, ms + 100));
        ms += 700;
      }
      const slot = i === round.chart.notes.length - 1 ? 2 * 1300 : 600;
      round.press(on(n.midi, ms));
      round.press(off(n.midi, ms + 0.7 * slot));
      ms += slot;
    });
    expect(round.finished).toBe(true);
    expect(round.state()).toMatchObject({ right: round.chart.notes.length, judged: round.chart.notes.length });
  });

  it('a wrong key is shown and waited past; it does not change the right key\'s touch', () => {
    const round = new TouchRound({ touch: 'staccato', hand: 'RH' });
    expect(round.press(on(60, 1000))).toEqual({ verdict: 'correct' });
    round.press(off(60, 1240));
    const wrong = round.press(on(65, 1400));
    expect(wrong).toMatchObject({ verdict: 'wrong', midi: 65 });
    round.press(off(65, 1450));
    round.press(on(62, 1600));
    expect(round.state().touches[0]).toMatchObject({ kind: 'judged', touch: 'staccato', verdict: 'right' });
  });

  it('a key pressed again with no release between counts its last note as held until then', () => {
    const round = new TouchRound({ touch: 'portato', hand: 'RH' });
    const [c, d] = round.chart.notes;
    round.press(on(c!.midi, 1000));
    round.press(off(c!.midi, 1400));
    round.press(on(d!.midi, 1600));
    // D's note-off is lost; the line goes on and D comes back as the eighth note
    for (const [i, note] of round.chart.notes.slice(2, 7).entries()) {
      round.press(on(note.midi, 2200 + i * 600));
      round.press(off(note.midi, 2200 + i * 600 + 400));
    }
    round.press(on(d!.midi, 5200));
    expect(round.state().touches[1]).toMatchObject({ kind: 'judged', touch: 'legato' });
    round.press(off(d!.midi, 5600));
    round.press(on(c!.midi, 5800));
    round.press(off(c!.midi, 6600));
    expect(round.finished).toBe(true);
    expect(round.state().touches[7]).toMatchObject({ kind: 'judged', touch: 'portato' });
  });

  it('left before the end, the round pays for the notes judged so far; a release after the end changes nothing', () => {
    const round = new TouchRound({ touch: 'portato', hand: 'RH' }, (_key, { how }) => (how === 'left' ? 1 : 0));
    const [c, d, e] = round.chart.notes;
    round.press(on(c!.midi, 1000));
    round.press(off(c!.midi, 1420));
    round.press(on(d!.midi, 1600));
    round.press(off(d!.midi, 2020));
    round.press(on(e!.midi, 2200));
    expect(round.finished).toBe(false);
    expect(round.settle()).toBe(1);
    expect(round.state().right).toBe(2);
    const done = new TouchRound({ touch: 'portato', hand: 'RH' });
    playLine(done, 0.7);
    const before = done.state().touches;
    expect(done.press(off(60, 99999))).toEqual({ verdict: 'over' });
    expect(done.state().touches).toEqual(before);
  });

  it('pays once, by the share of notes played with the asked touch; nothing right pays nothing', () => {
    const paid: string[] = [];
    const round = new TouchRound({ touch: 'portato', hand: 'LH' }, (key, { how, counts }) => {
      paid.push(`${key} ${how} ${counts}`);
      return 4;
    });
    playLine(round, 0.7);
    expect(round.settle()).toBeGreaterThan(0);
    expect(round.settle()).toBe(0);
    expect(paid).toEqual(['touch:portato_LH right 3']);
    expect(Object.keys(round.worth)).toEqual(['touch:portato_LH']);
    const none = new TouchRound({ touch: 'portato', hand: 'RH' });
    playLine(none, 1.0);
    expect(none.settle()).toBe(0);
  });
});

describe('the round\'s live fill (ft_1_60.AC14)', () => {
  it('the key down fills its note at the pace so far; none for the first note, nor once let go', () => {
    const round = new TouchRound({ touch: 'portato', hand: 'RH' });
    const [c, d] = round.chart.notes;
    round.press(on(c!.midi, 1000));
    expect(round.live(1300).size).toBe(0);
    round.press(off(c!.midi, 1400));
    round.press(on(d!.midi, 1600));
    expect(round.live(1900).get(1)).toBeCloseTo(0.5);
    expect(round.live(1900).has(0)).toBe(false);
    round.press(off(d!.midi, 2000));
    expect(round.live(2100).size).toBe(0);
  });
});
