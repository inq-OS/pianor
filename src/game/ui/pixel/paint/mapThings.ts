import type { LayerId } from '../../../../core/learn/pieceMap';
import type { SkyPhase } from '../../../../core/sky/skyPhase';
import { createBitmap, type Bitmap } from '../bitmap';
import { MAP_PAPER_LIGHT } from './mapPaper';

/**
 * The small things that lie on the piece's map (ft_1_62): the side quests' counters beside their stages (`paintCounter`)
 * and, once a quest is won, its trinket at the paper's lower right (`paintTrinket`). Real things on a paper, painted as the
 * totem and the pins are: seen from the chair, lit from the upper left, a dark outline, one glint on metal and glass only.
 * Pure data, no Phaser.
 */

/** The side quests with a counter and a trinket of their own, in the order the trinkets stand. */
export const THING_QUESTS = ['firstSight', 'touch', 'ear', 'mend'] as const satisfies readonly LayerId[];
export type ThingQuest = (typeof THING_QUESTS)[number];

/** The colours, dark to light in each run; place 0 is clear. */
const RUNS = {
  clear: [0x000000],
  outline: [0x261a12],
  bone: [0x8a6f4c, 0xc9ae82, 0xeadbb6, 0xfaf1da],
  gold: [0x7a5418, 0xc89632, 0xf2d27a, 0xfff0b8],
  leather: [0x3f2418, 0x6b3a22, 0x96552f],
  glass: [0x1f3f7a, 0x4f8bd0, 0xd6ecf8],
  fur: [0x8a3a12, 0xd06a1c, 0xf09a3c],
  cream: [0xb79c78, 0xf3e6cc],
  quill: [0x5a5650, 0x8f8b84, 0xc4c0b6, 0xf2efe6],
  thread: [0x7c1a22, 0xc02c36, 0xe8646a],
  wood: [0x5a3c22, 0x94683a, 0xc79a5e],
  steel: [0x6f7078, 0xdfe3e8],
} as const;
type Run = keyof typeof RUNS;

/** The things' colours by day. */
export const THINGS_PALETTE: readonly number[] = Object.values(RUNS).flat();
const FIRST = Object.fromEntries(Object.keys(RUNS).map((name, i, all) => [name, all.slice(0, i).reduce((n, k) => n + RUNS[k as Run].length, 0)])) as Readonly<Record<Run, number>>;
/** The place of the `step`th tone of `run`, 0 its darkest; past an end, that end. */
const tone = (run: Run, step: number): number => FIRST[run] + Math.max(0, Math.min(RUNS[run].length - 1, step));
const OUTLINE = tone('outline', 0);

/** The things' colours at `phase`, in the room's light as the map's paper takes it. */
export function thingsPalette(phase: SkyPhase): readonly number[] {
  const [r, g, b] = MAP_PAPER_LIGHT[phase];
  return THINGS_PALETTE.map((c) => (Math.round(((c >> 16) & 255) * r) << 16) | (Math.round(((c >> 8) & 255) * g) << 8) | Math.round((c & 255) * b));
}

type Canvas = ReturnType<typeof createBitmap>;
const put = (out: Canvas, x: number, y: number, place: number): void => {
  if (x >= 0 && y >= 0 && x < out.width && y < out.height) out.pixels[y * out.width + x] = place;
};
const at = (out: Canvas, x: number, y: number): number => (x >= 0 && y >= 0 && x < out.width && y < out.height ? out.pixels[y * out.width + x]! : 0);

/** A dark line round all that is painted so far. */
function outline(out: Canvas): void {
  const body = { ...out, pixels: out.pixels.slice() };
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    if (at(body, x, y) === 0 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(body, x + dx!, y + dy!) !== 0)) put(out, x, y, OUTLINE);
  }
}

/** Lays rows of letters on `out` with their first letter at (`x`, `y`), each letter the place `legend` gives it. */
function letters(out: Canvas, rows: readonly string[], legend: Readonly<Record<string, number>>, x: number, y: number): void {
  rows.forEach((row, dy) => [...row].forEach((ch, dx) => { if (legend[ch] !== undefined) put(out, x + dx, y + dy, legend[ch]); }));
}

