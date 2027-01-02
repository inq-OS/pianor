import { describe, expect, it } from 'vitest';
import { Random } from '../random';
import type { RoundTune } from '../boatround';
import { allCoins, emberBar, facesOver, FASTER, pageRound, paceAfter, shownRound, studentNotes, studentRound, turnsRoundOf, TURN_BAR, pageNotes, pageOf } from '../turns';
import { askerOf, circleOf, EMBER_BARS, EMBER_RULES, EMBER_STEPS, emberGame, emberStepAfter, glowAfter, isStudents } from './game';
import { emberTuneInSteps } from './tune';

function made(seed: number, { shared = false }: { readonly shared?: boolean } = {}): RoundTune {
  const steps = emberTuneInSteps({ low: 0, high: 7, eighths: true }, Random.derive('ember', seed), shared);
  for (;;) { const { done, value } = steps.next(); if (done) return value; }
}
const tune = made(1), game = emberGame(tune, EMBER_STEPS[0]!, 2), END = EMBER_RULES.rounds;

describe('whose bar it is (ft_1_87.AC1)', () => {
  it('is the student\'s in two bars of three, every bar of the page as often, and never at the very beginning or before the end', () => {
    const played = Array.from({ length: EMBER_BARS }, () => 0);
    for (let round = 0; round < END; round++) for (let bar = 0; bar < EMBER_BARS; bar++) if (isStudents(bar, round)) played[bar]! += 1;
    expect(new Set(played)).toEqual(new Set([(END * 2) / 3]));
    expect(isStudents(0, 0)).toBe(false);
    // while a character plays the last bar of the last round the student reads the end
    expect([pageRound(game, END - 1, EMBER_BARS - 2), pageRound(game, END - 1, EMBER_BARS - 1)]).toEqual([END - 1, END]);
    expect(pageRound(game, 0, EMBER_BARS - 1)).toBe(0);
  });

  it('goes to everybody who sits there', () => {
    for (const characters of [1, 2, 3]) {
      const { rounds } = emberGame(tune, EMBER_STEPS[0]!, characters), who = new Set(rounds.flatMap((r) => Array.from({ length: r.bars }, (_, bar) => r.whoSounds(bar))));
      who.delete(null);
      expect([...who].sort()).toEqual(Array.from({ length: characters }, (_, i) => i));
    }
  });

  it('is a circle of three characters at most: the one asked, then who has an instrument', () => {
    const plays = (who: string) => who !== 'spirit' && who !== 'guard';
    expect(circleOf('spirit', ['guard', 'fiddler', 'spirit', 'scholar', 'fisherman'], plays)).toEqual(['spirit', 'fiddler', 'scholar']);
    expect(circleOf('fiddler', ['guard', 'fiddler', 'spirit'], plays)).toEqual(['fiddler', 'guard', 'spirit']);
    expect(circleOf('spirit', ['spirit'], plays)).toEqual(['spirit']);
  });

  it('shows the bars behind the ember as the next round has them, the last one a bar longer as it went, but in the last round as they were played', () => {
    expect([0, 1, 2, 3].map((bar) => shownRound(game, 0, bar, 2))).toEqual([1, 0, 0, 0]);
    expect(shownRound(game, END - 1, 0, 5)).toBe(END - 1);
  });

  it('has a face over every bar of somebody else\'s, the bars gone by as they come next, and over each bar of the end (ft_1_87.AC11)', () => {
    expect(facesOver(game, 0, 0)).toEqual({ start: null, bars: [0, null, null, 1, null, null, 0, null] });
    expect(facesOver(game, 0, 5).bars).toEqual([null, null, 0, null, null, null, 0, null]);
    expect(facesOver(emberGame(tune, EMBER_STEPS[0]!, 3), END, 0).bars).toEqual([0, 1, 2]);
    // one alone with the student plays all of the end
    expect(facesOver(emberGame(tune, EMBER_STEPS[0]!, 1), END, 0)).toEqual({ start: 0, bars: [null, null, null] });
  });

  it('gives every note of the page to one of them', () => {
    const page = pageOf(game, 0, 60);
    for (let round = 0; round < 3; round++) {
      const mine = studentRound(game, round, 60);
      expect(mine.notes.length + game.rounds[round]!.others.length).toBe(page.notes.length);
      expect(studentNotes(game, round).map((i) => [page.notes[i]!.tick, page.notes[i]!.midi])).toEqual(mine.notes.map((n) => [n.tick, n.midi]));
      expect(mine.bars).toHaveLength(EMBER_BARS);
    }
  });
});

