import { hash2, noise2 } from '../paint/noise.ts';
import { seen, type V3, type View } from '../paint/stage.ts';
import { F, fromVillage, of } from './pierInks.ts';
import { plazaAt } from './pierShape.ts';
import type { Flat } from './plazaBuild.ts';
import { KERB, MARKERS, MID, rim, ROSES } from './plazaGround.ts';
import { paintShoreTree } from './shoreTree.ts';

/**
 * The plaza's small things as the pier's picture shows them (`docs/keri/scene-port.md`): each is there because it stands on
 * the plaza (`plazaPicture.ts`), at the same place, drawn again by hand for a few pixels: the ball posts, the roses in the
 * bed, the strings of flags from roof to roof, the two iron serpents, the boat shed's gear, the slumped tree on the knoll.
 */

type Put = (x: number, y: number, c: number) => void;
/** Whether something stands nearer than `far` metres at a pixel. */
type Hidden = (x: number, y: number, far: number) => boolean;
const inks = (): Readonly<Record<string, number>> => ({
  W: of(F.lime, 1), w: of(F.lime, 0.84), s: of(F.crag, 0.66), S: of(F.crag, 0.42), K: F.crag[0]!, k: of(F.crag, 0.2), M: of(F.crag, 0.3), L: of(F.crag, 0.78),
  G: of(F.tan, 0.98), t: of(F.tan, 0.76), d: of(F.tan, 0.4), r: of(F.tile, 0.8), m: of(F.bush, 0.4), b: of(F.boards, 0.1),
});
function lay(put: Put, x: number, y: number, rows: readonly string[]): void {
  const ink = inks();
  rows.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') put(x + i, y + j, ink[c]!); }));
}

const POST = ['..WWs..', '.WWwsS.', '.WwssSk', '.wssSSk', '..sSSk.', '.WWWwsk', '..kkkk.', '.WwwsSk', '.WwwsSk', '.WwwsSk', '.wwssSk', '.mwsmSk'] as const;
/** The ball posts round the plaza, far to near, each on its own spot. */
export function posts(put: Put, view: View, hidden: Hidden): void {
  const all = MARKERS.map((a) => { const at = rim(a, 1.03); return seen(view, [at[0], plazaAt(at), at[1]]); }).sort((p, q) => q[2] - p[2]);
  for (const [px, py, far] of all) lay((x, y, c) => { if (!hidden(x, y, far - 0.6)) put(x, y, c); }, Math.round(px) - 3, Math.round(py) - POST.length + 1, POST);
}
/** The bed's roses: a low green ring along the kerb with red in it (this palette has no room for their pink), the turned earth in the middle left free for the player's tree. */
export function roses(put: Put, view: View, hidden: Hidden): void {
  const [mx, my, md] = seen(view, [MID[0], plazaAt(MID) + KERB, MID[1]]), all = ROSES.map((q, i) => { const p: V3 = [q.x, plazaAt([q.x, q.z]) + KERB, q.z]; return { i, at: seen(view, p) }; }).sort((p, q) => q.at[2] - p.at[2]);
  // the kerb's stones, pale round the green, and the earth
  for (let y = Math.round(my) - 5; y <= my + 7; y++) for (let x = Math.round(mx) - 16; x <= mx + 16; x++) {
    const q = Math.hypot((x - mx) / 14.4, (y - my) / 4.2), low = Math.hypot((x - mx) / 14.4, (y - 3 - my) / 4.2);
    if (hidden(x, y, md - 3.5)) continue;
    if (q < 0.55) put(x, y, of(F.tan, 0.12 + 0.12 * noise2(x / 2, y, 833)));
    else if (q < 1) put(x, y, of(F.lime, q < 0.8 ? 0.5 : hash2(Math.floor(Math.atan2(y - my, x - mx) * 3), 1, 834) > 0.2 ? 0.98 : 0.8));
    else if (low < 1 && y > my) put(x, y, of(F.crag, (Math.floor(x / 4) * 4 === x ? 0.36 : 0.62) - 0.02 * (x - mx)));
  }
  for (const { i, at: [px, py, far] } of all) {
    const x = Math.round(px), y = Math.round(py), free: Put = (a, b, c) => { if (!hidden(a, b, far - 1.2)) put(a, b, c); };
    for (let d = -1; d <= 1; d++) { free(x + d, y - 1, of(F.bush, d < 1 ? 0.8 : 0.5)); free(x + d, y, of(F.bush, 0.3)); }
    if (i % 2) free(x, y - 2, i % 4 === 1 ? of(F.tile, 1) : of(F.lime, 0.96)); else free(x, y - 2, of(F.bush, 0.9));
  }
}
/** A string of flags: from, to, how far it sags, how far apart its flags hang, how long they are, their cloths. */
interface Bunting { from: Flat; to: Flat; sag: number; gap: number; long: number; cloths: readonly (keyof typeof CLOTH)[] }
const CLOTH = { tile: F.tile, lime: F.lime, tin: F.tin, tan: F.tan } as const;
/** From roof to roof as on the plaza, each tied to a corner: the boat shed's ridge to the red shed's, the red shed's to the blue roof, the blue roof's peak to the cinema's ridge. No flag has the colour of what it hangs before. */
const STRINGS: readonly Bunting[] = [
  { from: [448, 60], to: [478, 66], sag: 5, gap: 5, long: 4, cloths: ['tile', 'tin', 'tan', 'lime'] },
  { from: [552, 49], to: [624, 60], sag: 9, gap: 8, long: 6, cloths: ['tile', 'lime', 'tan', 'tile', 'tin'] },
];
export function flags(put: Put): void {
  for (const { from: [ax, ay], to: [bx, by], sag, gap, long, cloths } of STRINGS) for (let x = ax; x <= bx; x++) {
    const t = (x - ax) / (bx - ax), y = Math.round(ay + (by - ay) * t + 4 * sag * t * (1 - t)), n = Math.floor((x - ax) / gap), k = (x - ax) % gap, half = (gap - 2) / 2, off = Math.abs(k - 1 - half);
    if (k > 0 && k < gap && n < Math.floor((bx - ax) / gap)) for (let d = 1; d <= long * (1 - off / (half + 0.8)) + 0.4; d++) put(x, y + d, of(CLOTH[cloths[n % cloths.length]!], k <= half ? 0.86 : 0.6));
    put(x, y, of(F.boards, 0.1));
  }
}

