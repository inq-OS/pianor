/**
 * What the piece book covers: for every approved piece, which kinds of music it holds (hands, meter, key, rhythm, what
 * is on the page), counted against the difficulty score, beside the old teaching books of `content/corpus`. A cell with
 * hardly a tune where the books have plenty is a gap. Pure; `piece-coverage-cli.ts` reads the files.
 */
import type { Chart } from '../../src/core/chart/index.ts';
import { keyAlters } from '../../src/core/chart/key.ts';

type Note = Chart['notes'][number];

export interface CoveredPiece {
  /** The song the piece is a part of, or the piece itself: a song counts once in a cell, however many parts it has. */
  song: string;
  /** The difficulty score, 0 to 100. */
  points: number;
  chart: Chart;
}

/** The kinds of music, by group. `inBooks` is false where the books' files do not say it (no hand alone, few modes and marks). */
const GROUPS = [
  { name: 'Hands', inBooks: false, rows: ['Right hand alone', 'Left hand alone', 'Both, one after the other', 'Both together'] },
  { name: 'Left hand', inBooks: true, rows: ['Left hand moves in eighths'] },
  { name: 'Meter', inBooks: true, rows: ['4/4 and 2/2', '3/4', '2/4', '3/8', '6/8, 9/8, 12/8', 'Another meter'] },
  { name: 'Key', inBooks: false, rows: ['Major, no signs', 'Major, 1 sharp or flat', 'Major, 2 or more', 'Minor, 0 or 1 sharp or flat', 'Minor, 2 or more'] },
  { name: 'Rhythm', inBooks: true, rows: ['Quarters and longer only', 'Eighths', 'Dotted quarter', 'Dotted eighth', 'Sixteenths', 'Triplets', 'Ties', 'Starts with an upbeat'] },
  { name: 'On the page', inBooks: true, rows: ['Several notes at once in a hand', 'Leaps of a sixth or more', 'Signs outside the key', 'Two voices in one hand'] },
  { name: 'Loudness', inBooks: false, rows: ['Loud and soft marks'] },
] as const;
export type Kind = (typeof GROUPS)[number]['rows'][number];

/** The columns: from, up to but not including. */
const BANDS = [[0, 5], [5, 10], [10, 15], [15, 20], [20, 25], [25, 30], [30, 40], [40, Infinity]] as const;

const bandName = ([from, to]: (typeof BANDS)[number]) => (to === Infinity ? `${from}+` : `${from}-${to}`);

/** A gap: at most this many tunes, where at least this share of at least this many book numbers have the kind. */
const GAP = { tunes: 2, share: 0.15, numbers: 20 };

/** The two hands overlap when at least this share of the right hand's notes sound with one of the left. */
const TOGETHER = 0.2;

function handKind(right: Note[], left: Note[]): Kind {
  if (left.length === 0) return 'Right hand alone';
  if (right.length === 0) return 'Left hand alone';
  const met = right.filter((r) => left.some((l) => l.tick < r.tick + r.dur && r.tick < l.tick + l.dur));
  return met.length >= TOGETHER * right.length ? 'Both together' : 'Both, one after the other';
}

function meterKind({ num, den }: { num: number; den: number }): Kind {
  const meter = `${num}/${den}`;
  if (meter === '4/4' || meter === '2/2') return '4/4 and 2/2';
  if (meter === '3/4' || meter === '2/4' || meter === '3/8') return meter;
  return den === 8 && num % 3 === 0 ? '6/8, 9/8, 12/8' : 'Another meter';
}

function keyKind({ fifths, mode }: { fifths: number; mode: string }): Kind {
  const signs = Math.abs(fifths);
  if (mode === 'minor') return signs < 2 ? 'Minor, 0 or 1 sharp or flat' : 'Minor, 2 or more';
  return signs === 0 ? 'Major, no signs' : signs === 1 ? 'Major, 1 sharp or flat' : 'Major, 2 or more';
}

/** The keys struck at each moment of one hand, in order. */
function strikes(hand: Note[]): number[][] {
  const at = new Map<number, Set<number>>();
  for (const n of hand) at.set(n.tick, (at.get(n.tick) ?? new Set<number>()).add(n.midi));
  return [...at].sort(([a], [b]) => a - b).map(([, keys]) => [...keys]);
}