describe('the end together (ft_1_87.AC2)', () => {
  it('is the last bar three times, the others an octave under the student', () => {
    const end = studentRound(game, END, 80), last = pageNotes(tune).filter((n) => n.bar === EMBER_BARS - 1);
    expect(end.notes).toHaveLength(EMBER_RULES.together * last.length);
    expect(end.bars.at(-1)!.endTick).toBe(EMBER_RULES.together * TURN_BAR);
    expect(game.rounds[END]!.others.map((n) => n.midi + 12)).toEqual(end.notes.map((n) => n.midi));
  });
});

describe('the left hand (ft_1_87.AC8)', () => {
  const both = emberGame(tune, EMBER_STEPS[1]!, 2, true);
  const played = (round: number) => studentNotes(both, round).map((i) => both.rounds[round]!.notes[i]!);

  it('has the later half of the rounds and the end, an octave lower on the bass staff, every bar as often as the right', () => {
    const bars = (from: number) => [0, 1, 2].flatMap((k) => [...new Set(played(from + k).map((n) => n.bar))]).sort();
    expect(bars(0)).toEqual(bars(END / 2));
    expect(bars(0)).toHaveLength(2 * EMBER_BARS);
    for (let round = 0; round <= END; round++) {
      const later = round >= END / 2, page = pageOf(both, round, 60), plain = pageOf(emberGame(tune, EMBER_STEPS[1]!, 2), round, 60);
      expect(page.tracks.map((t) => [t.hand, t.clef])).toEqual([later ? ['LH', 'bass'] : ['RH', 'treble']]);
      expect(page.notes.map((n) => n.midi)).toEqual(plain.notes.map((n) => n.midi - (later ? 12 : 0)));
    }
    // at the end the others are an octave over the left hand
    expect(both.rounds[END]!.others.map((n) => n.midi)).toEqual(studentRound(both, END, 60).notes.map((n) => n.midi + 12));
  });

  it('gets two bars to change in: somebody else ends the round before, with the new page there already, and begins the one after', () => {
    expect([isStudents(EMBER_BARS - 1, END / 2 - 1), isStudents(0, END / 2)]).toEqual([false, false]);
    expect(pageRound(both, END / 2 - 1, EMBER_BARS - 1)).toBe(END / 2);
    expect(shownRound(both, END / 2 - 1, 0, 5)).toBe(END / 2 - 1);
    // the ember waits beside that page until it begins; the end's page begins with the student, counted in under it
    expect([[0, 3], [END / 2 - 1, EMBER_BARS - 1], [END / 2, 0], [END - 1, EMBER_BARS - 1]].map(([round, bar]) => emberBar(both, round!, bar!))).toEqual([3, null, 0, 0]);
  });
});

