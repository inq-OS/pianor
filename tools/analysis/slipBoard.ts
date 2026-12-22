import type { Chart, ChartNote } from '../../src/core/chart';
import { spellingToMidi, type Spelling } from '../../src/core/chart/pitch';
import { passageChart } from '../../src/core/difficulty';
import { chartToAbc } from '../../src/core/import/toAbc';
import { learnUnits } from '../../src/core/learn/plan';
import { Random } from '../../src/core/random';
import { slipChoices, slipped, type KnownPhrase, type SlipBy, type SlipChoice } from '../../src/core/variation';

/**
 * The slip's board (core_19 rule 7): slips of four-bar phrases from the pieces, each plain and as heard, with hidden controls
 * among them (a note swapped for another of its own chord, which should be refused). Which are controls goes in the key only.
 */
export const BOARD_SLIPS = 20;
export const BOARD_CONTROLS = 4;
const PHRASE_UNITS = 4;

export interface SlipBoard {
  /** The sheet for the reviewer. */
  readonly sheet: string;
  /** Each entry's id, whether it is a control, and its piece: never shown to the reviewer. */
  readonly key: readonly { readonly id: string; readonly control: boolean; readonly piece: string }[];
}

/** The board of `by` slips from `charts`, the same for the same seed; an error when the charts do not give all its entries. */
export function slipBoard(charts: readonly Chart[], by: SlipBy, seed: string): SlipBoard {
  const random = new Random(`slip-board#${by}#${seed}`);
  const entries: { control: boolean; piece: string; text: string }[] = [];
  const count = (control: boolean) => entries.filter((e) => e.control === control).length;
  for (const phrase of phrasesOf(charts, random)) {
    const swaps = count(true) < BOARD_CONTROLS ? controlSwaps(phrase, by) : [];
    const open = count(false) < BOARD_SLIPS ? slipChoices(phrase, by) : [];
    const from = swaps.length > 0 ? swaps : open;
    if (from.length === 0) continue;
    const text = entryText(phrase, random.pick(from));
    if (text) entries.push({ control: swaps.length > 0, piece: phrase.chart.id, text });
  }
  if (count(false) < BOARD_SLIPS || count(true) < BOARD_CONTROLS) throw new Error(`the pieces give only ${count(false)} slips and ${count(true)} controls`);
  const shown = random.shuffle(entries).map((e, i) => ({ ...e, id: `s${String(i + 1).padStart(2, '0')}` }));
  return {
    sheet: `SLIP BOARD ${by} ${seed}\n\n${shown.map((e) => `== ${e.id} ==\n${e.text}\n`).join('\n')}`,
    key: shown.map(({ id, control, piece }) => ({ id, control, piece })),
  };
}

/** Every piece's phrases of four bars in a mixed order, one of each piece before a second of any. */
function phrasesOf(charts: readonly Chart[], random: Random): KnownPhrase[] {
  const own = random.shuffle([...charts]).map((chart) => {
    const units = learnUnits(chart);
    return random.shuffle(Array.from({ length: Math.floor(units.length / PHRASE_UNITS) }, (_, i) => ({ chart, bars: { from: units[i * PHRASE_UNITS]!.first, to: units[(i + 1) * PHRASE_UNITS - 1]!.last } })));
  });
  const most = Math.max(0, ...own.map((phrases) => phrases.length));
  return Array.from({ length: most }, (_, turn) => own.flatMap((phrases) => phrases.slice(turn, turn + 1))).flat();
}

/** The controls a phrase can give: a note of the tune swapped for another of the plain chord its whole bar makes. */
export function controlSwaps(phrase: KnownPhrase, by: SlipBy): SlipChoice[] {
  const { chart, bars } = phrase;
  const taken = new Set(slipChoices(phrase, by).map((c) => c.note.tick));
  return chart.notes.filter((n) => n.bar >= bars.from && n.bar <= bars.to && n.voice === 1 && n.dur >= chart.ppq && !taken.has(n.tick)).flatMap((note) => {
    const others = chart.notes.filter((o) => o.bar === note.bar && o !== note);
    const classes = [...new Set([...others, note].map((o) => o.midi % 12))];
    const other: ChartNote | undefined = others.find((o) => o.track === note.track && o.midi % 12 !== note.midi % 12 && Math.abs(o.midi - note.midi) <= 4);
    return isTriad(classes) && other ? [{ note, heard: other.spelling, arg: 0 }] : [];
  });
}

function isTriad(classes: readonly number[]): boolean {
  return classes.length === 3 && classes.some((root) => [[4, 7], [3, 7]].some((shape) => shape.every((s) => classes.includes((root + s) % 12))));
}

function entryText(phrase: KnownPhrase, choice: SlipChoice): string | null {
  const plain = abcOf(phrase), heard = abcOf(slipped(phrase, choice));
  if (!plain || !heard) return null;
  const { note } = choice;
  const beat = 1 + (note.tick - phrase.chart.bars[note.bar]!.startTick) / phrase.chart.ppq;
  return `bar ${note.bar - phrase.bars.from + 1}, quarter ${beat}: ${nameOf(note.spelling)} heard as ${nameOf(choice.heard)}\nPLAIN\n${plain}\nHEARD\n${heard}`;
}

const nameOf = (s: Spelling) => `${s.step}${s.alter === 1 ? '#' : s.alter === -1 ? 'b' : ''}${s.octave} (MIDI ${spellingToMidi(s)})`;

function abcOf({ chart, bars }: KnownPhrase): string | null {
  const written = chartToAbc(passageChart(chart, [{ first: bars.from, last: bars.to }]));
  return written.ok ? written.abc.replace(/^[TX]:.*\n/gm, '').trim() : null;
}