/** Every kind of music a piece holds. A rhythm or a thing on the page counts from a few times on, not from one. */
export function kindsOf(chart: Chart): Set<Kind> {
  const { ppq, notes } = chart;
  const inHand = (hand: string) => notes.filter((n) => chart.tracks.some((t) => t.id === n.track && t.hand === hand));
  const right = inHand('RH');
  const left = inHand('LH');
  const meter = chart.meterMap[0]!;
  const kinds = new Set<Kind>([handKind(right, left), meterKind(meter), keyKind(chart.keyMap[0]!)]);
  const add = (kind: Kind, holds: boolean) => {
    if (holds) kinds.add(kind);
  };
  const count = (test: (n: Note) => boolean) => notes.filter(test).length;
  const lasting = (...quarters: number[]) => count((n) => quarters.some((q) => n.dur === q * ppq));

  add('Left hand moves in eighths', left.filter((n) => n.dur <= ppq / 2).length >= Math.max(8, 0.4 * left.length));

  add('Quarters and longer only', notes.every((n) => n.dur >= ppq || n.tieNext));
  add('Eighths', lasting(1 / 2) >= 4);
  // In a meter of eighths a dotted quarter is the plain beat.
  add('Dotted quarter', meter.den !== 8 && lasting(3 / 2) >= 2);
  add('Dotted eighth', lasting(3 / 4) >= 2);
  add('Sixteenths', lasting(1 / 4) >= 4);
  add('Triplets', lasting(1 / 3, 1 / 6, 2 / 3) >= 3);
  add('Ties', count((n) => Boolean(n.tieNext)) >= 1);
  const first = chart.bars[0]!;
  add('Starts with an upbeat', first.endTick - first.startTick < (ppq * 4 * meter.num) / meter.den);

  const hands = [strikes(right), strikes(left)];
  add('Several notes at once in a hand', hands.flat().filter((keys) => keys.length > 1).length >= 4);
  const leaps = hands.flatMap((hand) => hand.slice(1).filter((keys, i) => Math.abs(Math.max(...keys) - Math.max(...hand[i]!)) >= 8));
  add('Leaps of a sixth or more', leaps.length >= 4);
  const keyAt = (tick: number) => chart.keyMap.filter((k) => k.tick <= tick).at(-1) ?? chart.keyMap[0]!;
  add('Signs outside the key', count((n) => n.spelling.alter !== keyAlters(keyAt(n.tick).fifths)[n.spelling.step]) >= 2);
  add('Two voices in one hand', count((n) => (n.voice ?? 1) > 1) >= 2);
  add('Loud and soft marks', new Set(notes.flatMap((n) => n.dynamic ?? [])).size > 1);
  return kinds;
}

interface Cell {
  tunes: number;
  /** The share of the books' numbers at this difficulty that have the kind; null where the books do not say. */
  books: number | null;
  gap: boolean;
}
export interface Coverage {
  pieces: number;
  tunes: number;
  numbers: number;
  bands: string[];
  /** The columns with too few book numbers to compare with. */
  uncompared: string[];
  /** Every tune at each difficulty. */
  all: number[];
  groups: { name: string; rows: { kind: Kind; cells: Cell[] }[] }[];
}

const tunesIn = (pieces: { song: string }[]) => new Set(pieces.map((p) => p.song)).size;

/** The table: kinds of music down, difficulty across, tunes in each cell, the gaps marked. */
export function coverageOf(pieces: CoveredPiece[], books: CoveredPiece[]): Coverage {
  const read = (list: CoveredPiece[]) => list.map((p) => ({ ...p, kinds: kindsOf(p.chart) }));
  const byBand = (list: ReturnType<typeof read>) => BANDS.map(([from, to]) => list.filter((p) => p.points >= from && p.points < to));
  const ours = byBand(read(pieces));
  const theirs = byBand(read(books));
  const cell = (kind: Kind, band: number, inBooks: boolean): Cell => {
    const tunes = tunesIn(ours[band]!.filter((p) => p.kinds.has(kind)));
    const numbers = theirs[band]!;
    if (!inBooks || numbers.length < GAP.numbers) return { tunes, books: null, gap: false };
    const share = numbers.filter((p) => p.kinds.has(kind)).length / numbers.length;
    return { tunes, books: share, gap: tunes <= GAP.tunes && share >= GAP.share };
  };
  return {
    pieces: pieces.length,
    tunes: tunesIn(pieces),
    numbers: books.length,
    bands: BANDS.map(bandName),
    uncompared: BANDS.filter((_, i) => theirs[i]!.length < GAP.numbers).map(bandName),
    all: ours.map(tunesIn),
    groups: GROUPS.map(({ name, inBooks, rows }) => ({
      name,
      rows: rows
        .map((kind) => ({ kind, cells: BANDS.map((_, band) => cell(kind, band, inBooks)) }))
        .filter((row) => row.kind !== 'Another meter' || row.cells.some((c) => c.tunes > 0 || c.gap)),
    })),
  };
}

