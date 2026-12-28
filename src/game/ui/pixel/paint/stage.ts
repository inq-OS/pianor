/**
 * A stage for a flat outdoor picture whose things stand in metres (the docks hut). It answers one question for each pixel:
 * which thing is seen there, and where on that thing. It lays no light and no colour: the painter does that by hand, in
 * flat bands and strokes that follow the thing (art-direction rule 12), so a picture made over it is still pixel art and
 * never a lit 3D set.
 */

export type V3 = readonly [number, number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a: V3): V3 => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
export const mix = (a: V3, b: V3, t: number): V3 => add(a, mul(sub(b, a), t));

/** Where the viewer stands and looks. `cx`, `cy` is the picture's point straight ahead; `k` is pixels per metre at one metre. */
export interface View {
  eye: V3;
  right: V3;
  up: V3;
  ahead: V3;
  k: number;
  cx: number;
  cy: number;
}

export function viewFrom(eye: V3, at: V3, k: number, cx: number, cy: number): View {
  const ahead = norm(sub(at, eye));
  const right = norm(cross([0, 1, 0], ahead));
  return { eye, ahead, right, up: cross(ahead, right), k, cx, cy };
}

/** A point on the picture: its column, its row and how far off it is. */
export function seen(view: View, p: V3): V3 {
  const d = sub(p, view.eye), far = dot(d, view.ahead);
  return [view.cx + (dot(d, view.right) * view.k) / far, view.cy - (dot(d, view.up) * view.k) / far, far];
}

/** The direction in which pixel (x, y) looks. */
export function rayOf(view: View, x: number, y: number): V3 {
  const a = (x + 0.5 - view.cx) / view.k, b = (view.cy - y - 0.5) / view.k;
  return add(view.ahead, add(mul(view.right, a), mul(view.up, b)));
}

/** A corner of a triangle: its place and the thing's own surface coordinates there. */
export interface Corner {
  p: V3;
  u: number;
  v: number;
  n: V3;
}

export interface Tri {
  a: Corner;
  b: Corner;
  c: Corner;
  /** What it is made of, and which thing it belongs to. */
  made: number;
  part: number;
}

export class Stage {
  readonly far: Float32Array;
  readonly made: Uint8Array;
  readonly part: Uint16Array;
  /** Surface coordinates, the normal and the place in metres, three or two numbers a pixel. */
  readonly uv: Float32Array;
  readonly n: Float32Array;
  readonly at: Float32Array;

  constructor(readonly w: number, readonly h: number, readonly view: View) {
    const s = w * h;
    this.far = new Float32Array(s).fill(1e9);
    this.made = new Uint8Array(s);
    this.part = new Uint16Array(s);
    this.uv = new Float32Array(s * 2);
    this.n = new Float32Array(s * 3);
    this.at = new Float32Array(s * 3);
  }

  set(i: number, far: number, made: number, part: number, u: number, v: number, n: V3, at: V3): void {
    this.far[i] = far;
    this.made[i] = made;
    this.part[i] = part;
    this.uv[i * 2] = u;
    this.uv[i * 2 + 1] = v;
    this.n.set(n, i * 3);
    this.at.set(at, i * 3);
  }

