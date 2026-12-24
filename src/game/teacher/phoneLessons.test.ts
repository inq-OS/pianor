import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { emptyBook, errandBookSchema, type ErrandBook, type Step } from '../../core/errands/errands';
import { withPieceChoices, type LessonAsk } from '../../core/errands/lessons';
import { pieceChoices, settlePhoneAsks, type PhoneLessonsDeps } from './phoneLessons';

const chart = (id: string, title: string) => ({ chart: { id, title, ppq: 480, bars: [{ startTick: 0, endTick: 1920 }, { startTick: 1920, endTick: 3840 }], notes: [], tempoMap: [{ tick: 0, bpm: 100 }], meterMap: [{ tick: 0, num: 4, den: 4 }] } }) as unknown as { chart: never };

/** A pretend game: two players' curricula in memory, two pieces, and the home book. */
function game(curricula: Record<string, Curriculum | null>, book: ErrandBook, saves = true) {
  const pieces = [chart('polka', 'Polka'), chart('waltz', 'Waltz')];
  let current = book;
  const deps: PhoneLessonsDeps = {
    profiles: {
      profiles: Object.keys(curricula).map((id) => ({ id })),
      curriculumOf: (id) => Promise.resolve(curricula[id] ?? null),
      saveCurriculum: (id, c) => {
        if (saves) curricula[id] = c;
        return Promise.resolve(saves);
      },
      practiceLogOf: () => Promise.resolve({ bars: [] }),
      levelInfoOf: () => Promise.resolve({ level: 2, progress: 0.5 }),
    },
    pieces: { list: () => pieces, find: (id) => pieces.find((p) => (p.chart as { id: string }).id === id) },
    home: {
      change: (rule: (b: ErrandBook) => Step) => {
        const step = rule(current);
        if (step.ok) current = step.book;
        return Promise.resolve({ ok: step.ok });
      },
    },
    now: new Date('1999-03-01T10:00:00Z'),
  };
  return { deps, book: () => current, curricula };
}

const ask = (over: Partial<LessonAsk>): LessonAsk => ({ id: 'a-000000000001', player: 'mia', piece: 'polka', kind: 'set', deadline: '1999-03-14', priority: 7, sent: 1, ...over });
const players = [{ id: 'mia', name: 'M' }, { id: 'ott', name: 'O' }];

