// Covers ft_Y_04.AC12, ft_Y_04.AC13, ft_Y_04.AC33.
import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { musicXmlToChart } from '../../src/core/import/musicxml';
import type { Chart } from '../../src/core/chart';
import { compilePiece } from '../../src/core/piece/compile';
import { readMusicXmlFile } from '../analysis/scoreFile';
import { loadLevelsFile } from '../piece/levels';
import { IMPORT_USAGE, PRIVATE_PIECES, importPiece, parseImportArgs, pieceIdOf, type ImportArgs } from './piece';

const { levels } = loadLevelsFile('content/curriculum/levels.json');
const FIXTURE = 'tests/fixtures/musicxml/hands-together.musicxml';

/** synthetic MusicXML of one part in 4/4, one division to the quarter. */
const xml = (measures: string[], title = 'Wish Song') =>
  `<?xml version="1.0"?><score-partwise version="4.0"><work><work-title>${title}</work-title></work><part-list/><part id="P1">${measures
    .map((m, i) => `<measure number="${i + 1}">${i === 0 ? '<attributes><divisions>3</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time></attributes>' : ''}${m}</measure>`)
    .join('')}</part></score-partwise>`;
const note = (step: string, octave: number, dur: number, extra = '') => `<note>${extra}<pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${dur}</duration></note>`;
const NEAR = ['G', 'A'].map((last) => `${note('C', 4, 3)}${note('E', 4, 3)}${note('D', 4, 3)}${note(last, 4, 3)}`);
const SCORES: Record<string, string> = {
  'chords.musicxml': xml([`${note('C', 4, 6)}${note('E', 4, 6, '<chord/>')}${note('D', 4, 6)}`, note('C', 4, 12)]),
  // bar 3 is bar 2 but for its last note; the same after a pick-up, so bars 1 and 2 there
  'near.musicxml': xml([note('G', 4, 12), ...NEAR, note('C', 4, 12)]),
  'near-pickup.musicxml': xml([note('G', 4, 3), ...NEAR, note('C', 4, 12)]),
  // a triplet of mixed lengths, which the game does not write
  'triplet.musicxml': xml([`${note('C', 4, 2)}${note('D', 4, 1)}${note('E', 4, 1)}${note('F', 4, 2)}${note('G', 4, 6)}`, note('C', 4, 12)]),
};

function run(args: Partial<ImportArgs> & { file: string }, existing: string[] = []) {
  const lines: string[] = [];
  const files = new Map<string, string>();
  const ok = importPiece({ out: PRIVATE_PIECES, force: false, ...args }, {
    readScore: (path) => (path === FIXTURE ? readMusicXmlFile(path) : SCORES[path] ? musicXmlToChart(SCORES[path], 'x') : { ok: false, reason: 'no such file' }),
    exists: (path) => existing.includes(path),
    write: (path, text) => void files.set(path, text),
    levels,
    say: (line) => void lines.push(line),
  });
  return { ok, lines, files, text: lines.join('\n') };
}

describe('piece:import arguments', () => {
  it('reads the score and options, with the private folder as the default', () => {
    expect(parseImportArgs(['a.mxl'])).toEqual({ kind: 'ok', file: 'a.mxl', out: PRIVATE_PIECES, force: false });
    expect(parseImportArgs(['a.mxl', '--id', 'x', '--out', 'content/pieces', '--license', 'CC0-1.0', '--source', 'own', '--rh', 'p1s1', '--force']))
      .toEqual({ kind: 'ok', file: 'a.mxl', out: 'content/pieces', id: 'x', license: 'CC0-1.0', source: 'own', rh: 'p1s1', force: true });
    expect(parseImportArgs(['--help'])).toEqual({ kind: 'help' });
    expect(parseImportArgs([])).toEqual({ kind: 'error', message: 'name the score file to import' });
    expect(parseImportArgs(['a', 'b'])).toEqual({ kind: 'error', message: 'one score at a time: a b' });
    expect(parseImportArgs(['a', '--nope'])).toMatchObject({ kind: 'error' });
    expect(IMPORT_USAGE).toContain('--license');
  });

  it('makes a piece id from a title', () => {
    expect(pieceIdOf('Für Elise (easy)!')).toBe('fur-elise-easy');
    expect(pieceIdOf('???')).toBe('imported-piece');
    expect(pieceIdOf('a'.repeat(39) + ' b c')).toBe('a'.repeat(39));
  });
});

