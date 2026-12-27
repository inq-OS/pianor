import { describe, expect, it } from 'vitest';
import { bearingOf } from '../character/bearing';
import { Random } from '../random';
import { distance } from '../world/world';
import { groundWay, onGround, sizeAt, walkedPlaces } from './ground';
import { sceneDataSchema, type SceneData } from './scene';
import { SceneWalkers, STROLL } from './sceneWalkers';

const files = import.meta.glob<unknown>('../../../content/scenes/*.json', { eager: true, import: 'default' });
const scenes = Object.values(files).map((raw) => sceneDataSchema.parse(raw));
const grounds = scenes.filter((s): s is SceneData & { ground: NonNullable<SceneData['ground']> } => s.ground !== undefined);
const FRAME = 40;

/** Runs `ms` in frames, `each` after every one. */
function run(walkers: SceneWalkers, ms: number, each: () => void = () => undefined, held?: ReadonlySet<string>): void {
  for (let t = 0; t < ms; t += FRAME) {
    walkers.tick(FRAME, held);
    each();
  }
}

describe('the ground of a scene (ft_1_24.AC10)', () => {
  it('ft_1_24.AC10 a figure is as large as its height in the picture says, in proportion between two sizes and never beyond them', () => {
    const ground = { sizes: [{ y: 100, scale: 0.5 }, { y: 200, scale: 1 }] };
    expect([50, 100, 150, 200, 300].map((y) => sizeAt(ground, y))).toEqual([0.5, 0.5, 0.75, 1, 1]);
  });

  it('ft_1_24.AC10 the knoll, the crossroads and the plaza have a ground', () => {
    expect(grounds.map((s) => s.id).sort()).toEqual(['crossroads', 'knoll', 'plaza']);
  });

  it.each(grounds.map((s) => [s.id, s] as const))('ft_1_24.AC10 %s: the places on the ground are as large as the ground says, every exit named is the scene\'s, and every way keeps to the lines', (_id, scene) => {
    const { ground } = scene, places = walkedPlaces(scene);
    expect(places.length).toBeGreaterThan(1);
    for (const p of places) expect(Math.abs((p.scale ?? 1) - sizeAt(ground, p.y)), p.id).toBeLessThan(0.03);
    for (const out of ground.outs) {
      expect(scene.exits.map((e) => e.id)).toContain(out.exit);
      expect(onGround(ground, out), out.exit).toBe(true);
      // nobody comes from nowhere: a figure (72 x 104 at life size) is beyond the picture's edge there, or a speck far off
      const scale = sizeAt(ground, out.y);
      expect(scale <= 0.2 || out.x + 36 * scale <= 0 || out.x - 36 * scale >= 640 || out.y - 104 * scale >= 360, out.exit).toBe(true);
    }
    const stops = [...places, ...ground.outs];
    for (const a of stops) for (const b of stops) if (a !== b) for (const point of groundWay(ground, a, b)) expect(onGround(ground, point)).toBe(true);
  });

  it('ft_1_24.AC10 the oak spirit\'s place is off the ground', () => {
    expect(walkedPlaces(scenes.find((s) => s.id === 'knoll')!).map((p) => p.id)).not.toContain('in-the-tree');
  });
});

