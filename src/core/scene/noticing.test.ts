import { describe, expect, it } from 'vitest';
import { bearingOf } from '../character/bearing';
import { distance } from '../world/world';
import { walkedPlaces } from './ground';
import { NOTICE, Noticing, type Noticed } from './noticing';
import { sceneDataSchema } from './scene';

const files = import.meta.glob<unknown>('../../../content/scenes/*.json', { eager: true, import: 'default' });
const grounds = Object.values(files).map((raw) => sceneDataSchema.parse(raw)).filter((s) => s.ground !== undefined);

const FRAME = 40;
/** Somebody at `x`, at rest and looking right, and one who can turn, unless told otherwise. */
const at = (x: number, more: Partial<Noticed> = {}): Noticed => ({ x, y: 200, scale: 1, facing: 'right', walking: false, turns: true, ...more });
type People = Readonly<Record<string, Noticed>>;

function run(noticing: Noticing, ms: number, people: People, heard: string | null = null, each: () => void = () => undefined): void {
  for (let t = 0; t < ms; t += FRAME) {
    noticing.tick(FRAME, new Map(Object.entries(people)), heard);
    each();
  }
}

/** `id` walks from `from` to `to` past `others`, then rests there `after` ms. */
function walks(noticing: Noticing, id: string, from: number, to: number, others: People, each?: () => void, after = 0): void {
  const step = Math.sign(to - from) * 2;
  for (let x = from; x !== to; x += step) run(noticing, FRAME, { ...others, [id]: at(x, { walking: true, facing: step > 0 ? 'right' : 'left' }) }, null, each);
  run(noticing, after, { ...others, [id]: at(to, { facing: step > 0 ? 'right' : 'left' }) }, null, each);
}