describe('a score imported as a game piece (ft_Y_04.AC12)', () => {
  it('ft_Y_04.AC12 writes a draft into the private folder that compiles to the same notes, licence NaN, open from level 1', () => {
    const r = run({ file: FIXTURE });
    expect(r.ok).toBe(true);
    const dir = join(PRIVATE_PIECES, 'hands-together');
    const abc = r.files.get(join(dir, 'piece.abc'))!;
    const meta = JSON.parse(r.files.get(join(dir, 'piece.meta.json'))!);
    expect(meta).toMatchObject({ id: 'hands-together', title: 'Hands Together', status: 'draft', unlockLevel: 1, license: 'NaN', hands: ['RH', 'LH'], tags: ['imported'], source: 'imported from hands-together.musicxml' });
    expect(meta.generator).toEqual({ kind: 'import', params: { format: 'musicxml', file: 'hands-together.musicxml' } });
    const notes = (c: Chart) => c.notes.map((n) => [n.tick, n.midi, n.dur, n.finger]).sort((a, b) => a[0]! - b[0]! || a[1]! - b[1]!);
    const read = readMusicXmlFile(FIXTURE);
    expect(read.ok && notes(compilePiece({ abc, meta: JSON.stringify(meta) }).chart!)).toEqual(read.ok && notes(read.chart));
    expect(r.text).toContain('Imported Hands Together into');
    expect(r.text).toContain(`"status": "approved" in ${join(dir, 'piece.meta.json')}`);
  });

  it('ft_Y_04.AC12 a piece outside every level still goes to the private folder, its level limits counted', () => {
    const r = run({ file: 'chords.musicxml', id: 'wish' });
    expect(r.ok).toBe(true);
    expect(r.text).toMatch(/past the limits of level \d+: /);
    expect(JSON.parse(r.files.get(join(PRIVATE_PIECES, 'wish', 'piece.meta.json'))!).title).toBe('Wish Song');
  });

  it('ft_Y_04.AC12 into content/pieces only with an open licence, a source and a level it passes', () => {
    expect(run({ file: FIXTURE, out: 'content/pieces' }).text).toContain('needs --license');
    expect(run({ file: FIXTURE, out: 'content/pieces', license: 'NaN' }).ok).toBe(false);
    expect(run({ file: FIXTURE, out: 'content/pieces', license: 'CC0-1.0' }).text).toContain('needs --source');
    const shared = run({ file: FIXTURE, out: 'content/pieces', license: 'CC0-1.0', source: 'synthetic test score', id: 'shared-test' });
    expect(shared.ok).toBe(true);
    const meta = JSON.parse(shared.files.get(join('content/pieces', 'shared-test', 'piece.meta.json'))!);
    expect(meta).toMatchObject({ license: 'CC0-1.0', source: 'synthetic test score', status: 'draft' });
    expect(meta.unlockLevel).toBeUndefined();
    const chords = run({ file: 'chords.musicxml', out: 'content/pieces', license: 'CC0-1.0', source: 'synthetic' });
    expect(chords.ok).toBe(false);
    expect(chords.text).toContain('it fits no level of the curriculum');
  });
});

describe('what piece:import points at (ft_Y_04.AC70)', () => {
  it('ft_Y_04.AC70 names the bars to compare with the score first, and says nothing where there are none', () => {
    const r = run({ file: 'near.musicxml' });
    expect(r.ok).toBe(true);
    expect(r.text).toContain('Look at these bars in the score first');
    expect(r.text).toContain('bar 2 (right hand): G4, where bar 3, otherwise the same, has A4');
    expect(run({ file: 'chords.musicxml' }).text).not.toContain('Look at these bars');
  });

  it('ft_Y_04.AC70 keeps the numbers of the score when only some bars are taken, also after a pick-up', () => {
    expect(run({ file: 'near.musicxml', bars: '2-4' }).text).toContain('bar 2 (right hand): G4, where bar 3,');
    expect(run({ file: 'near-pickup.musicxml' }).text).toContain('bar 1 (right hand): G4, where bar 2,');
    expect(run({ file: 'near-pickup.musicxml', bars: '2-4' }).text).toContain('bar 1 (right hand): G4, where bar 2,');
  });

  it("ft_Y_04.AC70 says nothing of a beginner arrangement, whose notes are not the score's", () => {
    const r = run({ file: 'near.musicxml', beginner: true, chords: 'C | C | C | C' });
    expect(r.ok).toBe(true);
    expect(r.text).not.toContain('Look at these bars');
  });
});