/** The cinema's serpent leans its neck out over the road from the ridge's end; the side building's stands up at the roof's near corner. Iron, a gilt comb and eye, a ring in the jaws. */
const LEANS = ['...G.G.......', '..KKKK.......', '.KLLMMK.G....', 'KLMGMMMK.G...', 'KKKKKMMMKG...', '.t..KKMMMK.G.', 't.t...KMMMKG.', '.t.....KMMMKK', '........KKMMM'] as const;
const STANDS = ['...G.G...', '..KKKK...', '.KLLMMK..', 'KLMGMMK..', 'KKKKMMKG.', '.t.KLMK..', 't.tKLMKG.', '.tKLMK...', '..KLMKG..', '..KLMMK..', '...KLMMKK', '....KKMMM'] as const;
export function serpents(put: Put): void {
  lay(put, 545, 55, STANDS);
  lay(put, 613, 55, LEANS);
}

const WHEEL = ['..t.t..', '.ttttt.', 'tt.t.tt', '.ttGtt.', 'tt.t.tt', '.ttttt.', '..t.t..'] as const, RING = ['.rrW.', 'rr.WW', 'W...r', 'WW.rr', '.Wrr.'] as const, ANCHOR = ['..s..', '.s.s.', 'sssss', '..s..', 's.s.s', '.sss.'] as const;
const CREELS = ['...tdtd...', '..dbdbdbt.', '.tdtdtdtdt', 'tbdbdbdbdb', 'dtdtdtdtdb'] as const;
/** What hangs on the old boat shed's long wall and lies before it, from its near corner on: the creels, the net, the anchor, the wheel, the life ring, the oars. */
export function shedGear(put: Put): void {
  for (let x = 409; x <= 417; x++) for (let k = 0; k <= 7 + (x % 4 === 1 ? 1 : 0); k++) if ((x + k) % 3 === 0 || (x - k + 30) % 3 === 0) put(x, 107 + k, of(F.tan, (x + k) % 6 < 3 ? 0.8 : 0.5));
  lay(put, 426, 107, WHEEL);
  lay(put, 435, 108, RING);
  for (const [n, lean] of [0.16, 0.34].entries()) for (let k = 0; k < 13; k++) { const x = 443 + n * 3 + Math.round(k * lean); put(x, 118 - k, of(F.tan, 0.84)); if (k > 8) put(x + 1, 118 - k, of(F.tan, 0.56)); }
  lay(put, 419, 115, ANCHOR);
  lay(put, 398, 116, CREELS);
}

/** The thick old tree on the knoll, slumped toward the sea, half as large as from the plaza: every other pixel of it. */
export function knollTree(put: Put, x: number, y: number): void {
  paintShoreTree((px, py, c) => { const i = Math.round(px), j = Math.round(py); if (i % 2 === 0 && j % 2 === 0) put(x - i / 2, y + j / 2, fromVillage(c)); }, 0, 0, () => false);
  for (let d = -6; d <= 6; d++) for (let k = Math.round(2 * noise2(d / 2, 1, 831)); k >= 0; k--) put(x + d, y + 1 - k, of(F.far, 0.4 + 0.3 * hash2(d, k, 832)));
}