describe('who is where in a scene (ft_1_24.AC10)', () => {
  const plaza = grounds.find((s) => s.id === 'plaza')!, knoll = grounds.find((s) => s.id === 'knoll')!;
  const place = (scene: SceneData, id: string) => scene.places.find((p) => p.id === id)!;

  it.each(grounds.map((s) => [s.id, s] as const))('ft_1_24.AC10 %s: over an hour they walk on the ground, one at a time, never jump, stand on places of their own and are mostly at rest', (_id, scene) => {
    const [first, last] = [walkedPlaces(scene)[0]!, walkedPlaces(scene).at(-1)!];
    for (let seed = 0; seed < 3; seed++) {
      const walkers = new SceneWalkers(scene, `hour#${seed}`), visited = new Set<string>();
      walkers.stand('a', last);
      walkers.stand('b', first);
      let walking = 0, frames = 0, most = 0, leap = 0, nearest = Infinity, before = [walkers.stance('a')!, walkers.stance('b')!];
      run(walkers, 3_600_000, () => {
        const now = [walkers.stance('a')!, walkers.stance('b')!], moving = now.filter((s) => s.walking).length;
        now.forEach((s, i) => {
          leap = Math.max(leap, distance(s, before[i]!));
          if (!s.walking) visited.add(`${i}:${s.x}`);
        });
        most = Math.max(most, moving);
        if (moving === 0) nearest = Math.min(nearest, distance(now[0]!, now[1]!));
        walking += moving;
        frames += 1;
        before = now;
      });
      expect(leap).toBeLessThan(8);
      expect(most).toBe(1);
      expect(nearest).toBeGreaterThan(10);
      expect(visited.size).toBeGreaterThan(3);
      expect(walking / frames).toBeGreaterThan(0.03);
      expect(walking / frames).toBeLessThan(0.5);
    }
  });

  it('ft_1_24.AC10 the same seed and steps give the same walks', () => {
    const [one, two] = [new SceneWalkers(plaza, 's'), new SceneWalkers(plaza, 's')];
    for (const w of [one, two]) w.stand('a', place(plaza, 'across-the-bed'));
    const seen = (w: SceneWalkers) => {
      const all: unknown[] = [];
      run(w, 100_000, () => all.push(w.stance('a')));
      return all;
    };
    expect(seen(two)).toEqual(seen(one));
  });

  it('ft_1_24.AC10 one who is held stays as it is, in the middle of a walk too, and then goes on', () => {
    const walkers = new SceneWalkers(knoll, 'held');
    walkers.stand('a', place(knoll, 'right-of-the-fire'));
    for (let t = 0; t < 60_000 && !walkers.stance('a')!.walking; t += FRAME) walkers.tick(FRAME);
    run(walkers, 500);
    const at = walkers.stance('a')!;
    expect(at.walking).toBe(true);
    run(walkers, 100_000, undefined, new Set(['a']));
    expect(walkers.stance('a')).toEqual(at);
    run(walkers, 500);
    expect(walkers.stance('a')).not.toEqual(at);
  });

  it('ft_1_24.AC10 who arrives comes in by the way from where it was, and who leaves is seen going until it is out', () => {
    const walkers = new SceneWalkers(knoll, 'way'), own = place(knoll, 'right-of-the-fire');
    walkers.stand('a', own, 'to-house');
    const start = walkers.stance('a')!;
    expect(start).toMatchObject({ x: 720, y: 500, scale: 2, seen: 'away', walking: true });
    run(walkers, 30_000);
    expect(walkers.stance('a')).toMatchObject({ x: own.x, y: own.y, facing: own.facing, walking: false });
    walkers.leave('a', 'to-crossroads');
    walkers.keep([]);
    expect(walkers.leaving).toEqual(['a']);
    run(walkers, 60_000);
    expect(walkers.stance('a')).toBeNull();
    expect(walkers.leaving).toEqual([]);
  });

  it('ft_1_24.AC10 who is no longer here, and is not on the way out, is gone', () => {
    const walkers = new SceneWalkers(knoll, 'keep');
    walkers.stand('a', place(knoll, 'right-of-the-fire'));
    walkers.stand('b', place(knoll, 'left-of-the-fire'));
    walkers.keep(['b']);
    expect([walkers.stance('a'), walkers.stance('b')?.x]).toEqual([null, 196]);
  });

  it.each(grounds.map((s) => [s.id, s] as const))('ft_1_24.AC10 %s: who arrives never ends where another stands, whatever that one did meanwhile', (_id, scene) => {
    const places = walkedPlaces(scene), exit = scene.ground.outs[0]!.exit;
    for (let seed = 0; seed < 60; seed++) {
      const walkers = new SceneWalkers(scene, `meet#${seed}`);
      walkers.stand('a', places[0]!);
      run(walkers, 200_000);
      walkers.stand('b', places.at(-1)!, exit);
      for (let t = 0; t < 120_000 && walkers.stance('b')!.walking; t += FRAME) walkers.tick(FRAME);
      expect(walkers.stance('b')!.walking).toBe(false);
      expect(distance(walkers.stance('a')!, walkers.stance('b')!), `seed ${seed}`).toBeGreaterThan(5);
    }
  });

  it('ft_1_24.AC10 one wanted again on its way out turns back, and one settled stands at once where it was coming to', () => {
    const walkers = new SceneWalkers(knoll, 'back'), own = place(knoll, 'right-of-the-fire');
    walkers.stand('a', own);
    walkers.leave('a', 'to-house');
    run(walkers, 2000);
    walkers.stand('a', own);
    expect(walkers.leaving).toEqual([]);
    run(walkers, 7000);
    expect(walkers.stance('a')).toMatchObject({ x: own.x, y: own.y, walking: false });
    walkers.stand('b', place(knoll, 'left-of-the-fire'), 'to-crossroads');
    walkers.settle('b');
    expect(walkers.stance('b')).toMatchObject({ x: 196, y: 183, walking: false });
  });

  it('ft_1_24.AC10 where a scene has no ground, or the place is off it, everybody stays and leaves at once', () => {
    const docks = scenes.find((s) => s.id === 'docks')!;
    for (const [scene, spot] of [[docks, docks.places[0]!], [knoll, place(knoll, 'in-the-tree')]] as const) {
      const walkers = new SceneWalkers(scene, 'still');
      walkers.stand('a', spot, 'to-crossroads');
      run(walkers, 200_000, () => expect(walkers.stance('a')).toMatchObject({ x: spot.x, y: spot.y, walking: false }));
      walkers.leave('a');
      expect(walkers.stance('a')).toBeNull();
    }
  });

  it('ft_1_24.AC11 on the knoll one sits down on a log now and then, facing the fire, and is up to walk', () => {
    const walkers = new SceneWalkers(knoll, 'sit'), seats = new Set<number>(), fire = 300;
    walkers.stand('a', place(knoll, 'right-of-the-fire'));
    let sat = 0, frames = 0, wrong = 0;
    run(walkers, 3_600_000, () => {
      const s = walkers.stance('a')!;
      frames += 1;
      if (!s.seat) return;
      sat += 1;
      seats.add(s.x);
      if (s.walking || (s.facing === 'right') !== (s.x < fire)) wrong += 1;
    });
    expect(wrong).toBe(0);
    expect([...seats].sort()).toEqual([226, 366]);
    expect(sat / frames).toBeGreaterThan(0.1);
    expect(sat / frames).toBeLessThan(0.7);
  });

  it('ft_1_24.AC12 where one sits by the fire another more often comes to sit too', () => {
    // the same knoll, the other on the left log or standing there
    const standing = { ...knoll, places: knoll.places.map((p) => (p.id === 'on-the-left-log' ? { id: p.id, x: p.x, y: p.y, facing: p.facing } : p)) };
    const comes = (scene: SceneData) => {
      let sat = 0;
      for (let seed = 0; seed < 200; seed++) {
        const walkers = new SceneWalkers(scene, `company#${seed}`);
        walkers.stand('a', place(scene, 'on-the-left-log'));
        walkers.stand('b', place(scene, 'right-of-the-fire'));
        // b's first stroll, a stays
        run(walkers, 45_000, undefined, new Set(['a']));
        if (walkers.stance('b')!.seat) sat += 1;
      }
      return sat;
    };
    expect(comes(knoll)).toBeGreaterThan(1.2 * comes(standing));
  });

  it('ft_1_24.AC13 a slow one takes longer over the same way, and rests longer before its first walk of a visit', () => {
    const times = (pace: number) => {
      const coming = new SceneWalkers(plaza, 'same', () => bearingOf({ pace, talk: 0.5, wander: 0.5 })), standing = new SceneWalkers(plaza, 'same', () => bearingOf({ pace, talk: 0.5, wander: 0.5 }));
      coming.stand('a', walkedPlaces(plaza)[0]!, plaza.ground.outs[0]!.exit);
      standing.stand('a', walkedPlaces(plaza)[0]!);
      const until = (walkers: SceneWalkers, walking: boolean) => { let ms = 0; while (walkers.stance('a')!.walking !== walking && ms < 200_000) { walkers.tick(FRAME); ms += FRAME; } return ms; };
      return { way: until(coming, false), rest: until(standing, true) };
    };
    const slow = times(0.2), quick = times(0.8);
    // 0.76 and 1.24 of the usual pace; 1.42 and 0.58 of the usual rest
    expect(slow.way / quick.way).toBeCloseTo(1.24 / 0.76, 1);
    expect(slow.rest / quick.rest).toBeCloseTo(1.42 / 0.58, 1);
  });

  it('ft_1_24.AC13 a quick one that goes its own way is seen on more walks and away from its place more than a slow one that keeps to it', () => {
    const hour = (dials: Parameters<typeof bearingOf>[0]) => {
      const seen = { walks: 0, away: 0, home: 0 };
      for (let seed = 0; seed < 3; seed++) {
        const walkers = new SceneWalkers(plaza, `nature#${seed}`, () => bearingOf(dials)), home = walkedPlaces(plaza)[0]!;
        walkers.stand('a', home);
        let walking = false;
        run(walkers, 3_600_000, () => {
          const s = walkers.stance('a')!;
          if (s.walking && !walking) seen.walks += 1;
          walking = s.walking;
          if (!walking) seen[s.x === home.x && s.y === home.y ? 'home' : 'away'] += 1;
        });
      }
      return { walks: seen.walks, away: seen.away / (seen.away + seen.home) };
    };
    const quick = hour({ pace: 0.9, talk: 0.5, wander: 0.9 }), slow = hour({ pace: 0.1, talk: 0.5, wander: 0.1 });
    expect(quick.walks).toBeGreaterThan(1.3 * slow.walks);
    expect(quick.away).toBeGreaterThan(slow.away + 0.05);
  });

  it('ft_1_24.AC10 most rests are on its own place', () => {
    const walkers = new SceneWalkers(plaza, 'home'), own = place(plaza, 'across-the-bed');
    walkers.stand('a', own);
    let home = 0, rests = 0;
    run(walkers, 3_600_000, () => {
      const s = walkers.stance('a')!;
      if (s.walking) return;
      rests += 1;
      if (s.x === own.x) home += 1;
    });
    expect(home / rests).toBeGreaterThan(1 / plaza.places.length);
  });

  it('ft_1_24.AC10 a seen side is kept a moment, so nobody spins on a winding path', () => {
    const walkers = new SceneWalkers(plaza, Random.derive('spin').int(0, 9).toString());
    walkers.stand('a', place(plaza, 'by-the-lane'), 'to-house');
    let last = walkers.stance('a')!, since = 0;
    run(walkers, 60_000, () => {
      const now = walkers.stance('a')!;
      since += FRAME;
      if (now.walking && now.seen !== last.seen) { expect(since).toBeGreaterThanOrEqual(STROLL.turnMs); since = 0; }
      last = now;
    });
  });
});

describe('a scene with no ground', () => {
  it('two who would stand on one place stand on two of those as near, and nobody takes one far off', () => {
    const docks = scenes.find((s) => s.id === 'docks')!, near = docks.places.filter((p) => (p.scale ?? 1) === 1);
    expect(docks.ground).toBeUndefined();
    const walkers = new SceneWalkers(docks, 'seed');
    const ids = near.map((_, i) => `w${i}`);
    for (const id of ids) walkers.stand(id, near[0]!);
    const spots = ids.map((id) => walkers.stance(id)!);
    expect(spots[0]).toMatchObject({ x: near[0]!.x, y: near[0]!.y });
    expect(new Set(spots.map((s) => `${s.x},${s.y}`)).size).toBe(near.length);
    expect(spots.every((s) => s.scale === 1)).toBe(true);
    // with every one taken the last stands where it was to
    walkers.stand('one-more', near[0]!);
    expect(walkers.stance('one-more')).toMatchObject({ x: near[0]!.x, y: near[0]!.y });
  });
});