describe('what piece:import refuses (ft_Y_04.AC13)', () => {
  it('ft_Y_04.AC13 lists every place to fix in a shared piece and writes nothing', () => {
    const r = run({ file: 'triplet.musicxml', out: 'content/pieces', license: 'CC0-1.0', source: 'synthetic' });
    expect(r.ok).toBe(false);
    expect(r.files.size).toBe(0);
    expect(r.lines[0]).toBe('Not imported: 4 places the game cannot write yet.');
    expect(r.lines[1]).toContain('(right hand): a triplet with notes of more than one length');
    expect(r.text).toContain('Fix these in the score');
  });

  it('ft_Y_04.AC33 a piece kept on this machine keeps a bar it cannot write as rests, and says which bar to fill', () => {
    const r = run({ file: 'triplet.musicxml' });
    expect(r.ok).toBe(true);
    const abc = [...r.files.entries()].find(([path]) => path.endsWith('piece.abc'))![1];
    expect(abc).toContain('Z | C8 |]');
    expect(r.text).toContain('warning: bar 1, beat 1.667 (right hand): a triplet with notes of more than one length: the bar is left as rests to fill');
    expect(r.text).toContain('Bar 1 is left as rests: fill it from the score');
  });

  it('ft_Y_04.AC13 refuses an unreadable score, a taken folder or id, a bad id, and says how to choose parts', () => {
    expect(run({ file: 'missing.mxl' }).text).toBe('Not imported: missing.mxl could not be read: no such file');
    expect(run({ file: FIXTURE }, [join(PRIVATE_PIECES, 'hands-together')]).text).toContain('is already there');
    expect(run({ file: FIXTURE, force: true }, [join(PRIVATE_PIECES, 'hands-together')]).ok).toBe(true);
    expect(run({ file: FIXTURE }, [join('content', 'pieces', 'hands-together')]).text).toContain('the game already has a piece "hands-together"');
    expect(run({ file: FIXTURE, id: 'Bad Id' }).text).toContain('must be lowercase words joined by dashes');
    const parts = run({ file: FIXTURE, rh: 'p9s9' });
    expect(parts.text).toContain('there is no part "p9s9"');
  });

  it('ft_1_58.AC9 writes a beginner arrangement of the right hand\'s tune with the chords\' bass notes, kept on this machine', () => {
    const r = run({ file: FIXTURE, beginner: true, chords: 'C | G | C | G', id: 'hands-beginner' });
    expect(r.ok).toBe(true);
    const meta = JSON.parse([...r.files.entries()].find(([path]) => path.endsWith('piece.meta.json'))![1]);
    expect(meta.hands).toEqual(['RH', 'LH']);
    expect(meta.source).toBe('beginner arrangement of hands-together.musicxml');
    expect(run({ file: FIXTURE, beginner: true, grid: 'sixteenth' }).text).toBe('Not imported: --grid is quarter or eighth.');
    expect(run({ file: FIXTURE, beginner: true, lh: 'p1' }).text).toBe('Not imported: a beginner arrangement takes its left hand from --chords, not from --lh.');
    expect(run({ file: FIXTURE, beginner: true, chords: 'H7' }).text).toContain('Not imported: cannot read the chord H7.');
  });

  it('ft_1_81.AC12 the chords an arrangement was given are kept in its meta file, for the bars that were kept', () => {
    const kept = (more: Partial<Parameters<typeof run>[0]>) => {
      const r = run({ file: FIXTURE, beginner: true, id: 'hands-beginner', ...more });
      expect(r.ok).toBe(true);
      return { chords: JSON.parse([...r.files.entries()].find(([path]) => path.endsWith('piece.meta.json'))![1]).chords, text: r.text };
    };
    expect(kept({ chords: 'C | G7 C | % | G' }).chords).toBe('C | G7 C | C | G');
    expect(kept({ chords: 'C | G7 C | % | G', bars: '2-3' }).chords).toBe('G7 C | C');
    // a pick-up before a whole last bar is written as a whole bar, and takes the first chord
    expect(kept({ file: 'near-pickup.musicxml', chords: 'C G | F | C' }).chords).toBe('C | C G | F | C');
    expect(kept({ file: 'near-pickup.musicxml', chords: 'C G | F | C', bars: '1-3' }).chords).toBe('C | C G | F');
    expect(kept({ file: 'near-pickup.musicxml', chords: 'C G | F | C', bars: '2-4' }).chords).toBe('C G | F | C');
    expect(kept({}).chords).toBeUndefined();
    const odd = kept({ chords: 'C | G7sus4 | C | G' });
    expect(odd.chords).toBeUndefined();
    expect(odd.text).toContain('warning: the chords are not kept for the backing track, which reads its own from the notes: the band cannot play bar 2 (G7sus4)');
  });

  it('ft_1_58.AC10 --bars keeps only the bars asked for, counted from 1, after the chords of the whole score are laid', () => {
    const whole = run({ file: FIXTURE, beginner: true, chords: 'C | G | C | G', id: 'hands-beginner' });
    const cut = run({ file: FIXTURE, beginner: true, chords: 'C | G | C | G', id: 'hands-head', bars: '2-3' });
    expect(cut.ok).toBe(true);
    expect(cut.text).toContain(': 2 bars,');
    const meta = (r: typeof cut) => JSON.parse([...r.files.entries()].find(([path]) => path.endsWith('piece.meta.json'))![1]);
    expect(meta(cut).title).toBe(meta(whole).title);
    // the cut's first bar has the whole score's second chord: G in the bass
    const abc = [...cut.files.entries()].find(([path]) => path.endsWith('piece.abc'))![1];
    expect(abc).toMatch(/V:LH[\s\S]*G,/);
    expect(run({ file: FIXTURE, bars: '3-9' }).text).toBe('Not imported: --bars 3-9 is not first-last inside the score\'s 4 bars.');
    expect(run({ file: FIXTURE, bars: 'two' }).text).toBe('Not imported: --bars two is not first-last inside the score\'s 4 bars.');
  });
});
