import { describe, expect, it } from 'vitest';
import { beamAcross, dustAt, firefliesAt, mothsAt, sparksAt, sprayAt } from './motes';
import type { Beam } from './motes';
import { STILL_AIR, airOf } from './windField';

const FIRE = { x: 200, y: 150 };

describe('ft_1_19.AC12 motes that glow (motes.ts: modern-looking sparks and fireflies in 1990s pixel art)', () => {
  it('sparks rise from the fire, cool and go out, and the same moment always looks the same', () => {
    let seen = 0;
    for (let t = 0; t < 60_000; t += 70) {
      const sparks = sparksAt(t, FIRE, STILL_AIR, () => 1);
      seen += sparks.length;
      for (const s of sparks) {
        expect(s.y).toBeLessThan(FIRE.y);
        expect(s.y).toBeGreaterThan(FIRE.y - 130);
        expect(s.glow).toBeGreaterThanOrEqual(0);
        expect(s.glow).toBeLessThanOrEqual(1);
      }
    }
    expect(seen).toBeGreaterThan(0);
    expect(sparksAt(12_345, FIRE, STILL_AIR, () => 1)).toEqual(sparksAt(12_345, FIRE, STILL_AIR, () => 1));
  });

  it('a hotter fire throws more sparks, and a strong wind bends them its way', () => {
    const count = (heat: number) => {
      let n = 0;
      for (let t = 0; t < 120_000; t += 100) n += sparksAt(t, FIRE, STILL_AIR, () => heat).length;
      return n;
    };
    expect(count(1)).toBeGreaterThan(count(0) * 1.5);
    let lean = 0;
    for (let t = 0; t < 120_000; t += 100) for (const s of sparksAt(t, FIRE, airOf(3, -1), () => 1)) lean += s.x - FIRE.x;
    expect(lean).toBeLessThan(0);
  });

  it('sparks live a few seconds, and some climb on far up, into the sky', () => {
    let high = 0, low = 0;
    for (let t = 0; t < 120_000; t += 100) {
      for (const s of sparksAt(t, FIRE, STILL_AIR, () => 1)) {
        if (FIRE.y - s.y > 60) high++;
        else low++;
      }
    }
    expect(high).toBeGreaterThan(0);
    expect(low).toBeGreaterThan(high);
    // living longer, several are in the air at once
    const now = sparksAt(30_000, FIRE, STILL_AIR, () => 1).length;
    expect(now).toBeGreaterThan(4);
  });

  it('sparks are sharp dots that rise nearly straight, even in a storm, never thrown sideways', () => {
    for (let t = 0; t < 120_000; t += 100) {
      for (const s of sparksAt(t, FIRE, airOf(3, 1), () => 1)) {
        expect(s.size).toBe(0);
        // far more up than across
        expect(Math.abs(s.x - FIRE.x)).toBeLessThan(Math.max(4, (FIRE.y - s.y) * 0.6));
      }
    }
  });

  it('a young hot spark draws a short streak of dimmer, redder dots under it, and an old one none', () => {
    let streaks = 0;
    for (let t = 0; t < 60_000; t += 70) {
      const sparks = sparksAt(t, FIRE, STILL_AIR, () => 1);
      const heads = sparks.filter((s) => !s.trail);
      for (const tail of sparks.filter((s) => s.trail)) {
        streaks++;
        const head = heads.find((h) => h.id === tail.id)!;
        expect(head).toBeDefined();
        expect(tail.y).toBeGreaterThan(head.y);
        expect(tail.y - head.y).toBeLessThan(6);
        expect(tail.glow).toBeLessThan(head.glow);
        expect(tail.size).toBe(0);
      }
      // only one dot in three or so is a streak: the spark is the dot, the streak a hint
      expect(sparks.filter((s) => s.trail).length).toBeLessThanOrEqual(heads.length);
    }
    expect(streaks).toBeGreaterThan(50);
  });

  it('a spark wavers more on the hot air the higher it has climbed', () => {
    const sway = (low: boolean) => {
      let sum = 0, n = 0;
      for (let t = 0; t < 120_000; t += 50) {
        for (const s of sparksAt(t, FIRE, STILL_AIR, () => 1)) {
          if (s.trail) continue;
          const up = FIRE.y - s.y;
          if (low ? up > 6 && up < 18 : up > 30) { sum += Math.abs(s.x - FIRE.x); n++; }
        }
      }
      return sum / n;
    };
    expect(sway(false)).toBeGreaterThan(1.3 * sway(true));
  });

  it('fireflies stay over their patch of grass and are dark some of the time', () => {
    const box = { x: 40, y: 200, w: 300, h: 60 };
    let lit = 0, dark = 0;
    for (let t = 0; t < 60_000; t += 100) {
      const flies = firefliesAt(t, box, 6);
      if (flies.length < 6) dark++;
      for (const f of flies) {
        lit++;
        expect(f.x).toBeGreaterThanOrEqual(box.x);
        expect(f.x).toBeLessThanOrEqual(box.x + box.w);
        expect(f.y).toBeGreaterThanOrEqual(box.y);
        expect(f.y).toBeLessThanOrEqual(box.y + box.h);
      }
    }
    expect(lit).toBeGreaterThan(0);
    expect(dark).toBeGreaterThan(0);
  });

  it('moths keep near their lamp on paths that never settle, as sharp dots, and are away or unseen some of the time', () => {
    const lamp = { x: 300, y: 80 };
    const places = new Set<string>();
    let seen = 0, fewer = 0;
    for (let t = 0; t < 60_000; t += 50) {
      const moths = mothsAt(t, lamp, 4);
      if (moths.length < 4) fewer++;
      for (const m of moths) {
        seen++;
        expect(m.size).toBe(0);
        expect(Math.abs(m.x - lamp.x)).toBeLessThan(22);
        expect(Math.abs(m.y - lamp.y)).toBeLessThan(15);
        places.add(`${Math.round(m.x)},${Math.round(m.y)}`);
      }
    }
    expect(seen).toBeGreaterThan(1000);
    expect(fewer).toBeGreaterThan(100);
    expect(places.size).toBeGreaterThan(150);
    expect(mothsAt(4321, lamp, 4, 2)).toEqual(mothsAt(4321, lamp, 4, 2));
  });

  it('dust lights only inside its slanted beam, fades at the soft sides of the beam, and the near specks are bigger and quicker', () => {
    const beam: Beam = { from: [{ x: 190, y: 100 }, { x: 232, y: 122 }], to: [{ x: 248, y: 266 }, { x: 318, y: 252 }] };
    const corners = [beam.from[0], beam.from[1], beam.to[1], beam.to[0]];
    const side = (a: { x: number; y: number }, b: { x: number; y: number }, p: { x: number; y: number }) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    let most = 0, least = 99;
    let edge = 0, edgeN = 0, middle = 0, middleN = 0;
    for (let t = 0; t < 120_000; t += 100) {
      const dust = dustAt(t, beam, 24);
      most = Math.max(most, dust.length);
      least = Math.min(least, dust.length);
      for (const d of dust) {
        // inside the quad: on the same side of all four edges
        const sides = corners.map((a, i) => Math.sign(side(a, corners[(i + 1) % 4]!, d)));
        expect(new Set(sides.filter((v) => v !== 0)).size).toBe(1);
        expect(d.glow).toBeLessThanOrEqual(0.8);
        expect(d.size).toBeGreaterThan(0);
        const across = beamAcross(beam, d);
        if (across < 0.12 || across > 0.88) { edge += d.glow; edgeN++; } else if (across > 0.35 && across < 0.65) { middle += d.glow; middleN++; }
      }
    }
    expect(most).toBeGreaterThan(8);
    expect(least).toBeLessThan(most);
    expect(edge / Math.max(1, edgeN)).toBeLessThan(0.7 * (middle / middleN));
    // a near speck (big) travels farther in a second than a far one (small)
    const travel = (big: boolean) => {
      let sum = 0, n = 0;
      for (let t = 0; t < 60_000; t += 1000) {
        const a = dustAt(t, beam, 24, 3, true), b = dustAt(t + 1000, beam, 24, 3, true);
        a.forEach((d, k) => { const e = b[k]!; if ((d.size > 3.5) === big) { sum += Math.hypot(e.x - d.x, e.y - d.y); n++; } });
      }
      return sum / n;
    };
    expect(travel(true)).toBeGreaterThan(1.3 * travel(false));
    expect(dustAt(4321, beam, 24, 2)).toEqual(dustAt(4321, beam, 24, 2));
  });

  it('spray flies only in a wind, more in a storm, and falls back to the rock it left', () => {
    const rocks = [{ x: 100, y: 120 }, { x: 160, y: 124 }];
    const total = (wind: 0 | 1 | 2 | 3) => {
      let n = 0;
      for (let t = 0; t < 120_000; t += 100) {
        const drops = sprayAt(t, rocks, airOf(wind, 1));
        n += drops.length;
        for (const d of drops) expect(d.y).toBeLessThanOrEqual(125);
      }
      return n;
    };
    expect(total(0)).toBe(0);
    expect(total(3)).toBeGreaterThan(total(1));
  });
});