/** A counter's size in fine pixels: its round face seen at a slant, and the edge under it. */
export const COUNTER = { w: 27, face: 18, edge: 2 } as const;

/** What is cut and inked on each counter's face; `#` the ink, the rest by the counter's own legend. */
const FACES: Readonly<Partial<Record<LayerId, { readonly open: readonly string[]; readonly won?: readonly string[] }>>> = {
  firstSight: {
    open: [
      '.....#######.....',
      '..###.......###..',
      '.#.....iii.....#.',
      '#.....iw#ii.....#',
      '#.....i##ii.....#',
      '.#.....iii.....#.',
      '..###.......###..',
      '.....#######.....',
    ],
  },
  touch: {
    open: [
      '...#.....#.....#',
      '...#.....#.....#',
      '...#.....#.....#',
      '.###...###...###',
      '####..####..####',
      '.##....##....##.',
      '................',
      '.##....##....##.',
      '................',
      '#..............#',
      '.##..........##.',
      '...##########...',
    ],
  },
  ear: {
    open: [
      '#...........#',
      '##.........##',
      '#f#.......#f#',
      '#ff#######ff#',
      '#fffffffffff#',
      '#f##fffff##f#',
      '#fff#fff#fff#',
      '.#ccfffffcc#.',
      '..#ccfffcc#..',
      '...##ccc##...',
      '.....###.....',
    ],
  },
  mend: {
    open: [
      '################',
      '....##.##.......',
      '...#.....#......',
      '................',
      '...#.....#......',
      '....##.##.......',
      '################',
      '...........#....',
      '...........#....',
      '........####....',
      '........###.....',
    ],
    won: [
      '..........#.....',
      '################',
      '..........#.....',
      '.....######.....',
      '....#ggggg#.....',
      '....#ggggg#.....',
      '.....#####......',
      '################',
      '................',
    ],
  },
};

const kept = new Map<string, Bitmap>();
/** Paints a thing once. */
function once(key: string, paint: () => Bitmap): Bitmap {
  const before = kept.get(key);
  if (before) return before;
  const made = paint();
  kept.set(key, made);
  return made;
}

/**
 * The counter of the side quest `quest` (ft_1_68 rule 1): a round piece of bone lying on the map with the quest's sign inked
 * on it, pressed to play it; once won a piece of gold, its sign in colour. A quest
 * with no sign drawn yet has a blank one. `COUNTER.w` across.
 */
export function paintCounter(quest: LayerId, won: boolean): Bitmap {
  return once(`counter:${quest}:${won}`, () => {
    const { w, face, edge } = COUNTER, out = createBitmap(w, face + edge + 2);
    const run: Run = won ? 'gold' : 'bone';
    // a row of its own over the face for the outline; the radii a little short of whole pixels, so no tip stands out alone
    const cx = w / 2, cy = face / 2 + 1, rx = w / 2 - 1.2, ry = face / 2 - 0.2;
    // the edge, then the face over it: a lit rim round the upper left, a shaded one at the lower right, a flat field
    for (let y = 0; y < out.height; y++) for (let x = 0; x < w; x++) {
      const u = (x + 0.5 - cx) / rx;
      const side = [...Array(edge + 1).keys()].some((k) => u * u + ((y + 0.5 - cy - k) / ry) ** 2 <= 1);
      if (side) put(out, x, y, tone(run, u < -0.35 ? 1 : 0));
      const v = (y + 0.5 - cy) / ry, d = Math.hypot(u, v);
      if (d > 1) continue;
      const lit = -u - v;
      put(out, x, y, d > 0.86 ? tone(run, lit > 0.25 ? 3 : lit < -0.6 ? 1 : 2) : tone(run, 2));
    }
    outline(out);
    const drawn = FACES[quest];
    if (!drawn) return out;
    const rows = won ? drawn.won ?? drawn.open : drawn.open;
    const legend: Record<string, number> = {
      '#': OUTLINE,
      i: won ? tone('glass', 1) : tone('bone', 1), w: tone('quill', 3),
      f: tone('fur', 1), c: tone('cream', 1),
      g: tone('thread', 1),
    };
    letters(out, rows, legend, Math.round((w - Math.max(...rows.map((r) => r.length))) / 2), Math.round((face - rows.length) / 2) + 1);
    return out;
  });
}