describe('those in a scene notice each other (ft_1_24.AC12)', () => {
  it('ft_1_24.AC12 who stands by turns to the one heard, each in its own time, and listens a while', () => {
    const noticing = new Noticing('heard'), people = { left: at(100, { facing: 'left' }), speaker: at(200), right: at(300), far: at(500) };
    run(noticing, FRAME, people, 'speaker');
    expect(['left', 'right', 'far'].map((id) => noticing.facing(id))).toEqual([null, null, null]);
    const turned = new Map<string, number>();
    let ms = 0;
    run(noticing, NOTICE.react.to, people, 'speaker', () => { ms += FRAME; for (const id of ['left', 'right', 'far']) if (noticing.facing(id) && !turned.has(id)) turned.set(id, ms); });
    expect(['left', 'right', 'far'].map((id) => noticing.facing(id))).toEqual(['right', 'left', 'left']);
    expect(new Set(turned.values()).size).toBeGreaterThan(1);
    expect(['left', 'right', 'far', 'speaker'].map((id) => noticing.listens(id))).toEqual([true, true, true, false]);
    expect(noticing.facing('speaker')).toBeNull();
    // it goes on: they stay turned, and no longer nod to every word
    run(noticing, NOTICE.listen.to, people, 'speaker');
    expect(noticing.facing('left')).toBe('right');
    expect(noticing.listens('left')).toBe(false);
  });

  it('ft_1_24.AC12 when nobody is heard any more each looks on a moment, then as it stood before', () => {
    const noticing = new Noticing('over'), people = { speaker: at(200), right: at(300) };
    run(noticing, 2000, people, 'speaker');
    run(noticing, FRAME, people);
    expect(noticing.facing('right')).toBe('left');
    expect(noticing.listens('right')).toBe(false);
    run(noticing, NOTICE.linger.to, people);
    expect(noticing.facing('right')).toBeNull();
  });

  it('ft_1_24.AC12 two who take turns look at each other, and one spoken over for a moment does not turn to and fro', () => {
    const noticing = new Noticing('turns'), people = { a: at(100), b: at(300) };
    run(noticing, 3000, people, 'a');
    expect(noticing.facing('b')).toBe('left');
    run(noticing, 3000, people, 'b');
    expect([noticing.facing('a'), noticing.listens('a')]).toEqual(['right', true]);
    let away = 0;
    run(noticing, NOTICE.linger.from - FRAME, people, null, () => { if (!noticing.facing('a')) away++; });
    run(noticing, 1000, people, 'b', () => { if (!noticing.facing('a')) away++; });
    expect(away).toBe(0);
  });

  it('ft_1_24.AC12 who sits, or cannot turn, listens where it looks', () => {
    const noticing = new Noticing('seated'), people = { speaker: at(200), sits: at(300, { turns: false }) };
    run(noticing, 1500, people, 'speaker');
    expect([noticing.facing('sits'), noticing.listens('sits')]).toEqual([null, true]);
  });

  it('ft_1_24.AC12 one right behind or before the one heard keeps its way', () => {
    const noticing = new Noticing('behind'), people = { speaker: at(200), before: at(200 + NOTICE.aside - 1) };
    run(noticing, 1500, people, 'speaker');
    expect(noticing.facing('before')).toBeNull();
  });

  it('ft_1_24.AC12 who walks looks where it goes, and turns to the one heard once it stands', () => {
    const noticing = new Noticing('walker'), speaker = at(200);
    run(noticing, 1500, { speaker, w: at(300, { walking: true }) }, 'speaker');
    expect([noticing.facing('w'), noticing.listens('w')]).toEqual([null, false]);
    run(noticing, 1500, { speaker, w: at(300) }, 'speaker');
    expect([noticing.facing('w'), noticing.listens('w')]).toEqual(['left', true]);
  });

  it('ft_1_24.AC12 one who comes by is looked at as it passes, not from far off', () => {
    const noticing = new Noticing('passing'), others = { stands: at(300), far: at(700) }, seen: (string | null)[] = [];
    walks(noticing, 'w', 100, 500, others, () => seen.push(noticing.facing('stands')));
    const ways = seen.filter((f, i) => f !== seen[i - 1]);
    expect(ways.slice(0, 3)).toEqual([null, 'left', 'right']);
    const other = new Noticing('far');
    walks(other, 'w', 100, 200, { far: at(700) }, () => expect(other.facing('far')).toBeNull());
  });

  it('ft_1_24.AC12 one who left past somebody is looked up at again as it comes back', () => {
    const noticing = new Noticing('back'), others = { stands: at(300, { facing: 'left' }) };
    walks(noticing, 'w', 200, 500, others);
    // out of the scene while it walked
    run(noticing, 10_000, others);
    let looked = 0;
    walks(noticing, 'w', 500, 200, others, () => { if (noticing.facing('stands') === 'right') looked++; });
    expect(looked).toBeGreaterThan(0);
  });

  it('ft_1_24.AC12 one who looked up at a passer-by while another is heard turns straight back to the one heard', () => {
    const noticing = new Noticing('both'), still = { speaker: at(100), b: at(300) }, seen: (string | null)[] = [];
    run(noticing, 2000, still, 'speaker');
    for (let x = 600; x > 0; x -= 2) run(noticing, FRAME, { ...still, w: at(x, { walking: true }) }, 'speaker', () => seen.push(noticing.facing('b')));
    expect(seen).toContain('right');
    expect(seen).not.toContain(null);
    expect(seen.at(-1)).toBe('left');
  });

  it('ft_1_24.AC12 one who is greeted and then heard is looked at without a break', () => {
    const noticing = new Noticing('on'), stands = at(300, { facing: 'left' }), seen: (string | null)[] = [];
    walks(noticing, 'w', 600, 360, { stands });
    run(noticing, 20_000, { stands, w: at(360) }, 'w', () => seen.push(noticing.facing('stands')));
    expect(new Set(seen.slice(seen.indexOf('right')))).toEqual(new Set(['right']));
  });

  it.each(grounds.map((s) => [s.id, s] as const))('ft_1_24.AC12 %s: some of its places are near enough for two to greet', (_id, scene) => {
    const places = walkedPlaces(scene);
    expect(places.some((a) => places.some((b) => a !== b && distance(a, b) <= NOTICE.near * (a.scale ?? 1)))).toBe(true);
  });

  it('ft_1_24.AC12 one who stops beside another greets it the first time only: both turn, and nod', () => {
    const noticing = new Noticing('greet'), stands = at(300);
    let nods = 0;
    const nod = () => { if (noticing.listens('w') && noticing.listens('stands')) nods++; };
    walks(noticing, 'w', 100, 250, { stands }, undefined);
    run(noticing, 1500, { stands, w: at(250, { facing: 'left' }) }, null, nod);
    expect([noticing.facing('w'), noticing.facing('stands')]).toEqual(['right', 'left']);
    expect(nods).toBeGreaterThan(0);
    run(noticing, NOTICE.greet.to, { stands, w: at(250) });
    expect([noticing.facing('w'), noticing.facing('stands')]).toEqual([null, null]);
    nods = 0;
    walks(noticing, 'w', 250, 100, { stands }, nod, 5000);
    walks(noticing, 'w', 100, 250, { stands }, nod);
    run(noticing, 1500, { stands, w: at(250, { facing: 'left' }) }, null, nod);
    expect(noticing.facing('w')).toBe('right');
    expect(nods).toBe(0);
  });

  it('ft_1_24.AC12 as a scene opens those at rest have been there a while: nobody greets', () => {
    const noticing = new Noticing('open'), people = { a: at(100), b: at(160) };
    run(noticing, 5000, people, null, () => expect([noticing.facing('a'), noticing.facing('b')]).toEqual([null, null]));
  });

  it('ft_1_24.AC12 one who is gone is looked for no longer', () => {
    const noticing = new Noticing('gone');
    run(noticing, 1500, { speaker: at(200), b: at(300) }, 'speaker');
    run(noticing, FRAME, { b: at(300) }, 'speaker');
    expect([noticing.facing('b'), noticing.listens('b')]).toEqual([null, false]);
  });

  it('ft_1_24.AC13 each by its nature: one of few words listens longer, a slow one turns later, and one of many words looks up from farther', () => {
    const natures: Record<string, Parameters<typeof bearingOf>[0]> = { quiet: { pace: 0.1, talk: 0, wander: 0.5 }, chatty: { pace: 0.9, talk: 1, wander: 0.5 } };
    const people = { speaker: at(200), quiet: at(300), chatty: at(500) }, listened = { quiet: 0, chatty: 0 }, turned = { quiet: 0, chatty: 0 };
    for (let seed = 0; seed < 20; seed++) {
      const noticing = new Noticing(`heard#${seed}`, (id) => bearingOf(natures[id]));
      run(noticing, 25_000, people, 'speaker', () => { for (const id of ['quiet', 'chatty'] as const) { if (noticing.listens(id)) listened[id]++; if (!noticing.facing(id)) turned[id]++; } });
    }
    expect(listened.quiet).toBeGreaterThan(1.5 * listened.chatty);
    expect(turned.quiet).toBeGreaterThan(1.5 * turned.chatty);
    const looksUp = (id: string) => {
      const noticing = new Noticing('by', (who) => bearingOf(natures[who]));
      let far = 0;
      for (let x = 100; x < 420 && !far; x += 2) { run(noticing, FRAME, { [id]: at(600), w: at(x, { walking: true }) }); if (noticing.facing(id)) far = 600 - x; }
      return far;
    };
    expect(looksUp('chatty')).toBeGreaterThan(150);
    expect(looksUp('quiet')).toBe(0);
  });

  it('ft_1_24.AC12 the same seed and steps give the same looks', () => {
    const looks = () => {
      const noticing = new Noticing('same'), all: unknown[] = [], people = { a: at(100), b: at(200), c: at(300) };
      for (const heard of ['a', null, 'c', 'b', null]) run(noticing, 1300, people, heard, () => all.push(['a', 'b', 'c'].map((id) => [noticing.facing(id), noticing.listens(id)])));
      return all;
    };
    expect(looks()).toEqual(looks());
  });
});
