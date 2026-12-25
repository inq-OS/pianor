import { describe, expect, it } from 'vitest';
import { backKey, callKeys, canCall, chooseKeys, NAV_CLOSED, nextKey, navIdle, navKey, navOpened, PIANO_NAV_RULES, tagPages, type NavAsk, type NavScreen, type NavState, samePage, spaced, spreadRow, withNavKey, type EndKeys } from './pianoNavigation';

const EZ = { low: 36, high: 96 };
const screen = (over: Partial<NavScreen> = {}): NavScreen => ({ ends: EZ, keys: chooseKeys(EZ), pages: 1, ...over });

/** Plays `[midi, down at, up at]` keys and gives every ask that is not nothing. */
function play(from: NavState, keys: readonly (readonly [number, number, number])[], on = screen()): { state: NavState; asks: NavAsk[] } {
  const events = keys.flatMap(([midi, a, b]) => [{ down: true, midi, ms: a }, { down: false, midi, ms: b }]).sort((x, y) => x.ms - y.ms);
  let state = from;
  const asks: NavAsk[] = [];
  for (const event of events) {
    const next = navKey(state, event, on);
    ({ state } = next);
    if (next.ask.kind !== 'none') asks.push(next.ask);
  }
  return { state, asks };
}
const OPEN = navOpened(NAV_CLOSED, 0);

