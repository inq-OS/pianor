// Covers core_13.AC1, core_13.AC5, core_13.AC8.
import { describe, expect, it } from 'vitest';
import littleSteps from '../../../tests/fixtures/charts/little-steps.v2.json';
import { chartWith } from '../../../tests/helpers/charts';
import { chartSchema } from '../chart';
import { defaultLaneLook, dotLook, LANE_LIMITS, LANE_STEPS, laneArrow, laneAt, laneDots, laneLift, laneY, liftedY, paceColour, clickedQuarters, clickWaveTick, waveTick, previewWaves, PREVIEW_LATE_KEY, WAVE_REACH, type LaneDot } from './beatLane';
import { NOTE_COLOURS } from './noteColours';
import { layoutStaff } from './staff';

const chart = chartSchema.parse(littleSteps); // four bars of 4/4, one hand: quarters, halves and a whole note
const single = layoutStaff(chart, { viewport: { width: 1366, height: 600 } });
// two hands: a quarter on every beat in the right, a half in the left
const hands = chartWith([
  ...[0, 480, 960, 1440].map((tick, i) => ({ tick, dur: 480, midi: 64 + i })),
  ...[0, 960].map((tick) => ({ tick, dur: 960, midi: 48, track: 'lh' })),
]);
const grand = layoutStaff(hands, { viewport: { width: 1366, height: 700 } });