  /**
   * Lays triangles, nearest wins. `holes` says where a thing is open (the ragged lip of a thatch); nothing is laid above the row `top`.
   * Written out in plain numbers: a picture lays some hundred thousand triangles, and little arrays for each would cost more than the work.
   */
  lay(tris: readonly Tri[], holes: (made: number, u: number, v: number) => boolean = () => false, top = 0): void {
    const { w, h, view } = this, { eye, ahead, right, up, k, cx, cy } = view;
    const place = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    // as `seen` has it
    const put = (at: number, { p }: Corner): void => {
      const x = p[0] - eye[0], y = p[1] - eye[1], z = p[2] - eye[2], far = x * ahead[0] + y * ahead[1] + z * ahead[2];
      place[at] = cx + ((x * right[0] + y * right[1] + z * right[2]) * k) / far;
      place[at + 1] = cy - ((x * up[0] + y * up[1] + z * up[2]) * k) / far;
      place[at + 2] = far;
    };
    for (const t of tris) {
      const { a, b, c } = t;
      put(0, a);
      put(3, b);
      put(6, c);
      const ax = place[0]!, ay = place[1]!, az = place[2]!, bx = place[3]!, by = place[4]!, bz = place[5]!, qx = place[6]!, qy = place[7]!, qz = place[8]!;
      if (az < 0.2 || bz < 0.2 || qz < 0.2) continue;
      const area = (bx - ax) * (qy - ay) - (qx - ax) * (by - ay);
      if (Math.abs(area) < 1e-6) continue;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, qx) - 0.5)), x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, qx) - 0.5));
      const y0 = Math.max(top, Math.ceil(Math.min(ay, by, qy) - 0.5)), y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, qy) - 0.5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const X = x + 0.5 - ax, Y = y + 0.5 - ay;
        const wb = (X * (qy - ay) - (qx - ax) * Y) / area, wc = ((bx - ax) * Y - X * (by - ay)) / area, wa = 1 - wb - wc;
        if (wa < 0 || wb < 0 || wc < 0) continue;
        const ia = wa / az, ib = wb / bz, ic = wc / qz, far = 1 / (ia + ib + ic), i = y * w + x;
        if (far >= this.far[i]!) continue;
        const ka = ia * far, kb = ib * far, kc = ic * far;
        const u = a.u * ka + b.u * kb + c.u * kc, v = a.v * ka + b.v * kb + c.v * kc;
        if (holes(t.made, u, v)) continue;
        const nx = a.n[0] * ka + b.n[0] * kb + c.n[0] * kc, ny = a.n[1] * ka + b.n[1] * kb + c.n[1] * kc, nz = a.n[2] * ka + b.n[2] * kb + c.n[2] * kc, l = 1 / (Math.hypot(nx, ny, nz) || 1);
        this.far[i] = far;
        this.made[i] = t.made;
        this.part[i] = t.part;
        this.uv[i * 2] = u;
        this.uv[i * 2 + 1] = v;
        this.n[i * 3] = nx * l;
        this.n[i * 3 + 1] = ny * l;
        this.n[i * 3 + 2] = nz * l;
        for (let j = 0; j < 3; j++) this.at[i * 3 + j] = a.p[j]! * ka + b.p[j]! * kb + c.p[j]! * kc;
      }
    }
  }

  /**
   * Lays a mass told only by which points are `inside` it (a carved boulder): a walk along each pixel's look finds its
   * first point, and the normal is the way out of the mass round there, so an edge comes out worn and not knife sharp.
   */
  carve(inside: (x: number, y: number, z: number) => boolean, box: { x: number; y: number; w: number; h: number }, near: number, off: number, made: number, part: number, step = 0.04, worn = 0.06): void {
    const { eye } = this.view;
    for (let y = Math.max(0, box.y); y < Math.min(this.h, box.y + box.h); y++) for (let x = Math.max(0, box.x); x < Math.min(this.w, box.x + box.w); x++) {
      const i = y * this.w + x, d = rayOf(this.view, x, y), stop = Math.min(off, this.far[i]!);
      const hit = (t: number): boolean => inside(eye[0] + d[0] * t, eye[1] + d[1] * t, eye[2] + d[2] * t);
      for (let t = near; t < stop; t += step) {
        if (!hit(t)) continue;
        let a = t - step, b = t;
        for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (hit(m)) b = m; else a = m; }
        const p = add(eye, mul(d, b));
        let n: V3 = [0, 0, 0];
        for (const o of ROUND) if (!inside(p[0] + o[0] * worn, p[1] + o[1] * worn, p[2] + o[2] * worn)) n = add(n, o);
        if (Math.hypot(...n) < 1e-3) n = mul(d, -1);
        this.set(i, b, made, part, 0, 0, norm(n), p);
        break;
      }
    }
  }
}