describe('the game applies the teacher\'s asks from the phone (ft_Y_18 step 9)', () => {
  it('ft_Y_18.AC9 waiting asks go into each player\'s curriculum, leave the book, and the player\'s week shows the result', async () => {
    const asks = [ask({}), ask({ id: 'a-000000000002', player: 'ott', piece: 'waltz', priority: 3, sent: 2 }), ask({ id: 'a-000000000003', player: 'ott', piece: 'polka', kind: 'remove', sent: 3 })];
    for (const a of asks) if (a.kind === 'remove') { delete (a as { deadline?: string }).deadline; delete (a as { priority?: number }).priority; }
    const ott: Curriculum = { base: 85, calendar: [], pieces: [{ piece: 'polka', deadline: '1999-03-02', priority: 5 }] };
    const g = game({ mia: { base: 85, calendar: [], pieces: [] }, ott }, { ...emptyBook(), players, asks });
    expect(await settlePhoneAsks(g.deps, g.book())).toEqual(['mia', 'ott']);
    expect(g.curricula.mia!.pieces).toEqual([{ piece: 'polka', deadline: '1999-03-14', priority: 7, setAt: '1999-03-01T10:00:00.000Z' }]);
    expect(g.curricula.ott!.pieces).toEqual([{ piece: 'waltz', deadline: '1999-03-14', priority: 3, setAt: '1999-03-01T10:00:00.000Z' }]);
    expect(g.book().asks).toEqual([]);
    expect(g.book().weeks?.find((w) => w.player === 'ott')?.pieces.map((p) => [p.piece, p.priority])).toEqual([['waltz', 3]]);
    // the pieces a teacher can give are offered to the phone, each with its bars and own tempo (ft_Y_17.AC36)
    expect(g.book().pieces).toEqual([{ id: 'polka', title: 'Polka', bars: 2, bpm: 100 }, { id: 'waltz', title: 'Waltz', bars: 2, bpm: 100 }]);
    expect(errandBookSchema.safeParse(g.book()).success).toBe(true);
  });

  it('ft_1_55.AC13 a piece with a pick-up tells the phone that its first bar is printed 0', () => {
    const bars = [{ startTick: 0, endTick: 480 }, { startTick: 480, endTick: 2400 }];
    const song = { chart: { id: 'song', title: 'Song', ppq: 480, bars, notes: [], tempoMap: [{ tick: 0, bpm: 100 }], meterMap: [{ tick: 0, num: 4, den: 4 }] } } as unknown as { chart: never };
    const choices = pieceChoices({ list: () => [song], find: () => song });
    expect(choices).toEqual([{ id: 'song', title: 'Song', bars: 2, bpm: 100, first: 0 }]);
    expect(withPieceChoices(emptyBook(), choices).pieces).toEqual(choices);
  });

  it('ft_Y_18.AC9 an ask for a piece this game lacks, or a curriculum that cannot be read or saved, is refused and nothing changes', async () => {
    const lacking = game({ mia: { base: 85, calendar: [], pieces: [] } }, { ...emptyBook(), players, asks: [ask({ piece: 'menuet' })] });
    expect(await settlePhoneAsks(lacking.deps, lacking.book())).toEqual([]);
    expect(lacking.book().asks?.map((a) => a.refused)).toEqual(['no-piece']);
    expect(lacking.curricula.mia!.pieces).toEqual([]);

    const unread = game({ mia: null }, { ...emptyBook(), players, asks: [ask({})] });
    await settlePhoneAsks(unread.deps, unread.book());
    expect(unread.book().asks?.map((a) => a.refused)).toEqual(['failed']);

    const unsaved = game({ mia: { base: 85, calendar: [], pieces: [] } }, { ...emptyBook(), players, asks: [ask({})] }, false);
    expect(await settlePhoneAsks(unsaved.deps, unsaved.book())).toEqual([]);
    expect(unsaved.book().asks?.map((a) => a.refused)).toEqual(['failed']);
  });

  it('ft_Y_18.AC9 an ask for a player whose save this browser does not hold waits in the book for the browser that has it', async () => {
    const mine = ask({}), theirs = ask({ id: 'a-000000000002', player: 'ott', sent: 2 });
    const g = game({ mia: { base: 85, calendar: [], pieces: [] } }, { ...emptyBook(), players, asks: [mine, theirs] });
    expect(await settlePhoneAsks(g.deps, g.book())).toEqual(['mia']);
    expect(g.book().asks).toEqual([theirs]);
    expect(g.curricula.ott).toBeUndefined();
  });

  it('ft_1_55.AC13 a helper ask from the phone is sent as a helper note for the player, and a full house refuses it', async () => {
    const helper = (id: string, over: Partial<LessonAsk> = {}): LessonAsk => ({ id, player: 'mia', piece: 'polka', kind: 'helper', from: 1, to: 2, plays: 3, days: 7, sent: 1, ...over });
    const g = game({ mia: { base: 85, calendar: [], pieces: [] } }, { ...emptyBook(), players, asks: [helper('a-000000000001', { hand: 'right' })] });
    expect(await settlePhoneAsks(g.deps, g.book())).toEqual(['mia']);
    expect(g.book().asks).toEqual([]);
    expect(g.curricula.mia!.plans?.[0]?.own?.nodes[0]).toMatchObject({ kind: 'helper', ref: 'polka', bars: [1, 2], hand: 'right', plays: 3 });
    expect(g.curricula.mia!.pieces).toEqual([]);
    // a helper that already asks for a bar of these with the same hand is not sent twice
    const twice = game({ mia: g.curricula.mia! }, { ...emptyBook(), players, asks: [helper('a-000000000004', { hand: 'right' })] });
    await settlePhoneAsks(twice.deps, twice.book());
    expect(twice.book().asks?.map((a) => a.refused)).toEqual(['full']);
    expect(twice.curricula.mia!.plans?.[0]?.own?.nodes).toHaveLength(1);
    // two are open now: a third is refused with the reason, and nothing more is written
    const two = game({ mia: g.curricula.mia! }, { ...emptyBook(), players, asks: [helper('a-000000000002', { piece: 'waltz' }), helper('a-000000000003')] });
    await settlePhoneAsks(two.deps, two.book());
    expect(two.book().asks?.map((a) => a.refused)).toEqual(['full']);
  });

  it('ft_1_55.AC15 the week lists the helpers open and gone home, and an again ask sends the one gone home once more', async () => {
    const plan = { schemaVersion: 1, id: 'helpers', nodes: [{ id: 'helper-1', kind: 'helper', ref: 'polka', bars: [1, 2], plays: 3 }], links: [] };
    const gone = {
      base: 85, calendar: [], pieces: [], plans: [{ plan: 'helpers', own: plan }],
      assignments: [{ plan: 'helpers', node: 'helper-1', players: ['mia'], opens: '1999-02-10', due: '1999-02-17' }],
      helpers: { 'helper-1': { sent: '1999-02-10', clean: 1, slips: 0 } },
    } as unknown as Curriculum;
    const again: LessonAsk = { id: 'a-000000000009', player: 'mia', piece: 'polka', kind: 'again', node: 'helper-1', sent: 5 };
    const g = game({ mia: gone }, { ...emptyBook(), players, asks: [again] });
    expect(await settlePhoneAsks(g.deps, g.book())).toEqual(['mia']);
    const assignment = g.curricula.mia!.assignments![0]!;
    expect((assignment.due ?? '') > '1999-03-01').toBe(true);
    expect(g.curricula.mia!.helpers!['helper-1']!.clean).toBe(1);
    expect(g.book().asks).toEqual([]);
    // the week the phone reads lists it as open now, with the plays made
    const listed = g.book().weeks?.find((w) => w.player === 'mia')?.helpers;
    expect(listed).toEqual([expect.objectContaining({ id: 'helper-1', title: 'Polka', from: 1, to: 2, plays: 3, clean: 1, state: 'open' })]);
    expect(errandBookSchema.safeParse(g.book()).success).toBe(true);
    // one that went home stays there while another asks for the same bars
    const plans = [{ plan: 'helpers', own: { ...plan, nodes: [...plan.nodes, { ...plan.nodes[0]!, id: 'helper-2' }] } }];
    const both = { ...gone, plans, assignments: [...gone.assignments!, { plan: 'helpers', node: 'helper-2', players: ['mia'], opens: '1999-03-01', due: '1999-03-08' }], helpers: { ...gone.helpers, 'helper-2': { sent: '1999-03-01', clean: 0, slips: 0 } } } as unknown as Curriculum;
    const twice = game({ mia: both }, { ...emptyBook(), players, asks: [again] });
    await settlePhoneAsks(twice.deps, twice.book());
    expect(twice.book().asks?.map((a) => a.refused)).toEqual(['full']);
  });
});