describe('laneDots', () => {
  it('core_13.AC1 puts a ghost dot every thirty-second (a dotted line), a beat dot on every quarter and a bigger one on each bar\'s first', () => {
    const dots = laneDots(single, chart, 'above');
    const bar = dots.filter((d) => d.tick >= 0 && d.tick < 1920);
    expect(bar).toHaveLength(32);
    expect(bar.filter((d) => d.kind === 'downbeat').map((d) => d.tick)).toEqual([0]);
    expect(bar.filter((d) => d.kind === 'beat').map((d) => d.tick)).toEqual([480, 960, 1440]);
    // left to right within a line, evenly in time
    for (let i = 1; i < bar.length; i++) expect(bar[i]!.x).toBeGreaterThan(bar[i - 1]!.x);
  });

  it('core_13.AC1 stands a note\'s dot under its column, and gives a note off the grid a dot of its own', () => {
    const dots = laneDots(single, chart, 'above');
    for (const glyph of single.notes) {
      const tick = chart.notes[glyph.index]!.tick;
      expect(dots.some((d) => d.note && d.tick === tick && Math.abs(d.x - glyph.column) < 0.01)).toBe(true);
    }
    // the whole note of the last bar stands on the bar's first beat, so the two have one dot
    const whole = single.notes.find((n) => chart.notes[n.index]!.dur === 1920)!;
    const [downbeat, ...more] = dots.filter((d) => d.tick === 5760);
    expect(more).toEqual([]);
    expect(downbeat).toMatchObject({ kind: 'downbeat', note: true });
    expect(downbeat!.x).toBeCloseTo(whole.column);
  });

  it('core_13.AC1 runs above the staff, clear of the notes, or halfway between the two staves', () => {
    const S = single.staffSpace;
    const top = single.systems[0]!.topLineY;
    const above = laneY(single, 0, 'above');
    expect(above).toBeLessThanOrEqual(top - 1.5 * S);
    expect(above).toBeGreaterThan(0); // on the sheet
    for (const n of single.notes.filter((g) => g.system === 0)) expect(above).toBeLessThan(Math.min(n.y - n.headRy, n.stem?.y2 ?? Infinity, n.stem?.y1 ?? Infinity));
    const [rh, lh] = grand.systems[0]!.staves;
    expect(laneY(grand, 0, 'between')).toBeCloseTo((rh!.bottomLineY + lh!.topLineY) / 2);
    // on a single staff there is no between: the lane goes above
    expect(laneY(single, 0, 'between')).toBe(above);
  });

  it('core_13.AC1 is one row for both hands: a chord of the two hands has one dot', () => {
    const dots = laneDots(grand, hands, 'between').filter((d) => d.tick === 0);
    expect(dots).toHaveLength(1);
    expect(dots[0]).toMatchObject({ note: true, kind: 'downbeat' });
  });

  it('core_13.AC1 runs on across every bar line with no gap: the dotted line stretches from the bar\'s last beat to the next bar\'s first', () => {
    for (const layout of [single, grand]) {
      const c = layout === single ? chart : hands;
      for (const place of ['above', 'between'] as const) {
        const dots = laneDots(layout, c, place);
        for (const system of layout.systems) {
          const row = dots.filter((d) => d.system === system.index).sort((a, b) => a.x - b.x);
          const gaps = row.slice(1).map((d, i) => ({ gap: d.x - row[i]!.x, across: d.kind === 'downbeat' && d.tick !== row[i]!.tick }));
          const inside = Math.max(...gaps.filter((g) => !g.across).map((g) => g.gap));
          const across = gaps.filter((g) => g.across);
          // the bar lines between two bars of the line are crossed by the dotted line as any stretch inside a bar is
          for (const g of across) expect(g.gap).toBeLessThanOrEqual(inside + 0.01);
        }
      }
    }
  });

  it('core_13.AC1 ends the last bar of a line at its bar line, not short of it', () => {
    const dots = laneDots(single, chart, 'above');
    for (const bar of single.bars) {
      const next = single.bars.find((b) => b.index === bar.index + 1);
      if (next && next.system === bar.system) continue;
      const last = dots.filter((d) => d.system === bar.system).reduce((a, b) => (b.x > a.x ? b : a));
      expect(bar.x + bar.width - last.x).toBeLessThan(2 * single.staffSpace);
    }
  });

  it('has no dots when the lane is off', () => {
    expect(laneDots(single, chart, 'off')).toEqual([]);
  });

  it('counts a pick-up\'s beats back from its end', () => {
    // a bar of one quarter before the first full bar
    const pickup = chartSchema.parse({ ...hands, bars: [{ index: 0, startTick: 0, endTick: 480 }, { index: 1, startTick: 480, endTick: 2400 }], notes: hands.notes.filter((n) => n.track === 'rh').map((n, i) => ({ ...n, tick: i * 480, bar: i === 0 ? 0 : 1 })) });
    const layout = layoutStaff(pickup, { viewport: { width: 1366, height: 600 } });
    const dots = laneDots(layout, pickup, 'above');
    expect(dots.filter((d) => d.tick < 480).map((d) => d.kind)).toEqual(['beat', ...Array<string>(7).fill('ghost')]);
    expect(dots.find((d) => d.tick === 480)!.kind).toBe('downbeat');
  });
});

describe('laneLift', () => {
  it('core_13.AC1 lifts a dot fully at the crest and less away from it as a parabola, none a quarter of a beat off', () => {
    expect(laneLift(960, 960, 480)).toBe(1);
    expect(laneLift(960, 960 + 60, 480)).toBeCloseTo(0.75);
    expect(laneLift(960, 960 - 60, 480)).toBeCloseTo(0.75);
    expect(laneLift(960, 960 + WAVE_REACH * 480, 480)).toBe(0);
    expect(laneLift(960, null, 480)).toBe(0);
  });
});

describe('waveTick', () => {
  it('core_13.AC5 runs on from the key at the pace and waits at its reach for the next key', () => {
    const anchor = { tick: 960, atMs: 1000 };
    // a quarter a second: 480 ticks a second
    expect(waveTick(anchor, 1000 / 480, 1000, 1920)).toBe(960);
    expect(waveTick(anchor, 1000 / 480, 1500, 1920)).toBeCloseTo(1200);
    expect(waveTick(anchor, 1000 / 480, 9000, 1920)).toBe(960 + 1920);
    expect(waveTick(anchor, 1000 / 480, 500, 1920)).toBe(960);
  });

  it('has no wave before a key or a pace', () => {
    expect(waveTick(null, 2, 0, 1920)).toBeNull();
    expect(waveTick({ tick: 0, atMs: 0 }, null, 0, 1920)).toBeNull();
  });
});