describe('piano navigation', () => {
  it('ft_1_90.AC1 the two lowest keys together open the notes once both are let go', () => {
    expect(play(NAV_CLOSED, [[36, 1000, 1200], [38, 1050, 1300]])).toMatchObject({ asks: [{ kind: 'hint' }, { kind: 'open' }], state: { open: true, shownMs: 1300 } });
    expect(callKeys({ low: 21, high: 108 })).toEqual([21, 23]);
  });

  it('ft_1_90.AC4 the lowest key alone, a run up from it, the two with a third, or the two right after music are music', () => {
    const opens = (...keys: [number, number, number][]) => play(NAV_CLOSED, keys).state.open;
    expect(opens([36, 1000, 1200])).toBe(false);
    expect(opens([36, 1000, 1200], [38, 1300, 1500])).toBe(false);
    expect(opens([36, 1000, 1450], [38, 1400, 1800])).toBe(false);
    expect(opens([36, 1000, 1200], [38, 1050, 1200], [40, 1100, 1200])).toBe(false);
    // a hand that rests on them
    expect(opens([36, 1000, 4000], [38, 1050, 4100])).toBe(false);
    expect(opens([48, 1000, 1100], [36, 1300, 1500], [38, 1300, 1500])).toBe(false);
  });

  it('with one calling key the lowest alone opens the notes', () => {
    PIANO_NAV_RULES.callKeys = 1;
    try {
      expect(play(NAV_CLOSED, [[36, 1000, 1200]])).toMatchObject({ asks: [{ kind: 'open' }], state: { open: true } });
    } finally {
      PIANO_NAV_RULES.callKeys = 2;
    }
  });

  it('ft_1_90.AC1 the two lowest keys tried again and again open as soon as the music has been quiet long enough', () => {
    const tries = play(NAV_CLOSED, [[48, 1000, 1100], [36, 1300, 1400], [38, 1300, 1400], [36, 1900, 2000], [38, 1900, 2000]]);
    expect(tries.state.open).toBe(true);
  });

  it('ft_1_90.AC2 a key points at its thing while down and presses it when let go', () => {
    expect(play(OPEN, [[64, 1000, 1300]]).asks).toEqual([{ kind: 'point', at: 2 }, { kind: 'press', at: 2 }]);
  });

  it('ft_1_90.AC2 a second key takes the choice back, and neither presses', () => {
    expect(play(OPEN, [[64, 1000, 1500], [65, 1100, 1300]]).asks).toEqual([{ kind: 'point', at: 2 }, { kind: 'point', at: null }]);
  });

  it('ft_1_90.AC2 the key that ended the last screen, or one struck as the notes come up, chooses nothing', () => {
    expect(play(OPEN, [[64, PIANO_NAV_RULES.settleMs - 50, 400]]).asks).toEqual([]);
    const held = navKey(NAV_CLOSED, { down: true, midi: 64, ms: 0 }, screen()).state;
    expect(navKey(navOpened(held, 10), { down: false, midi: 64, ms: 900 }, screen()).ask).toEqual({ kind: 'none' });
  });

  it('ft_1_90.AC3 the lowest key goes back while the notes are up', () => {
    expect(play(OPEN, [[36, 1000, 1200]]).asks).toEqual([{ kind: 'back' }]);
  });

  it('ft_1_90.AC3 the highest key turns the pages round, and does nothing with one page', () => {
    const two = screen({ pages: 2 });
    const first = play(OPEN, [[96, 1000, 1100]], two);
    expect(first).toMatchObject({ asks: [{ kind: 'page' }], state: { page: 1 } });
    expect(play(first.state, [[96, 2000, 2100]], two).state.page).toBe(0);
    expect(play(OPEN, [[96, 1000, 1100]]).asks).toEqual([]);
  });

  it('ft_1_90.AC4 keys that stand on nothing, one after another, put the notes away; a choice between them starts the count again', () => {
    expect(play(OPEN, [[40, 1000, 1100], [41, 1200, 1300], [43, 1400, 1500]])).toMatchObject({ asks: [{ kind: 'close' }], state: { open: false } });
    expect(play(OPEN, [[40, 1000, 1100], [41, 1200, 1300], [60, 1400, 1500], [43, 1600, 1700]]).state.open).toBe(true);
    // a slow search for the key is not playing
    expect(play(OPEN, [[40, 1000, 1100], [41, 3000, 3100], [43, 5000, 5100]]).state.open).toBe(true);
  });

  it('ft_1_90.AC4 the notes go away when no key is touched for a while', () => {
    expect(navIdle(OPEN, PIANO_NAV_RULES.idleS * 1000 - 1)).toBe(false);
    expect(navIdle(OPEN, PIANO_NAV_RULES.idleS * 1000 + 1)).toBe(true);
    expect(navIdle(NAV_CLOSED, 1e9)).toBe(false);
    const late = PIANO_NAV_RULES.idleS * 1000 - 5000;
    expect(navIdle(navKey(OPEN, { down: true, midi: 64, ms: late }, screen()).state, late + 8000)).toBe(false);
  });

  it('a key whose release was lost does not block the piano for ever', () => {
    const stuck = navKey(OPEN, { down: true, midi: 40, ms: 1000 }, screen()).state;
    expect(play(stuck, [[60, 2000, 2100]]).asks).toEqual([]);
    expect(play(stuck, [[60, 12_000, 12_100]]).asks.at(-1)).toEqual({ kind: 'press', at: 0 });
  });

  it('ft_1_90.AC5 the choosing keys are white keys up from middle C, between the end keys of any piano', () => {
    expect(chooseKeys(EZ)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(chooseKeys({ low: 48, high: 72 })).toEqual([60, 62, 64, 65, 67, 69, 71]);
    expect(chooseKeys({ low: 60, high: 84 })).toEqual([62, 64, 65, 67, 69, 71, 72, 74]);
  });

  it('ft_1_90.AC5 a few things stand on notes a third or more apart, many on every white key', () => {
    expect(spaced(chooseKeys(EZ), 3)).toEqual([60, 64, 67]);
    expect(spaced(chooseKeys(EZ), 4)).toEqual([60, 64, 67, 72]);
    expect(spaced(chooseKeys(EZ), 5)).toEqual([60, 62, 64, 65, 67]);
    expect(spaced(chooseKeys({ low: 48, high: 72 }), 4)).toEqual([60, 62, 64, 65]);
  });

  it('ft_1_90.AC5 notes go up as the things go right, the first things on the first page, none for one that takes no press', () => {
    const at = (x: number, disabled = false) => ({ x, y: 0, width: 10, height: 10, disabled });
    expect(tagPages([at(50), at(10), at(30), at(20, true), at(0)], 3)).toEqual([[1, 2, 0], [4]]);
    expect(tagPages([], 8)).toEqual([]);
    expect(tagPages([at(50), at(10), at(30), at(20), at(0)], 3, 1)).toEqual([[0], [1, 3, 2], [4]]);
    expect(tagPages([at(50), at(10)], 3, 9)).toEqual([[1, 0]]);
  });
});

describe('ft_1_90.AC16 a row of tags over things close together', () => {
  it('keeps each over its own where there is room, and apart where there is not', () => {
    expect(spreadRow([20, 60], 16, 10, 100)).toEqual([20, 60]);
    // tags that would touch stand over the middle of their things, not pushed to one side
    expect(spreadRow([50, 52, 54], 16, 10, 100)).toEqual([36, 52, 68]);
    expect(spreadRow([90, 95, 99], 16, 10, 100)).toEqual([68, 84, 100]);
    expect(spreadRow([5], 16, 10, 100)).toEqual([10]);
    expect(spreadRow([20, 22, 24], 60, 10, 100)).toEqual([10, 55, 100]);
    expect(spreadRow([], 16, 10, 100)).toEqual([]);
  });

  it('ft_1_90.AC17 a screen with one word turned keeps its page of notes, one with other things does not', () => {
    expect(samePage(['Off', 'Hours', '-1', '+1'], ['On', 'Hours', '-1', '+1'])).toBe(true);
    expect(samePage(['a', 'b', 'c'], ['d', 'e', 'c'])).toBe(false);
    expect(samePage(['a', 'b'], ['a', 'b', 'c'])).toBe(false);
  });
});

describe('keys of the player\'s own (ft_1_90.AC26)', () => {
  const own = (keys: EndKeys['own']): EndKeys => ({ ...EZ, own: keys });

  it('the lowest black keys, or the lowest and the highest, call the notes up, and the standard ones no longer do', () => {
    for (const call of [[37, 39], [36, 96]] as const) {
      const on = screen({ ends: own({ call }) });
      expect(play(NAV_CLOSED, [[call[0], 1000, 1200], [call[1], 1050, 1300]], on).state.open).toBe(true);
      expect(play(NAV_CLOSED, [[call[0], 1000, 1200]], on).state.open).toBe(false);
      expect(play(NAV_CLOSED, [[36, 1000, 1200], [38, 1050, 1300]], on).state.open).toBe(false);
    }
  });

  it('three keys call only when all three are down', () => {
    const on = screen({ ends: own({ call: [37, 39, 42] }) });
    expect(play(NAV_CLOSED, [[37, 1000, 1200], [39, 1050, 1300]], on).state.open).toBe(false);
    expect(play(NAV_CLOSED, [[37, 1000, 1200], [39, 1050, 1300], [42, 1060, 1300]], on).state.open).toBe(true);
  });

  it('the keys chosen go back and turn the page, and carry no note of their own', () => {
    const ends = own({ back: 60, next: 94 }), keys = chooseKeys(ends);
    expect(keys).toEqual([62, 64, 65, 67, 69, 71, 72, 74]);
    expect(play(OPEN, [[60, 1000, 1100], [94, 2000, 2100]], screen({ ends, keys, pages: 2 })).asks).toEqual([{ kind: 'back' }, { kind: 'page' }]);
    // the ends of the piano do nothing then
    expect(play(OPEN, [[36, 1000, 1100]], screen({ ends, keys, pages: 2 })).asks).toEqual([]);
  });

  it('keys this piano does not have fall back to the standard ones, so there is always a way back', () => {
    const ends: EndKeys = { low: 48, high: 72, own: { call: [22, 25], back: 22, next: 107 } };
    expect([callKeys(ends), backKey(ends), nextKey(ends)]).toEqual([[48, 50], 48, 72]);
  });

  it('one to four keys call, one of them at least near an end of the piano', () => {
    expect([[36], [37], [41], [96], [90], [43], [60], [89], [], [60, 64], [36, 37, 38, 39], [36, 37, 38, 39, 40], [30, 36]].map((keys) => canCall(EZ, keys)))
      .toEqual([true, true, true, true, false, false, false, false, false, false, true, false, false]);
  });

  it('a key that did the other thing swaps with it, and the standard keys leave nothing to save', () => {
    const swapped = withNavKey(EZ, 'back', [96])!;
    expect(swapped).toEqual({ back: 96, next: 36 });
    expect([backKey(own(swapped)), nextKey(own(swapped))]).toEqual([96, 36]);
    expect(withNavKey(own(swapped), 'back', [36])).toEqual({});
    expect(withNavKey(own({ back: 37 }), 'call', [39, 37])).toEqual({ back: 37, call: [37, 39] });
    expect(withNavKey(own({ back: 37, call: [37, 39] }), 'call', [36, 38])).toEqual({ back: 37 });
    // what a longer piano has stays when another key is set on a shorter one
    expect(withNavKey({ low: 48, high: 72, own: { call: [37, 39], back: 37 } }, 'next', [71])).toEqual({ call: [37, 39], back: 37, next: 71 });
    expect([withNavKey(EZ, 'back', [36, 38]), withNavKey(EZ, 'next', []), withNavKey(EZ, 'call', [60])]).toEqual([null, null, null]);
  });
});
