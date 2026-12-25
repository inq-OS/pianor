/**
 * A voice's tunebook (ft_1_70 rule 1): `content/voices/<id>/tunes.abc`, one ABC tune after another, each in the game's
 * ABC subset with its title (`T:`), its id (`R:`), `R:swing` in a line of its own where its eighths swing, its source (`S:`) and its licence (`Z:`); a ballad also has the chords
 * its player sings it to, a bar for every whole bar (`N:chords`, as a piece's `chords`; ft_1_82 rule 23). Its key line names the tune's
 * own home note, major or minor by its third, so a Dorian tune stands in minor with its sixth written as an accidental. Pure.
 */
import { compilePiece } from '../../src/core/piece/compile';
import { FIRST_MINOR_COLOUR, COLOURS, type Colour } from '../../src/core/voices';
import type { Chart } from '../../src/core/chart';
import { OPEN_LICENSES } from '../corpus/openImport';

export interface Tune {
  readonly id: string;
  readonly title: string;
  readonly source: string;
  readonly license: string;
  readonly chart: Chart;
}

const FIELDS = { title: 'T', id: 'R', source: 'S', license: 'Z' } as const;

/** The tunes of a tunebook, compiled; throws with every tune that is not one, or whose source or licence is missing. */
export function readTunebook(text: string): Tune[] {
  const problems: string[] = [];
  const tunes: Tune[] = [];
  for (const part of text.split(/^(?=X:)/mu).filter((p) => p.trim() !== '')) {
    const field = (name: string) => new RegExp(`^${name}:(.*)$`, 'mu').exec(part)?.[1]?.trim() ?? '';
    const [title, id, source, license] = [field(FIELDS.title), field(FIELDS.id), field(FIELDS.source), field(FIELDS.license)];
    if (!title || !source || !/^[a-z0-9-]+$/u.test(id)) problems.push(`${id || part.slice(0, 20)}: needs a title, an id and a source`);
    if (!(OPEN_LICENSES as readonly string[]).includes(license)) problems.push(`${id}: licence "${license}" is not one of ${OPEN_LICENSES.join(', ')}`);
    if (tunes.some((t) => t.id === id)) problems.push(`${id}: twice`);
    const chords = /^N:chords (.*)$/mu.exec(part)?.[1]?.trim();
    const abc = part.split('\n').filter((l) => !/^[RSZ]:(?!swing$)/u.test(l)).join('\n');
    const meta = JSON.stringify({ id, title, level: 1, status: 'draft', hands: ['RH'], phrases: [], styles: ['folk'], tags: [], source, license, ...(chords === undefined ? {} : { chords }), generator: { kind: 'open-file' } });
    const { chart, diagnostics } = compilePiece({ abc, meta, abcFile: `${id}.abc`, metaFile: `${id}.json` });
    if (chart) tunes.push({ id, title, source, license, chart });
    else problems.push(...diagnostics.map((d) => `${id}: ${d.message}`));
  }
  if (problems.length > 0) throw new Error(problems.join('\n'));
  return tunes;
}

const LETTERS = 'CDEFGAB';

/** The degrees a tune strikes, one after another, by letters from its home note (0 the home note); a note tied on is not struck again. */
export function degreesOf(chart: Chart): number[] {
  const { fifths, mode } = chart.keyMap[0]!;
  const home = (((fifths * 4 + (mode === 'minor' ? 5 : 0)) % 7) + 7) % 7;
  const tiedOn = (n: Chart['notes'][number]) => chart.notes.some((m) => m.tieNext === true && m.midi === n.midi && m.tick + m.dur === n.tick);
  return chart.notes.filter((n) => n.voice === 1 && !tiedOn(n)).sort((a, b) => a.tick - b.tick).map((n) => (LETTERS.indexOf(n.spelling.step) - home + 7) % 7);
}

/** Fifths from C of each letter, so a note's place on the circle is this plus seven a sharp. */
const CIRCLE: Readonly<Record<string, number>> = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 };
/** Fifths from the home note to the brightest and the darkest note of the Lydian scale; each colour after it lies one lower. */
const LYDIAN = { from: 0, to: 6 };

/** The colour of a tune: of the seven scales on its home note (major or minor as its key says), the one that holds most of its music by length; the more usual one on a tie. */
export function colourOf(chart: Chart): Colour {
  const key = chart.keyMap[0]!;
  const minor = key.mode === 'minor';
  const home = key.fifths + (minor ? 3 : 0);
  const held = (step: number) =>
    chart.notes.reduce((sum, n) => {
      const at = CIRCLE[n.spelling.step]! + 7 * n.spelling.alter - home;
      return sum + (at >= LYDIAN.from - step && at <= LYDIAN.to - step ? n.dur : 0);
    }, 0);
  const usual: Colour[] = minor ? ['aeolian', 'dorian', 'phrygian', 'locrian'] : ['ionian', 'mixolydian', 'lydian'];
  if (usual.some((c) => COLOURS.indexOf(c) >= FIRST_MINOR_COLOUR !== minor)) throw new Error('a colour on the wrong side');
  return usual.reduce((best, c) => (held(COLOURS.indexOf(c)) > held(COLOURS.indexOf(best)) ? c : best));
}