/** Points spread evenly over a ball, on two shells. */
const ROUND: readonly V3[] = Array.from({ length: 40 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 40, r = Math.sqrt(1 - y * y), a = i * 2.39996, s = i % 2 ? 1 : 0.55;
  return [r * Math.cos(a) * s, y * s, r * Math.sin(a) * s] as V3;
});

/** Builds triangles for the shapes a hut is made of. Every maker says what the thing is made of and gives it its own part. */
export class Build {
  readonly tris: Tri[] = [];
  private parts = 0;
  /** Bends every point as it is laid (a house that leans as one block). */
  bend: (p: V3) => V3 = (p) => p;

  part(): number {
    return ++this.parts;
  }

  quad(a: Corner, b: Corner, c: Corner, d: Corner, made: number, part: number): void {
    const q = [a, b, c, d].map((k) => ({ ...k, p: this.bend(k.p) }));
    this.tris.push({ a: q[0]!, b: q[1]!, c: q[2]!, made, part }, { a: q[0]!, b: q[2]!, c: q[3]!, made, part });
  }

  /** A round pole along `path`, `r(t)` thick; `u` runs along it in metres, `v` round it. */
  pole(path: readonly V3[], r: (t: number) => number, made: number, part = this.part(), sides = 10, cap = true): number {
    let along = 0;
    // one way round for the whole pole, or a bent one is twisted thin where its way turns from upright to askew
    const whole = norm(sub(path[path.length - 1]!, path[0]!)), about: V3 = Math.abs(whole[1]) > 0.75 ? [1, 0, 0] : [0, 1, 0];
    const rings: Corner[][] = path.map((p, i) => {
      const dir = norm(sub(path[Math.min(path.length - 1, i + 1)]!, path[Math.max(0, i - 1)]!));
      const s = norm(cross(dir, about)), q = cross(dir, s);
      if (i > 0) along += Math.hypot(...sub(p, path[i - 1]!));
      const rr = r(i / Math.max(1, path.length - 1));
      return Array.from({ length: sides + 1 }, (_, k) => {
        const a = (k / sides) * Math.PI * 2, n = add(mul(s, Math.cos(a)), mul(q, Math.sin(a)));
        return { p: add(p, mul(n, rr)), u: along, v: k / sides, n };
      });
    });
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) this.quad(rings[i - 1]![k]!, rings[i - 1]![k + 1]!, rings[i]![k + 1]!, rings[i]![k]!, made, part);
    if (cap) for (const e of [0, rings.length - 1]) {
      const n = norm(sub(path[e]!, path[e ? e - 1 : 1]!)), mid: Corner = { p: path[e]!, u: -1, v: 0, n };
      for (let k = 0; k < sides; k++) {
        const a = { ...rings[e]![k]!, u: -1, n }, b = { ...rings[e]![k + 1]!, u: -1, n };
        this.quad(mid, a, b, b, made, part);
      }
    }
    return part;
  }

  /** A box round `c` with half sides `x`, `y`, `z`; `u` runs along `z` in metres, `v` across `x` from 0 to 1. */
  box(c: V3, x: V3, y: V3, z: V3, made: number, part = this.part()): number {
    const at = (i: number, j: number, k: number, n: V3): Corner => ({ p: add(c, add(add(mul(x, i), mul(y, j)), mul(z, k))), u: k * Math.hypot(...z), v: (i + 1) / 2, n });
    for (const s of [-1, 1]) {
      const X = norm(mul(x, s)), Y = norm(mul(y, s)), Z = norm(mul(z, s));
      this.quad(at(s, -1, -1, X), at(s, 1, -1, X), at(s, 1, 1, X), at(s, -1, 1, X), made, part);
      this.quad(at(-1, s, -1, Y), at(1, s, -1, Y), at(1, s, 1, Y), at(-1, s, 1, Y), made, part);
      this.quad(at(-1, -1, s, Z), at(1, -1, s, Z), at(1, 1, s, Z), at(-1, 1, s, Z), made, part);
    }
    return part;
  }
}