describe('paceColour', () => {
  it('core_13.AC5 colours a key green in step, yellow a little off and orange far off, never the red of a wrong note', () => {
    expect(paceColour({ side: 'even', far: false })).toBe(NOTE_COLOURS.standard.right);
    expect(paceColour({ side: 'late', far: false })).toBe(NOTE_COLOURS.standard.mistimed);
    expect(paceColour({ side: 'early', far: true })).toBe(NOTE_COLOURS.standard.mistimedWorst);
  });
});

describe('laneDots near the notes', () => {
  it('core_13.AC7 keeps a dot that touches a note head, such as middle C between the staves', () => {
    // middle C in the right hand sits between the staves, on the lane
    const middle = chartWith([{ tick: 0, dur: 480, midi: 60 }, { tick: 480, dur: 480, midi: 64 }, { tick: 0, dur: 960, midi: 48, track: 'lh' }]);
    const layout = layoutStaff(middle, { viewport: { width: 1366, height: 700 }, staffGap: 'short' });
    const dots = laneDots(layout, middle, 'between');
    const c = layout.notes.find((n) => middle.notes[n.index]!.midi === 60)!;
    expect(dots.some((d) => d.note && d.tick === 0 && Math.abs(d.x - c.column) < 0.01)).toBe(true);
    expect(dots.filter((d) => d.tick < 1920)).toHaveLength(32);
  });
});

describe('a tuned lane', () => {
  it('core_13.AC8 moves the lane down or up by the staff spaces the player set, never off the sheet', () => {
    const S = grand.staffSpace;
    const at = (offset: number) => laneDots(grand, hands, 'between', offset)[0]!.y;
    expect(at(1) - at(0)).toBeCloseTo(S);
    expect(at(-1) - at(0)).toBeCloseTo(-S);
    expect(at(-100)).toBeGreaterThan(0);
  });

  it('core_13.AC8 knows which staves a note dot stands for', () => {
    const first = laneDots(grand, hands, 'above').find((d) => d.tick === 0)!;
    expect(first.staves).toEqual([0, 1]);
    const second = laneDots(grand, hands, 'above').find((d) => d.tick === 480)!;
    expect(second.staves).toEqual([0]); // the left hand holds its half note
  });

  it('core_13.AC8 draws each kind of dot as strong as the player set it, a hidden one not at all', () => {
    const look = defaultLaneLook();
    const ghost: LaneDot = { system: 0, x: 0, y: 0, tick: 60, kind: 'ghost', note: false, staves: [], grid: true };
    const beat: LaneDot = { ...ghost, tick: 480, kind: 'beat' };
    const bass: LaneDot = { ...beat, note: true, staves: [1] };
    expect(dotLook(ghost, look)).toEqual({ role: 'ghost', strength: 1 });
    const tuned = { ...look, dots: { ghost: 0, beat: 0.5, top: 1, bottom: 0 } };
    expect(dotLook(ghost, tuned).strength).toBe(0);
    expect(dotLook(beat, tuned)).toEqual({ role: 'beat', strength: 0.5 });
    // a bass note hidden: its dot falls back to the beat it stands on
    expect(dotLook(bass, tuned)).toEqual({ role: 'beat', strength: 0.5 });
    expect(dotLook({ ...bass, staves: [0, 1] }, tuned)).toEqual({ role: 'note', strength: 1 });
    // a note off the grid has nothing to fall back to
    expect(dotLook({ ...bass, grid: false, kind: 'ghost' }, tuned).strength).toBe(0);
  });

  it('core_13.AC8 a wider wave reaches further, and one of no width lifts nothing', () => {
    expect(laneLift(960, 960 + 240, 480, 1)).toBeCloseTo(0.75);
    expect(laneLift(960, 960 + 240, 480)).toBe(0);
    expect(laneLift(960, 960, 480, 0)).toBe(0);
  });

  it('core_13.AC8 puts a lane added by a click where the click was, from the nearer of above and between', () => {
    const S = grand.staffSpace;
    const between = laneY(grand, 0, 'between');
    const above = laneY(grand, 0, 'above');
    expect(laneAt(grand, 0, between + 0.6 * S)).toEqual({ place: 'between', offset: 0.5 });
    expect(laneAt(grand, 0, above - 0.3 * S)).toEqual({ place: 'above', offset: -0.25 });
    // never further than the player could move it
    expect(laneAt(grand, 0, between + 100 * S).offset).toBe(LANE_LIMITS.offset);
    // a single staff has only the lane above
    expect(laneAt(single, 0, laneY(single, 0, 'above') + S).place).toBe('above');
  });

  it('core_13.AC8 offers each tuning in steps from the most to the least, every step within the limits', () => {
    expect(LANE_STEPS.strength[0]).toBe(1);
    expect(LANE_STEPS.strength.at(-1)).toBe(0);
    for (const h of LANE_STEPS.height) expect(h).toBeLessThanOrEqual(LANE_LIMITS.height);
    for (const r of LANE_STEPS.reach) expect(r).toBeLessThanOrEqual(LANE_LIMITS.reach);
    expect(LANE_STEPS.height).toContain(defaultLaneLook().wave.height);
    expect(LANE_STEPS.reach).toContain(defaultLaneLook().wave.reach);
  });
});

