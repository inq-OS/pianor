import { describe, expect, it } from 'vitest';
import { KiurLife, songflightTop, wayTo, type KiurAct, type KiurWish } from './kiurLife';
import { OUTSIDE } from './kiurFlight';
import { PERCHES, PERCH_IDS, type PerchId } from './kiurPerches';

const DAY: KiurWish = { phase: 'day', window: false, hold: false, hush: false };
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const MINUTE = 60_000;

/** The acts of `minutes` of Kiur's life, watched ten times a second. */
function acts(seed: number, wish: KiurWish, minutes = 10): KiurAct[] {
  const life = new KiurLife(seed), out: KiurAct[] = [];
  for (let time = 0; time < minutes * MINUTE; time += 100) {
    const act = life.at(time, wish);
    if (act !== out.at(-1)) out.push(act);
  }
  return out;
}
const flights = (all: readonly KiurAct[]) => all.filter((act) => act.doing === 'fly' || act.doing === 'songflight');

describe('what Kiur does in the living room (ft_1_66)', () => {
  it('ft_1_66.AC6 by day he does every small act, and never the same one twice in a row but looking about', () => {
    const all = SEEDS.map((seed) => acts(seed, DAY));
    const seen = new Set(all.flat().map((act) => act.doing));
    for (const doing of ['look', 'wag', 'preen', 'stretch', 'shake', 'peck', 'walk', 'sing', 'doze', 'fly', 'songflight', 'land'] as const) expect(seen, doing).toContain(doing);
    for (const life of all) life.forEach((act, i) => {
      if (i > 0 && !['look', 'walk'].includes(act.doing)) expect(act.doing).not.toBe(life[i - 1]!.doing);
    });
  });

  it('ft_1_66.AC6 each act begins where and as the one before ended, so he never jumps', () => {
    for (const seed of SEEDS) {
      const all = acts(seed, seed % 2 ? DAY : { ...DAY, window: true });
      for (let i = 1; i < all.length; i++) {
        expect(all[i]!.start).toEqual(all[i - 1]!.end);
        expect(all[i]!.yaw).toBe(all[i - 1]!.toYaw);
        expect(all[i]!.from).toBe(all[i - 1]!.until);
      }
    }
  });

  it('ft_1_66.AC7 he flies between all his perches, three or four times a minute, and comes down on the perch', () => {
    const all = SEEDS.map((seed) => flights(acts(seed, DAY)));
    expect(new Set(all.flat().map((act) => act.perch))).toEqual(new Set(PERCH_IDS));
    const aMinute = all.flat().length / SEEDS.length / 10;
    expect(aMinute).toBeGreaterThan(2.5);
    expect(aMinute).toBeLessThan(4.5);
    for (const act of all.flat()) {
      const { x, y, z, ground } = PERCHES[act.perch as PerchId];
      expect(act.end.y).toBe(y);
      expect(Math.abs(act.end.x - x)).toBeLessThanOrEqual(ground?.x ?? 0);
      expect(Math.abs(act.end.z - z)).toBeLessThanOrEqual(ground?.z ?? 0);
    }
  });

  it('ft_1_66.AC6 he walks only on the rug, and sings only from a high perch', () => {
    for (const act of SEEDS.flatMap((seed) => acts(seed, DAY))) {
      if (act.doing === 'walk') expect(PERCHES[act.perch as PerchId].ground).toBeDefined();
      if (act.doing === 'sing') expect(PERCHES[act.perch as PerchId].high).toBe(true);
    }
  });

  it('ft_1_66.AC10 by night with nobody to meet he sleeps on the bed and does nothing else', () => {
    for (const act of acts(1, { ...DAY, phase: 'night' })) expect([act.doing, act.perch]).toEqual(['asleep', 'bed']);
  });

  it('ft_1_66.AC10 as night falls he flies to his bed and sleeps, and in the morning he wakes with a stretch', () => {
    const life = new KiurLife(3);
    let time = 0;
    const until = (wish: KiurWish, ms: number) => {
      const seen: string[] = [];
      for (const end = time + ms; time < end; time += 100) { const { doing } = life.at(time, wish); if (seen.at(-1) !== doing) seen.push(doing); }
      return seen;
    };
    until(DAY, MINUTE);
    const night = until({ ...DAY, phase: 'night' }, 15_000);
    expect(night.at(-1)).toBe('asleep');
    expect(life.at(time, { ...DAY, phase: 'night' }).perch).toBe('bed');
    expect(until({ ...DAY, phase: 'dawn' }, 3000).slice(0, 2)).toContain('wake');
  });

  it('ft_1_66.AC4 with the window open he is found on its sill, at any hour, and is there more than anywhere else', () => {
    for (const phase of ['day', 'night'] as const) for (const seed of SEEDS) {
      const all = acts(seed, { ...DAY, phase, window: true }, 20);
      expect(all[0]!.perch).toBe('sill');
      const spent = (id: string) => all.filter((act) => act.perch === id && act.doing !== 'fly').reduce((sum, act) => sum + act.until - act.from, 0);
      const total = all.reduce((sum, act) => sum + act.until - act.from, 0);
      expect(spent('sill') / total).toBeGreaterThan(0.35);
      for (const id of PERCH_IDS) if (id !== 'sill') expect(spent(id)).toBeLessThan(spent('sill'));
    }
  });

  it('ft_1_66.AC8 while the student has to do with him he comes down, turns to them and stays', () => {
    for (const seed of SEEDS) {
      const life = new KiurLife(seed);
      let time = 0;
      while (life.at(time, DAY).doing !== 'fly') time += 100;
      const { perch } = life.at(time, DAY);
      for (const landed = time + 4000; time < landed; time += 100) life.at(time, { ...DAY, hold: true });
      for (const end = time + MINUTE; time < end; time += 100) {
        const act = life.at(time, { ...DAY, hold: true });
        expect([act.doing, act.perch]).toEqual(['attend', perch]);
      }
    }
  });

  it('ft_1_66.AC8 asleep, he wakes when he is needed and sleeps on afterwards', () => {
    const life = new KiurLife(1), night: KiurWish = { ...DAY, phase: 'night' };
    expect(life.at(0, night).doing).toBe('asleep');
    expect(life.at(100, { ...night, hold: true }).doing).toBe('wake');
    expect(life.at(4000, { ...night, hold: true }).doing).toBe('attend');
    expect(life.at(4600, night).doing).toBe('asleep');
  });

  it('ft_1_66.AC9 hushed, he breaks off his song and starts none', () => {
    const life = new KiurLife(5);
    let time = 0;
    while (life.at(time, DAY).doing !== 'sing') time += 100;
    expect(life.at(time, { ...DAY, hush: true }).doing).not.toBe('sing');
    for (const act of SEEDS.flatMap((seed) => acts(seed, { ...DAY, hush: true }))) expect(['sing', 'songflight']).not.toContain(act.doing);
  });

  it('ft_1_66.AC7 a perch that is not there now is left and not flown to', () => {
    for (const seed of SEEDS) for (const act of acts(seed, { ...DAY, without: ['chair'] })) expect(act.perch).not.toBe('chair');
  });

  it('kept to his bed he sleeps there whatever the hour and the window', () => {
    for (const act of acts(1, { ...DAY, window: true, abed: true }, 3)) expect([act.doing, act.perch]).toEqual(['asleep', 'bed']);
  });

  it('put to bed for the intro he is there at once, in the middle of a flight too, and sleeps on while he is held', () => {
    for (const seed of SEEDS) {
      const life = new KiurLife(seed);
      let time = 0;
      while (life.at(time, DAY).doing !== 'fly') time += 100;
      for (const end = time + 20_000; time < end; time += 100) expect(life.at(time + 100, { ...DAY, abed: true, hold: true })).toMatchObject({ doing: 'asleep', perch: 'bed' });
      time += 100;
      expect(life.at(time, DAY).doing).toBe('wake');
    }
  });

  it('ft_1_66.AC4 a visit left before he reached the opened window does not send him from the sill to the sill on the next', () => {
    for (const seed of SEEDS) {
      const life = new KiurLife(seed);
      for (let time = 0; time < 5000; time += 100) life.at(time, DAY);
      life.at(5000, { ...DAY, window: true });
      for (let time = 100_000; time < 200_000; time += 100) {
        const act = life.at(time, { ...DAY, window: true });
        if (act.doing === 'fly') expect(act.start).not.toEqual(act.end);
      }
    }
  });

  it('after a long time unseen he is simply found somewhere, with none of the time between worked through', () => {
    const life = new KiurLife(1);
    life.at(0, DAY);
    const act = life.at(3_600_000, DAY);
    expect(act.from).toBe(3_600_000);
    expect(act.doing).toBe('look');
  });

  it('ft_1_66.AC4 a room that learns a moment after it opens that its window is open finds him on the sill; later on he flies there from his next act on, from his bed once he has woken', () => {
    const life = new KiurLife(2);
    life.at(0, DAY);
    expect(life.at(400, { ...DAY, window: true })).toMatchObject({ doing: 'look', perch: 'sill' });
    const later = new KiurLife(2);
    for (let time = 0; time < 10_000; time += 100) later.at(time, DAY);
    const seen: KiurAct[] = [];
    for (let time = 10_000; seen.at(-1)?.perch !== 'sill'; time += 100) seen.push(later.at(time, { ...DAY, window: true }));
    expect(new Set(seen.map((act) => act.seed)).size).toBeLessThanOrEqual(3);
    const asleep = new KiurLife(3), night: KiurWish = { ...DAY, phase: 'night' };
    const doing: string[] = [];
    for (let time = 0; time < 9000; time += 100) {
      const act = asleep.at(time, { ...night, window: time > 5000 });
      if (doing.at(-1) !== `${act.doing} ${act.perch}`) doing.push(`${act.doing} ${act.perch}`);
    }
    expect(doing.slice(0, 3)).toEqual(['asleep bed', 'wake bed', 'fly sill']);
  });

  it('ft_1_66.AC13 now and then he goes out through the open window and is back on its sill in a while; never with it shut, nor by night', () => {
    const open = { ...DAY, window: true }, all = SEEDS.map((seed) => acts(seed, open, 20));
    const outings = all.flat().filter((act) => act.doing === 'away');
    expect(outings.length / SEEDS.length / 20).toBeGreaterThan(0.2);
    expect(outings.length / SEEDS.length / 20).toBeLessThan(1);
    for (const life of all) life.forEach((act, i) => {
      if (act.doing !== 'away') return;
      expect(act.until - act.from).toBeLessThan(17_000);
      expect(life[i - 1]).toMatchObject({ doing: 'fly', end: OUTSIDE });
      if (life[i + 1]) expect(life[i + 1]).toMatchObject({ doing: 'fly', perch: 'sill', start: OUTSIDE });
    });
    for (const wish of [DAY, { ...open, phase: 'night' as const }]) for (const act of SEEDS.flatMap((seed) => acts(seed, wish))) expect(act.perch).not.toBe('out');
  });

  it('ft_1_66.AC13 wanted in the room while he is out he comes in at once, and with the window shut on him he is found inside', () => {
    for (const seed of SEEDS) {
      const out = () => {
        const life = new KiurLife(seed);
        let time = 0;
        while (life.at(time, { ...DAY, window: true }).doing !== 'away') time += 100;
        return { life, time };
      };
      const held = out();
      expect(held.life.at(held.time + 100, { ...DAY, window: true, hold: true })).toMatchObject({ doing: 'fly', perch: 'sill' });
      expect(held.life.at(held.time + 2500, { ...DAY, window: true, hold: true })).toMatchObject({ doing: 'attend', perch: 'sill' });
      const shut = out();
      expect(shut.life.at(shut.time + 100, DAY).perch).not.toBe('out');
    }
  });

  it('ft_1_66.AC14 sent out from wherever he is he is back on the sill in under four seconds, stays there while he is held and is not sent twice', () => {
    for (const seed of SEEDS) for (const start of [500, 20_000, 47_300, 80_100]) {
      const life = new KiurLife(seed), open = { ...DAY, window: true }, sent = { ...open, hold: true, fetch: true };
      let time = 0;
      for (; time < start; time += 100) life.at(time, open);
      const doing: string[] = [];
      let back = 0, came = false;
      for (const end = time + 12_000; time < end; time += 20) {
        const act = life.at(time, sent), now = `${act.doing} ${act.perch}`;
        if (doing.at(-1) !== now) doing.push(now);
        if (act.doing === 'fly' && act.start.x === OUTSIDE.x) came = true;
        if (now === 'attend sill' && came) back ||= time - start;
      }
      expect(back, doing.join()).toBeGreaterThan(0);
      expect(back, doing.join()).toBeLessThan(4000);
      expect(doing.filter((now) => now === 'away out').length).toBeLessThanOrEqual(1);
      expect(doing.slice(-1)).toEqual(['attend sill']);
    }
  });

  it('ft_1_66.AC14 with the student on his back he goes round the room and out, from wherever he is, out there too, and stays out', () => {
    for (const seed of SEEDS) for (const start of [500, 20_000, 47_300]) {
      const life = new KiurLife(seed), open = { ...DAY, window: true };
      let time = 0;
      for (; time < start; time += 100) life.at(time, open);
      const doing: string[] = [];
      for (const end = time + 9000; time < end; time += 20) {
        const act = life.at(time, { ...open, hold: true, ride: true });
        if (doing.at(-1) !== act.doing) doing.push(act.doing);
      }
      expect(doing.at(-1), doing.join()).toBe('away');
      expect(doing.slice(-2), doing.join()).toEqual(['ride', 'away']);
    }
  });

  it('ft_1_66.AC14 picked while he is still on his way out, he comes in for the student first, soon', () => {
    for (const seed of SEEDS) for (const since of [100, 500, 900, 1300]) {
      const life = new KiurLife(seed), open = { ...DAY, window: true };
      let time = 0;
      for (; time < 20_000; time += 20) life.at(time, open);
      for (const end = time + since; time < end; time += 20) life.at(time, { ...open, fetch: true });
      const start = time;
      let gone = 0;
      for (const end = time + 6000; time < end && gone === 0; time += 20) if (life.at(time, { ...open, hold: true, ride: true }).doing === 'ride') gone = time - start;
      expect(gone, `${seed} ${since}`).toBeGreaterThan(0);
      expect(gone, `${seed} ${since}`).toBeLessThan(2600);
    }
  });

  it('the same seed gives the same day', () => {
    expect(acts(9, DAY, 3)).toEqual(acts(9, DAY, 3));
  });

  it('the way he faces is told as the viewer sees it, and his song flight stays under the ceiling', () => {
    expect(wayTo(PERCHES.rug, { x: 3, z: 2.25 })).toBeGreaterThan(60);
    expect(wayTo(PERCHES.rug, { x: -3, z: 2.25 })).toBeLessThan(-60);
    for (const id of PERCH_IDS) expect(songflightTop(PERCHES[id])).toBeLessThan(2.1);
  });
});
