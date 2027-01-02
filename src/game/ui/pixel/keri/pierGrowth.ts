import { hash2, noise2 } from '../paint/noise.ts';
import { seen, type Stage, type V3 } from '../paint/stage.ts';
import { F, of } from './pierInks.ts';
import { behind } from './pierMoored.ts';
import { deckAt, FREE, HALF, LOW, offArch, onPier, rimAt, STAIR, STATUE, stepAt, treadAt } from './pierShape.ts';
import { DEG } from './plazaBuild.ts';

/**
 * What grows on the pier's stones, for one who walks among them (`pierRound.ts`): grass in the joints of the kerb, round the foot of
 * her rock and in the corners of the stairs, thrift in flower where the sun comes, ferns and hanging weed on the pier's wall. Each
 * stands in metres, so the walk finds it from every side.
 */

type Kind = 'grass' | 'thrift' | 'fern' | 'weed';
interface Plant { at: V3; kind: Kind; size: number; seed: number }
const about = (r: number, turn: number, y: number): V3 => [STATUE[0] + r * Math.cos(turn * DEG), y, STATUE[1] + r * Math.sin(turn * DEG)];
const PLANTS: readonly Plant[] = ((): Plant[] => {
  const all: Plant[] = [], some = (k: number, n: number): number => hash2(k, n, 901);
  // along the inner joint of the kerb and at the rock's foot, in drifts with bare stretches between
  for (let k = 0; k < 150; k++) {
    const turn = -88 + (k / 150) * 285 + 2 * some(k, 1);
    if (noise2(turn / 9, 1, 902) > 0.58) all.push({ at: about(rimAt(turn * DEG) - 0.5 + 0.05 * some(k, 2), turn, LOW + 0.02), kind: some(k, 3) > 0.8 ? 'thrift' : 'grass', size: 0.08 + 0.13 * some(k, 4), seed: k });
    if (noise2(turn / 7, 2, 902) > 0.6) all.push({ at: about(4.45 + 0.25 * some(k, 5), turn, LOW), kind: some(k, 6) > 0.86 ? 'thrift' : 'grass', size: 0.08 + 0.3 * some(k, 7) * noise2(turn / 7, 2, 902), seed: k + 200 });
  }
  // in the corners of the stairs, more of it out at their ends where nobody treads
  for (let k = 0; k < STAIR.steps; k++) for (let n = 0; n < 7; n++) { const { from, out } = stepAt(k), r = n < 4 ? out - 0.1 - 0.35 * some(k * 9 + n, 8) : STAIR.in + 0.5 + 0.6 * some(k * 9 + n, 8); if (some(k * 9 + n, 9) > 0.3) all.push({ at: about(r, from + 0.9, treadAt(k) + 0.04), kind: some(k * 9 + n, 10) > 0.7 ? 'thrift' : 'grass', size: 0.09 + 0.13 * some(k * 9 + n, 11), seed: 400 + k * 9 + n }); }
  // on the harbour side of the pier's wall, and along its top
  for (let k = 0; k < 170; k++) {
    const s = FREE - 1 - k * 0.27, y = 0.7 + (deckAt(s) - 0.8) * some(k, 12), [x, z] = onPier(s, HALF + 0.42), [tx, tz] = onPier(s, HALF + 0.1);
    if (some(k, 13) > 0.7 && offArch(s, y) > 0.3) all.push({ at: [x, y, z], kind: some(k, 14) > 0.5 ? 'fern' : 'weed', size: 0.16 + 0.24 * some(k, 15), seed: 600 + k });
    if (noise2(s / 2.6, 3, 902) > 0.5) all.push({ at: [tx, deckAt(s) + 0.03, tz], kind: some(k, 16) > 0.78 ? 'thrift' : some(k, 16) < 0.25 ? 'weed' : 'grass', size: 0.12 + 0.2 * some(k, 17), seed: 800 + k });
  }
  return all;
})();

/** Paints what grows over a picture of the walk whose stage this is, the farthest first. */
export function growth(put: (x: number, y: number, colour: number) => void, stage: Stage, shaded: (p: V3) => boolean): void {
  const near = PLANTS.map((plant) => ({ ...plant, to: seen(stage.view, plant.at) })).filter(({ to: [x, , far] }) => far > 2 && far < 45 && x > -40 && x < stage.w + 40).sort((p, q) => q.to[2] - p.to[2]);
  for (const { at, kind, size, seed, to: [x0, y0, far] } of near) {
    const tall = (size * stage.view.k) / far, lay = behind(put, stage, far - 0.3), dim = shaded([at[0], at[1] + 0.1, at[2]]) ? 0.24 : 0, some = (n: number): number => hash2(seed, n, 903);
    if (tall < 1.5) continue;
    const down = kind === 'weed' ? -1 : 1, blades = kind === 'thrift' ? 5 : Math.round(5 + tall / 3), heads: (readonly [number, number])[] = [];
    for (let n = 0; n < blades; n++) {
      const lean = (n / (blades - 1) - 0.5) * 2 + 0.5 * (some(n) - 0.5), long = tall * (kind === 'fern' ? 0.8 : 0.55 + 0.5 * some(n + 20)) * (1 - 0.25 * Math.abs(lean)), light = 0.2 + 0.5 * some(n + 40) - dim;
      for (let t = 0; t <= 1; t += 0.6 / Math.max(2, long)) {
        const x = x0 + lean * tall * (0.12 + (kind === 'fern' ? 0.95 : 0.6) * t ** 1.5) * (down < 0 ? 0.6 : 1), y = y0 - down * long * (kind === 'fern' ? Math.sin(t * 2.2) : t), ink = of(F.bush, light + 0.28 * t);
        lay(x, y, ink);
        if (tall > 12 && t < 0.4) lay(x + 1, y, of(F.bush, light - 0.1));
        // a fern's leaflets, shorter toward its tip
        if (kind === 'fern' && Math.floor(t * long) % 2 === 0) for (let d = 1; d < (1 - t) * tall * 0.16; d++) { lay(x, y - d, ink); lay(x, y + d, of(F.bush, light - 0.08)); }
      }
      if (kind === 'thrift') heads.push([x0 + lean * tall * 0.72, y0 - long - 1]);
    }
    // the thrift's round heads, violet, paler toward the sun
    const r = Math.max(0.8, tall * 0.13);
    for (const [hx, hy] of heads) for (let dy = -Math.ceil(r); dy <= r; dy++) for (let dx = -Math.ceil(r); dx <= r; dx++) if (Math.hypot(dx, dy) <= r) lay(hx + dx, hy + dy, of(F.lime, (dx + dy < 0 ? 0.62 : 0.4) - 0.6 * dim));
  }
}
