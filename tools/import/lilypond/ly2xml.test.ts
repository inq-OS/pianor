import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** A tiny score in the Mutopia shape, written for this test (synthetic): a tie, a triplet, a key change, two staves. */
const SYNTHETIC = `\\version "2.18.0"
\\header { title = "Synthetic" copyright = "Public Domain" }
Global = { \\time 4/4 \\key c \\major }
MD = \\relative c'' { c4 d e f | g1~ | g2 \\times 2/3 { a8 b c } d4 | \\key d \\major fis1 | }
MS = \\relative c { c1 | c1 | c1 | d1 | }
\\score { \\new PianoStaff << \\new Staff { \\Global \\MD } \\new Staff { \\Global \\clef bass \\MS } >> \\layout {} \\midi { \\tempo 4 = 90 } }
`;

describe('tools/import/lilypond/ly2xml.py', () => {
  it('writes MusicXML for the Mutopia subset: notes, a tie, a triplet, a key change and a bass staff', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    writeFileSync(join(dir, 'in.ly'), SYNTHETIC);
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    const xml = readFileSync(join(dir, 'out.xml'), 'utf-8');
    expect(xml.match(/<note[ >]/g)).toHaveLength(15);
    expect(xml.match(/<tie type="start"\/>/g)).toHaveLength(1);
    expect(xml.match(/<tie type="stop"\/>/g)).toHaveLength(1);
    expect(xml.match(/<time-modification>/g)).toHaveLength(3);
    expect(xml.match(/<fifths>(\d+)</g)).toEqual(['<fifths>0<', '<fifths>2<']);
    expect(xml).toContain('<sign>F</sign>');
  });

  it('reads an ottava with a plain number as a mark, not as a note of the last pitch', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    writeFileSync(join(dir, 'in.ly'), SYNTHETIC.replace("g1~ | g2", "\\ottava 1 g1~ | \\ottava 0 g2"));
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    expect(readFileSync(join(dir, 'out.xml'), 'utf-8').match(/<note[ >]/g)).toHaveLength(15);
  });

  it('an empty chord <> carrying a dynamic takes no time', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    writeFileSync(join(dir, 'in.ly'), SYNTHETIC.replace('MS = \\relative c { c1 |', 'MS = \\relative c { <>\\p c1 |'));
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    expect(readFileSync(join(dir, 'out.xml'), 'utf-8').match(/<measure /g)).toHaveLength(4);
  });
  it('song words under the notes (\\addlyrics) are left out, not read as notes', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    writeFileSync(join(dir, 'in.ly'), SYNTHETIC.replace('\\new Staff { \\Global \\MD }', '\\new Staff { \\Global \\MD } \\addlyrics { Good King Wen -- ces -- las }'));
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    expect(readFileSync(join(dir, 'out.xml'), 'utf-8').match(/<note[ >]/g)).toHaveLength(15);
  });

  it('song words in lyric mode, after \\addlyrics or a named voice (\\lyricsto), are left out too', () => {
    for (const words of ['\\addlyrics \\lyricmode { Good King Wen -- ces -- las }', '\\new Lyrics \\lyricsto "v" \\lyricmode { a b c d e }', '\\new Lyrics \\lyricsto v { a b c d e }']) {
      const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
      writeFileSync(join(dir, 'in.ly'), SYNTHETIC.replace('\\new Staff { \\Global \\MD }', `\\new Staff { \\Global \\MD } ${words}`));
      execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
      expect(readFileSync(join(dir, 'out.xml'), 'utf-8').match(/<note[ >]/g)).toHaveLength(15);
    }
  });

  it('a text mark kept in a name (grc = ^\\markup {...}) is read as a mark after a note', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    const ly = SYNTHETIC.replace('Global =', 'grc = ^\\markup { \\finger "1" }\nGlobal =').replace('c4 d e f', 'c4\\grc d e f');
    writeFileSync(join(dir, 'in.ly'), ly);
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    expect(readFileSync(join(dir, 'out.xml'), 'utf-8').match(/<note[ >]/g)).toHaveLength(15);
  });
});

/**
 * Regression guard on real Mutopia files (ft_Y_04, core_08 rule 20): two whole public-domain files, as the Mutopia
 * Project publishes them, in `tests/fixtures/import/lilypond/`. The reader once stopped on the song words of the carol
 * (`\addlyrics`) and on a text mark kept in a name (`^\markup`), and read `\ottava 1` as a note; the made-up scores above
 * cannot carry what real engraving files hold.
 */
describe('tools/import/lilypond/ly2xml.py on real Mutopia files', () => {
  const read = (name: string) => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(__dirname, '../../../tests/fixtures/import/lilypond', `${name}.ly`), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    return readFileSync(join(dir, 'out.xml'), 'utf-8');
  };

  it('a carol with song words under its tune (Good King Wenceslas): the words are left out, every note of the tune is read', () => {
    const xml = read('M16-good-king-wenceslas');
    expect(xml.match(/<measure /g)).toHaveLength(17);
    expect(xml.match(/<note[ >]/g)).toHaveLength(212);
  });

  it('a Romantic piece with fingerings and text marks on its notes (Träumerei): every bar and note is read', () => {
    const xml = read('M07-schumann-traumerei');
    expect(xml.match(/<measure /g)).toHaveLength(25);
    expect(xml.match(/<note[ >]/g)).toHaveLength(421);
  });
  it('Chopin Fantaisie-Impromptu: a run of grace notes is written one after another, never as a chord', () => {
    const xml = read('chopin-op66-fantaisie-impromptu');
    expect(xml.match(/<measure /g)).toHaveLength(138);
    // bar 49: the four graces C, D-flat, E-flat, D-flat before the F; once read as one grace chord
    const bar49 = /<measure number="49">[\s\S]*?<\/measure>/.exec(xml)![0];
    const graces = bar49.match(/<note><grace\/>(<chord\/>)?/g)!;
    expect(graces).toHaveLength(4);
    expect(graces.filter((g) => g.includes('<chord/>'))).toHaveLength(0);
  });
  it('Chopin Fantaisie-Impromptu: trills and accents are kept on their notes, once left out', () => {
    const xml = read('chopin-op66-fantaisie-impromptu');
    // the file writes \\trill ten times and -| twice in a part played twice; -> on notes of parts played twice and unfolded
    expect(xml.match(/<trill-mark\/>/g)).toHaveLength(10);
    expect(xml.match(/<staccatissimo\/>/g)).toHaveLength(4);
    expect(xml.match(/<accent\/>/g)).toHaveLength(167);
  });
});