/** A piece of a round tube along an axis: from `a` to `b` along it, `r0` to `r1` half thick, its colours; `rings` a dark seam at each end. */
interface Tube { readonly a: number; readonly b: number; readonly r0: number; readonly r1: number; readonly run: Run }

/** Lays round tubes along the way from (`x`, `y`) turned `turn` radians, shaded across as round things lit from above. */
function tubes(out: Canvas, x: number, y: number, turn: number, parts: readonly Tube[]): void {
  const c = Math.cos(turn), s = Math.sin(turn);
  for (let py = 0; py < out.height; py++) for (let px = 0; px < out.width; px++) {
    const dx = px + 0.5 - x, dy = py + 0.5 - y, u = dx * c + dy * s, v = -dx * s + dy * c;
    for (const { a, b, r0, r1, run } of parts) {
      if (u < a || u >= b) continue;
      const r = r0 + ((r1 - r0) * (u - a)) / (b - a), k = v / r;
      if (Math.abs(k) > 1) continue;
      const steps = RUNS[run].length;
      put(out, px, py, tone(run, k < -0.72 ? steps - 2 : k < -0.2 ? steps - 1 : k < 0.45 ? steps - 2 : 0));
    }
  }
}

/** First sight's trinket: a brass spyglass drawn out, its thick end bound in leather, the glass catching the light. */
function spyglass(): Bitmap {
  const out = createBitmap(34, 20), turn = -0.38, x = 2.5, y = 15.5;
  tubes(out, x, y, turn, [
    { a: 0, b: 2.5, r0: 3, r1: 3, run: 'gold' },
    { a: 2.5, b: 10, r0: 2.2, r1: 2.2, run: 'gold' },
    { a: 10, b: 12, r0: 3.4, r1: 3.4, run: 'gold' },
    { a: 12, b: 19, r0: 2.9, r1: 2.9, run: 'gold' },
    { a: 19, b: 21, r0: 4.4, r1: 4.4, run: 'gold' },
    { a: 21, b: 28, r0: 3.9, r1: 4.3, run: 'leather' },
    { a: 28, b: 30.5, r0: 4.9, r1: 4.9, run: 'gold' },
  ]);
  // the big glass, seen a little from its side
  const c = Math.cos(turn), s = Math.sin(turn), gx = x + 30.6 * c, gy = y + 30.6 * s;
  for (let py = 0; py < out.height; py++) for (let px = 0; px < out.width; px++) {
    const dx = px + 0.5 - gx, dy = py + 0.5 - gy, u = (dx * c + dy * s) / 1.7, v = (-dx * s + dy * c) / 4;
    if (u * u + v * v <= 1) put(out, px, py, tone('glass', v < -0.35 ? 2 : v < 0.35 ? 1 : 0));
  }
  outline(out);
  return out;
}

/** Touch's trinket: a gull's feather, white with a grey tip, lying on its shaft. */
function feather(): Bitmap {
  const out = createBitmap(34, 20);
  /** The shaft's height at `t`, 0 its bare foot to 1 its tip, and how wide the vane is there on each side. */
  const shaft = (t: number) => 16.5 - 12.5 * t + 5 * t * (1 - t);
  const vane = (t: number) => (t < 0.2 ? -1 : 5 * Math.sin(Math.PI * Math.min(1, ((t - 0.2) / 0.8) ** 0.7)) + 0.4);
  for (let px = 1; px < 33; px++) {
    const t = (px - 1) / 31, mid = shaft(t);
    for (let py = 0; py < out.height; py++) {
      const v = py + 0.5 - mid, far = v < 0 ? vane(t) * 0.75 : vane(t);
      if (Math.abs(v) > far) continue;
      // the barbs run out and forward; two splits where the vane has parted
      const barb = Math.floor(px - Math.abs(v) * 1.1);
      if ((barb === 14 && v > 1.5) || (barb === 21 && v < -1)) continue;
      const base = t > 0.78 ? 1 : v < 0 ? 3 : 2;
      put(out, px, py, tone('quill', base - (barb % 4 === 0 ? 1 : 0)));
    }
  }
  outline(out);
  for (let px = 1; px < 31; px++) {
    const y = Math.floor(shaft((px - 1) / 31));
    put(out, px, y, px < 8 ? tone('cream', 1) : tone('quill', 0));
    if (px < 8) put(out, px, y + 1, OUTLINE);
  }
  return out;
}

