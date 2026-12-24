import { describe, expect, it } from 'vitest';
import type { Curriculum } from '../curriculum/curriculum';
import { curriculumDocument } from '../save/documents';
import { loadPlan } from './plan';
import { playerRoads } from './playerRoad';
import { road } from './road';
import { HELPERS_PLAN_ID, type HelperAsk, helperMark, helperTicks, canSendHelper, helperPlay, helperProposals, helperSeal, helperState, helpersDone, helpersOf, homeFact, sendHelper, sendHelperAgain } from './helper';

const empty: Curriculum = { base: 85, pieces: [], calendar: [] };
const ask: HelperAsk = { piece: 'twinkle', from: 1, to: 2 };
const send = (c: Curriculum, today = '2000-01-10', a = ask) => sendHelper(c, 'p1', a, 8, today);

describe('the teacher\'s helpers', () => {
  it('ft_1_55.AC1 a helper validates and an old plan reads unchanged', () => {
    const c = send(empty, '2000-01-10', { ...ask, hand: 'left', plays: 4 });
    const [h] = helpersOf(c, 'p1');
    expect(h).toMatchObject({ piece: 'twinkle', from: 1, to: 2, hand: 'left', plays: 4, clean: 0, opens: '2000-01-10', due: '2000-01-17' });
    expect(() => send(empty, '2000-01-10', { ...ask, to: 9 })).toThrow(/not in the piece/);
    expect(() => send(empty, '2000-01-10', { ...ask, to: 1 })).toThrow(/2 to 4 bars/);
    expect(() => send(empty, '2000-01-10', { ...ask, to: 6 })).toThrow(/2 to 4 bars/);
    expect(() => send(empty, '2000-01-10', { ...ask, plays: 11 })).toThrow(/plays/);
    expect(curriculumDocument.parse(curriculumDocument.serialize(c)).helpers).toEqual(c.helpers);
    expect(curriculumDocument.parse(curriculumDocument.serialize(c)).plans).toEqual(c.plans);
    expect(helpersOf(empty, 'p1')).toEqual([]);
    expect(() => loadPlan({ schemaVersion: 1, id: 'x', nodes: [{ id: 'a', kind: 'helper', ref: 'twinkle' }], links: [] })).toThrow(/no bars or plays/);
    expect(() => loadPlan({ schemaVersion: 1, id: 'x', nodes: [{ id: 'a', kind: 'piece', ref: 'twinkle', plays: 2 }], links: [] })).toThrow(/not a helper/);
  });

  it('ft_1_55.AC2 a clean play adds one, a slip changes no count and nothing goes down', () => {
    let c = send(empty);
    const id = helpersOf(c, 'p1')[0]!.id;
    c = helperPlay(c, id, true, 3);
    c = helperPlay(c, id, false, 3);
    c = helperPlay(c, id, true, 3);
    expect(helpersOf(c, 'p1')[0]).toMatchObject({ clean: 2, slips: 1 });
    c = helperPlay(c, id, true, 3);
    c = helperPlay(c, id, false, 3);
    expect(helpersOf(c, 'p1')[0]).toMatchObject({ clean: 3, slips: 1 });
    expect(helpersDone(c, 'p1').has(id)).toBe(true);
  });

  it('ft_1_55.AC3 two open at most, one arrives a day, a free place lets a third be sent', () => {
    let c = send(empty);
    c = send(c, '2000-01-10', { ...ask, from: 3, to: 4 });
    const [a, b] = helpersOf(c, 'p1');
    expect([a!.opens, b!.opens]).toEqual(['2000-01-10', '2000-01-11']);
    expect(helperState(b!, '2000-01-10')).toBe('waiting');
    expect(canSendHelper(c, 'p1', '2000-01-10')).toBe(false);
    expect(() => send(c, '2000-01-10', { ...ask, from: 5, to: 6 })).toThrow(/open already/);
    for (let i = 0; i < 3; i += 1) c = helperPlay(c, a!.id, true, 3);
    expect(canSendHelper(c, 'p1', '2000-01-10')).toBe(true);
  });

  it('ft_1_55.AC4 a helper past its day is home with its fact and goes again with the plays kept', () => {
    let c = send(empty);
    const h = helpersOf(c, 'p1')[0]!;
    c = helperPlay(c, h.id, true, 3);
    expect(helperState(helpersOf(c, 'p1')[0]!, '2000-01-17')).toBe('open');
    const home = helpersOf(c, 'p1')[0]!;
    expect(helperState(home, '2000-01-18')).toBe('home');
    expect(homeFact(home)).toEqual({ made: 1, asked: 3 });
    expect(canSendHelper(c, 'p1', '2000-01-18')).toBe(true);
    const again = sendHelperAgain(c, 'p1', h.id, '2000-01-18');
    expect(helpersOf(again, 'p1')[0]).toMatchObject({ clean: 1, opens: '2000-01-18', due: '2000-01-25' });
    expect(helperState(helpersOf(again, 'p1')[0]!, '2000-01-19')).toBe('open');
    expect(sendHelperAgain(c, 'p1', h.id, '2000-01-12')).toBe(c);
  });

  it('ft_1_55.AC5 proposes up to three windows of the worst bars, with the hand when most misses are in one', () => {
    const bars = [1, 2, 3, 4, 5, 6, 7, 8].map((bar) => ({ bar, left: 0, right: 0 }));
    const set = (bar: number, left: number, right: number) => { bars[bar - 1] = { bar, left, right }; };
    set(3, 0, 4); set(4, 1, 3); set(7, 2, 0); set(8, 2, 1);
    const got = helperProposals([{ piece: 'twinkle', bars }, { piece: 'ode', bars: [{ bar: 1, left: 1, right: 1 }, { bar: 2, left: 1, right: 1 }] }]);
    expect(got).toEqual([
      { piece: 'twinkle', from: 3, to: 4, hand: 'right' },
      { piece: 'twinkle', from: 7, to: 8, hand: 'left' },
      { piece: 'ode', from: 1, to: 2 },
    ]);
    expect(helperProposals([{ piece: 'x', bars: [{ bar: 1, left: 0, right: 0 }, { bar: 2, left: 0, right: 0 }] }])).toEqual([]);
  });

  it('ft_1_55.AC5 bars an open helper already asks for are not proposed again', () => {
    const bars = [{ bar: 3, left: 0, right: 4 }, { bar: 4, left: 1, right: 3 }, { bar: 7, left: 2, right: 0 }, { bar: 8, left: 2, right: 1 }];
    expect(helperProposals([{ piece: 'twinkle', bars }], [{ piece: 'twinkle', from: 3, to: 4 }])).toEqual([{ piece: 'twinkle', from: 7, to: 8, hand: 'left' }]);
    expect(helperProposals([{ piece: 'twinkle', bars }], [{ piece: 'ode', from: 3, to: 4 }])).toHaveLength(2);
  });

  it('ft_1_55.AC9 the seal glows only when every play was clean', () => {
    expect(helperSeal({ clean: 2, plays: 3, slips: 0 })).toBe('none');
    expect(helperSeal({ clean: 3, plays: 3, slips: 0 })).toBe('glowing');
    expect(helperSeal({ clean: 3, plays: 3, slips: 2 })).toBe('plain');
  });

  it('the road marks a done helper done', () => {
    let c = send(empty);
    const id = helpersOf(c, 'p1')[0]!.id;
    const plan = c.plans![0]!.own!;
    expect(plan.id).toBe(HELPERS_PLAN_ID);
    expect(road(plan, { done: helpersDone(c, 'p1') }).nodes.find((n) => n.id === id)!.state).not.toBe('done');
    for (let i = 0; i < 3; i += 1) c = helperPlay(c, id, true, 3);
    expect(road(plan, { done: helpersDone(c, 'p1') }).nodes.find((n) => n.id === id)!.state).toBe('done');
  });

  it('ft_1_55.AC7 the ask is symbols only: the bars, the hand, a tick for each play made and a slot for each to make', () => {
    expect(helperMark({ from: 1, to: 2, plays: 3, clean: 1 })).toBe('♪1-2  ✓ _ _');
    expect(helperMark({ from: 5, to: 8, hand: 'left', plays: 2, clean: 2 })).toBe('♪5-8 L  ✓ ✓');
    // a piece with a pick-up: the bars as the staff prints them
    expect(helperMark({ from: 2, to: 3, plays: 1, clean: 0 }, 0)).toBe('♪1-2  _');
    expect(helperTicks(9, 3)).toBe('✓ ✓ ✓');
  });

  it('ft_1_55.AC9 the player\'s road shows a done helper done with its seal, glowing only when no play was missed', () => {
    const seen = (slips: number) => {
      let c = send(empty);
      const id = helpersOf(c, 'p1')[0]!.id;
      for (let i = 0; i < slips; i += 1) c = helperPlay(c, id, false, 3);
      for (let i = 0; i < 3; i += 1) c = helperPlay(c, id, true, 3);
      const [r] = playerRoads({ curriculum: c, shipped: new Map(), who: { id: 'p1' }, today: '2000-01-12', medals: {}, piecesDone: new Set(), tests: new Set() }).filter((x) => x.plan.id === HELPERS_PLAN_ID);
      return { state: r!.road.nodes.find((n) => n.id === id)!.state, seal: r!.seals?.[id] };
    };
    expect(seen(0)).toEqual({ state: 'done', seal: 'glowing' });
    expect(seen(2)).toEqual({ state: 'done', seal: 'plain' });
  });
});