describe('the beat dots stand on the meter\'s pulse (core_09.AC70, d332)', () => {
  const beatsOf = (meter: { num: number; den: number }, bar: number) => {
    const eighths = chartWith(Array.from({ length: bar / 240 }, (_, i) => ({ tick: i * 240, dur: 240, midi: 60 + (i % 5) })), { meterMap: [{ tick: 0, ...meter }] });
    const dots = laneDots(layoutStaff(eighths, { viewport: { width: 1366, height: 600 } }), eighths, 'above');
    return { beats: dots.filter((d) => d.kind !== 'ghost').map((d) => [d.tick, d.kind]), count: dots.length };
  };

  it('core_09.AC70 two beat dots a bar in 6/8, three in 9/8, three in 3/8 and two in 2/2, the first bigger', () => {
    expect(beatsOf({ num: 6, den: 8 }, 1440).beats).toEqual([[0, 'downbeat'], [720, 'beat']]);
    expect(beatsOf({ num: 9, den: 8 }, 2160).beats).toEqual([[0, 'downbeat'], [720, 'beat'], [1440, 'beat']]);
    expect(beatsOf({ num: 3, den: 8 }, 720).beats).toEqual([[0, 'downbeat'], [240, 'beat'], [480, 'beat']]);
    expect(beatsOf({ num: 2, den: 2 }, 1920).beats).toEqual([[0, 'downbeat'], [960, 'beat']]);
  });

  it('core_09.AC70 keeps a ghost dot every thirty-second in every meter', () => {
    expect(beatsOf({ num: 6, den: 8 }, 1440).count).toBe(24);
  });
});