/** The Ear quest's trinket: a little carved fox sitting with its ears up, its tail round its feet. */
const FOX = [
  '...o........o.....',
  '..ofo......ofo....',
  '..offo....offo....',
  '..offfooooFfho....',
  '..olfffffffhho....',
  '..olfffffffhho....',
  '..olooffffooho....',
  '..occcffffccco....',
  '...occcffccco.....',
  '....occcccco......',
  '.....occooo.......',
  '....olfffhho......',
  '...olfffffhho.....',
  '...olfccfffhho....',
  '..olffcccffhho.oo.',
  '..olffcccffhhoofho',
  '..olffcccffhhoffho',
  '..olffcccffhhffhho',
  '..olffcccffhfffho.',
  '..olfcoccffffhho..',
  '..occoccooccooo...',
  '...oo.ooo.oo......',
] as const;

function fox(): Bitmap {
  const out = createBitmap(18, 22);
  letters(out, FOX, { o: OUTLINE, l: tone('fur', 2), f: tone('fur', 1), F: tone('fur', 1), h: tone('fur', 0), c: tone('cream', 1) }, 0, 0);
  return out;
}

/** The Mend quest's trinket: a reel of red thread, the needle stuck through it with its thread hanging. */
function reel(): Bitmap {
  const out = createBitmap(26, 24);
  const left = 4, right = 18, cx = (left + right) / 2, half = (right - left) / 2;
  const disc = (cy: number, run: Run, r: number, lift: number) => {
    for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
      const u = (x + 0.5 - cx) / r;
      if (Math.abs(u) > 1) continue;
      const bow = 2.4 * Math.sqrt(1 - u * u);
      if (y + 0.5 >= cy - bow && y + 0.5 <= cy + bow + lift) put(out, x, y, tone(run, y + 0.5 > cy + bow ? (u < -0.3 ? 1 : 0) : 2));
    }
  };
  disc(18.5, 'wood', half + 1, 2);
  // the thread: wound round and round, each turn a line sloping a little
  for (let y = 7; y < 19; y++) for (let x = left + 1; x < right; x++) {
    const u = (x + 0.5 - cx) / (half - 1);
    if (Math.abs(u) > 1 || y > 16.5 + 2 * Math.sqrt(1 - u * u)) continue;
    const turn = (y * 2 + Math.round(1.6 * Math.sqrt(1 - u * u)) * -2 + (x >> 2)) % 5;
    put(out, x, y, tone('thread', (u < -0.25 ? 2 : u < 0.45 ? 1 : 0) - (turn === 0 ? 1 : 0)));
  }
  disc(6, 'wood', half + 1, 2);
  outline(out);
  // the hole in its top
  for (const x of [10, 11, 12]) put(out, x, 5, OUTLINE);
  // the needle, through the thread from the lower left up to the right, and the thread from its eye
  for (let k = 0; k <= 18; k++) {
    const x = 7 + k, y = Math.round(16 - k * 0.62);
    if (x > 9 && x < 15) continue;
    put(out, x, y, tone('steel', 1));
    put(out, x, y + 1, k > 16 ? OUTLINE : tone('steel', 0));
  }
  [[24, 6], [24, 7], [24, 8], [23, 9], [23, 10], [22, 11], [22, 12], [22, 13], [23, 14], [23, 15], [24, 16], [24, 17], [24, 18], [23, 19], [22, 20], [21, 20]].forEach(([x, y]) => put(out, x!, y!, tone('thread', 1)));
  return out;
}

const TRINKETS: Readonly<Record<ThingQuest, () => Bitmap>> = { firstSight: spyglass, touch: feather, ear: fox, mend: reel };

/** The trinket of the won side quest `quest` (rule 11): a spyglass, a gull's feather, a carved fox, a reel of thread with its needle. */
export function paintTrinket(quest: ThingQuest): Bitmap {
  return once(`trinket:${quest}`, TRINKETS[quest]);
}