describe('a bar shared note by note (ft_1_87.AC12)', () => {
  const step = EMBER_STEPS.find((s) => s.shared)!, EIGHTH = 240, tunes = Array.from({ length: 12 }, (_, i) => made(i, step));
  const games = [1, 2, 3].flatMap((characters) => tunes.map((t) => emberGame(t, step, characters)));

  it('is made of tunes with quick notes in most of the bars that can be shared', () => {
    for (const t of tunes) expect(new Set(pageNotes(t).filter((n) => n.dur === EIGHTH && n.bar > 0 && n.bar < EMBER_BARS - 1).map((n) => n.bar)).size).toBeGreaterThanOrEqual(4);
  });

  it('gives the student the notes on the beats of the others\' bars in the first three rounds, and in the later ones the notes between them', () => {
    for (const { rounds } of games) for (let r = 0; r < END; r++) {
      const { notes, whose, whoSounds, others } = rounds[r]!, quick = (bar: number) => notes.some((n) => n.bar === bar && n.dur === EIGHTH);
      notes.forEach((n, i) => {
        const shared = !isStudents(n.bar, r) && n.bar > 0 && n.bar < EMBER_BARS - 1 && quick(n.bar), onBeat = n.tick % 480 === 0;
        const mine = isStudents(n.bar, r) || (shared && onBeat === r < END / 2);
        expect(whose(i)).toBe(mine ? null : whoSounds(n.bar));
        expect(others.some((o) => o.tick === n.tick)).toBe(!mine);
      });
      // somebody's face stands over a shared bar too
      for (let bar = 0; bar < EMBER_BARS; bar++) expect(whoSounds(bar) === null).toBe(isStudents(bar, r));
    }
  });

  it('leaves the first and the last bar whole, so there is time to begin and to change hands', () => {
    const both = emberGame(tunes[0]!, step, 2, true);
    expect(pageRound(both, END / 2 - 1, EMBER_BARS - 1)).toBe(END / 2);
    expect(pageRound(both, END - 1, EMBER_BARS - 1)).toBe(END);
  });

  it('comes last, for who reads eighths', () => {
    const done = EMBER_STEPS.filter((s) => !s.shared).map(({ id }) => ({ kind: 'pass-the-ember', step: id, counted: true }));
    expect([emberStepAfter(done, true).id, emberStepAfter(done).id, emberStepAfter(done.slice(0, 2), true).id]).toEqual(['shared', 'by-ear', 'by-ear']);
  });
});

describe('the pace, the glow and what counts (ft_1_87.AC3)', () => {
  it('goes faster after a clean round, stays after one bar amiss, goes back after more, never under the first pace', () => {
    expect(paceAfter(60, 0, 60)).toBeCloseTo(60 * FASTER);
    expect(paceAfter(70, 1, 60)).toBe(70);
    expect(paceAfter(70, 2, 60)).toBeCloseTo(70 / FASTER);
    expect(paceAfter(60, 4, 60)).toBe(60);
  });

  it('feeds the ember with a clean bar and dims it with another, and never lets it go out', () => {
    expect([glowAfter(2, true), glowAfter(5, true), glowAfter(2, false), glowAfter(1, false)]).toEqual([3, 5, 1, 1]);
  });

  it('moves on after five coins of seven, never back, and a game left early does not count', () => {
    const [whole, own, byEar] = EMBER_STEPS as [typeof EMBER_STEPS[number], typeof EMBER_STEPS[number], typeof EMBER_STEPS[number]];
    const good = turnsRoundOf(game, [true, true, false, true, true, false, true], 4, false);
    expect(good).toEqual({ kind: 'pass-the-ember', step: 'whole', of: allCoins(game), right: 5, wrong: 4, counted: true });
    expect(turnsRoundOf(game, [true, true, true, true, true], 0, true)).toMatchObject({ counted: false, left: true });
    expect(emberStepAfter([])).toBe(whole);
    expect(emberStepAfter([good, { ...good, step: 'own', counted: false }])).toBe(own);
    expect(emberStepAfter([{ ...good, step: 'by-ear' }, { ...good, kind: 'boat-round', step: 'waits' }])).toBe(byEar);
  });

  it('ft_1_87.AC4 the first one the student has asked what it knows asks, whoever else is at the fire; among strangers the first', () => {
    expect(askerOf(['guard', 'fiddler', 'spirit'], (who) => who !== 'guard')).toBe('fiddler');
    expect(askerOf(['guard', 'fiddler'], () => false)).toBe('guard');
    expect(askerOf([], () => true)).toBeUndefined();
  });
});