describe('clickWaveTick', () => {
  // a 4/4 bar from tick 1920, a click at 120 BPM (500 ms a quarter) whose beat 2 (0-based 1) sounded at 10000 ms
  const bar = { startTick: 1920, endTick: 3840 };
  const beat = { beatInBar: 1, atMs: 10000 };

  it('core_13.AC9 stands on the beat dot of the click just heard, in the bar the student is at', () => {
    expect(clickWaveTick(bar, beat, 500, 10000, 480)).toBe(2400);
  });

  it('core_13.AC9 runs on toward the next beat at the click\'s tempo, reaching it as it sounds', () => {
    expect(clickWaveTick(bar, beat, 500, 10250, 480)).toBe(2640);
    expect(clickWaveTick(bar, beat, 500, 10500, 480)).toBe(2880);
  });

  it('core_09.AC123 in learning the click of a bar is as long as that bar\'s own beat; the free click keeps the first meter\'s', () => {
    const meters = [{ tick: 0, num: 2, den: 4 }, { tick: 960, num: 12, den: 16 }];
    expect([0, 960, 2400].map((startTick) => clickedQuarters(meters, { startTick }, true, 480))).toEqual([1, 0.75, 0.75]);
    expect([0, 960].map((startTick) => clickedQuarters(meters, { startTick }, false, 480))).toEqual([1, 1]);
    expect(clickedQuarters(meters, null, true, 480)).toBe(1);
  });

  it('core_09.AC70 counts the click heard in the meter\'s pulse: the second dotted quarter of a 6/8 bar', () => {
    const sixEight = { startTick: 1440, endTick: 2880 };
    expect(clickWaveTick(sixEight, beat, 500, 10000, 480, 1.5)).toBe(2160);
    expect(clickWaveTick(sixEight, beat, 500, 10250, 480, 1.5)).toBe(2400);
  });

  it('core_13.AC9 never runs past the bar, and has no place without a click heard', () => {
    expect(clickWaveTick(bar, { beatInBar: 3, atMs: 10000 }, 500, 11000, 480)).toBe(3840);
    expect(clickWaveTick(bar, null, 500, 10000, 480)).toBeNull();
    expect(clickWaveTick(null, beat, 500, 10000, 480)).toBeNull();
  });
});

describe('laneArrow (ft_1_64 rule 12)', () => {
  it('points left past the dot for an early key, right for a late one, taller than the dot; none in time or without an arrow', () => {
    const early = laneArrow({ side: 'early', far: false, arrow: true }, 100, 50, 10)!;
    const late = laneArrow({ side: 'late', far: true, arrow: true }, 100, 50, 10)!;
    expect(Math.min(...early.map((p) => p.x))).toBeLessThan(90);
    expect(Math.max(...early.map((p) => p.x))).toBeLessThan(90);
    expect(Math.min(...late.map((p) => p.x))).toBeGreaterThan(110);
    expect(Math.max(...late.map((p) => p.y)) - Math.min(...late.map((p) => p.y))).toBeGreaterThan(20);
    expect(laneArrow({ side: 'even', far: false, arrow: true }, 100, 50, 10)).toBeNull();
    expect(laneArrow({ side: 'late', far: false }, 100, 50, 10)).toBeNull();
  });
});

describe('liftedY', () => {
  it('core_13.AC7 lifts a dot by the wave, but never over the top of the sheet: the first line has no paper above it', () => {
    expect(liftedY(100, 16, 5, 8)).toBe(84);
    expect(liftedY(20, 16, 5, 8)).toBe(13); // its top edge on the sheet's
    // a dot with no room at rest stays where it is
    expect(liftedY(10, 16, 5, 8)).toBe(10);
  });
});

describe('the tuning preview runs both waves (core_13 rule 10)', () => {
  const at = (quarters: number) => previewWaves(quarters, 480, 8 * 480);

  it('core_13.AC9 a lane that follows the click is told from one that follows the student once a key comes late', () => {
    expect(at(2)).toEqual({ student: 960, click: 960 });
    const { quarter, lateBy } = PREVIEW_LATE_KEY;
    // the student's wave has run past the dot and goes back to it as the late key comes; the click's runs on
    expect(at(quarter + lateBy / 2).student).toBeGreaterThan(quarter * 480);
    expect(at(quarter + lateBy).student).toBeCloseTo(quarter * 480);
    expect(at(6).student).toBeCloseTo((6 - lateBy) * 480);
    expect(at(6).click).toBe(6 * 480);
    expect(at(8.5)).toEqual(at(0.5));
  });
});