/** The gaps, one line each, the easiest first. */
export function gapLines(coverage: Coverage): string[] {
  const rows = coverage.groups.flatMap((g) => g.rows);
  return coverage.bands.flatMap((band, i) =>
    rows.flatMap(({ kind, cells }) => {
      const { tunes, books, gap } = cells[i]!;
      return gap ? [`${band} points, ${kind}: ${tunes} of ours, ${Math.round((books ?? 0) * 100)}% of the books' numbers`] : [];
    }),
  );
}

/** One hue, light to dark: the most tunes a shade stands for, its fill and its ink. */
const SHADES = [
  { upTo: 0, fill: '#fafafa', ink: '#767676' },
  { upTo: 2, fill: '#cce3fd', ink: '#1a1a1a' },
  { upTo: 4, fill: '#a8cef8', ink: '#1a1a1a' },
  { upTo: 7, fill: '#84b9f3', ink: '#1a1a1a' },
  { upTo: 11, fill: '#5ba2f0', ink: '#1a1a1a' },
  { upTo: 22, fill: '#2370cd', ink: '#fff' },
  { upTo: Infinity, fill: '#134a90', ink: '#fff' },
];

const STYLE = `body{margin:0;background:#fff;color:#1a1a1a;font:15px/1.3 "Noto Sans",Arial,sans-serif}
main{width:900px;padding:26px 28px;box-sizing:border-box}h1{font-size:25px;margin:0 0 6px}p{color:#555;margin:0 0 14px}
table{border-collapse:separate;border-spacing:2px;width:100%;table-layout:fixed}col.kind{width:260px}
th{font-weight:500;font-size:14px;color:#444}th[scope=row]{text-align:right;padding-right:10px;color:inherit;font-size:15px}
th.group{text-align:left;font-weight:700;color:inherit;padding-top:12px}
td{height:32px;text-align:center;border-radius:3px;box-sizing:border-box;border:3px solid transparent}td.gap{border-color:#f47230;font-weight:700}
ul{display:flex;gap:16px;list-style:none;padding:0;margin:16px 0 8px;color:#444;font-size:14px}li i{display:inline-block;width:26px;height:15px;margin-right:5px;vertical-align:-2px;border-radius:2px;border:1px solid #ddd;box-sizing:border-box}`;

/** The table as one HTML page. */
export function renderCoverage(coverage: Coverage): string {
  const cell = (tunes: number, c?: Cell) => {
    const shade = SHADES.find((s) => tunes <= s.upTo)!;
    const title = c && c.books !== null ? ` title="${Math.round(c.books * 100)}% of the books' numbers"` : '';
    return `<td${c?.gap ? ' class="gap"' : ''} style="background:${shade.fill};color:${shade.ink}"${title}>${tunes}</td>`;
  };
  const row = (name: string, cells: string[]) => `<tr><th scope="row">${name}</th>${cells.join('')}</tr>`;
  const groups = coverage.groups.map(
    (g) => `<tr><th class="group" colspan="${coverage.bands.length + 1}">${g.name}</th></tr>${g.rows.map((r) => row(r.kind, r.cells.map((c) => cell(c.tunes, c)))).join('\n')}`,
  );
  const key = SHADES.map((s, i) => {
    const from = i === 0 ? 0 : SHADES[i - 1]!.upTo + 1;
    const range = s.upTo === Infinity ? `${from}+` : from === s.upTo ? `${from}` : `${from}-${s.upTo}`;
    return `<li><i style="background:${s.fill}"></i>${range}</li>`;
  });
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Piece coverage</title><style>${STYLE}</style><main>
<h1>What the piece book covers, by difficulty</h1>
<p>${coverage.pieces} approved pieces, ${coverage.tunes} tunes (the parts of one song count once in a cell). Difficulty points across, easy on the left.</p>
<table><col class="kind">${'<col>'.repeat(coverage.bands.length)}
<tr><td></td>${coverage.bands.map((b) => `<th scope="col">${b}</th>`).join('')}</tr>
${row('<b>All tunes</b>', coverage.all.map((n) => cell(n)))}
${groups.join('\n')}</table>
<ul><li>Tunes in a cell:</li>${key.join('')}</ul>
<p>Orange frame, a gap: at most ${GAP.tunes} tunes, though at least ${GAP.share * 100}% of the old teaching books' numbers at this difficulty have it (${coverage.numbers} numbers in all).${coverage.uncompared.length ? ` Not compared, fewer than ${GAP.numbers} book numbers: ${coverage.uncompared.join(', ')} points.` : ''} Hands alone, keys and loudness are not compared: the books' files do not say enough about them.</p>
</main></html>
`;
}
