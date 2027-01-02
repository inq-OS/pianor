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

  it('keeps the loudness, a finger and the slurs of a note, a sudden accent, and leaves out the fingers after a chord', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    const marked = SYNTHETIC.replace('c4 d e f |', 'c4-3\\p( d^\\ff e)\\sfz( <f a>-2-4) |');
    writeFileSync(join(dir, 'in.ly'), marked);
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    const [first, second, third, chord] = readFileSync(join(dir, 'out.xml'), 'utf-8').match(/<note>.*?<\/note>/g)!;
    const slurs = (note: string) => [...note.matchAll(/<slur type="(\w+)"/g)].map((m) => m[1]);
    expect(first).toContain('<dynamics><p/></dynamics>');
    expect(first).toContain('<fingering>3</fingering>');
    expect(second).toContain('<dynamics><ff/></dynamics>');
    expect(third).toContain('<dynamics><sfz/></dynamics>');
    expect(chord).not.toContain('<fingering>');
    expect([first, second, third, chord].map((note) => slurs(note!))).toEqual([['start'], [], ['stop', 'start'], ['stop']]);
  });

  it('reads the portato -_ (Bartók, For Children No. 5) as a dot and a line, before a loudness and after a finger too', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    writeFileSync(join(dir, 'in.ly'), SYNTHETIC.replace('c4 d e f |', "c4-3-_\\mf d-_ e f |"));
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    const [first, second, third] = readFileSync(join(dir, 'out.xml'), 'utf-8').match(/<note>.*?<\/note>/g)!;
    for (const note of [first, second]) expect(note).toContain('<articulations><staccato/><tenuto/></articulations>');
    expect(first).toContain('<dynamics><mf/></dynamics>');
    expect(third).not.toContain('<articulations>');
  });

  it('reads the rolled chord of \\arpeggio (Bartók, For Children No. 16), beside an accent and a slur', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    writeFileSync(join(dir, 'in.ly'), SYNTHETIC.replace('c4 d e f |', '<c e g>4-^\\arpeggio( d) e f |'));
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    const [first, , , second] = readFileSync(join(dir, 'out.xml'), 'utf-8').match(/<note>.*?<\/note>/g)!;
    expect(first).toContain('<articulations><strong-accent/></articulations><arpeggiate/><slur type="start"');
    expect(second).not.toContain('<arpeggiate/>');
  });

  it('reads the fingers written on the keys of a chord (Bartók, For Children No. 5), each on its key, a chord repeated by q without them', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    writeFileSync(join(dir, 'in.ly'), SYNTHETIC.replace('c4 d e f |', '<c-5 e g-1>4 q e f |'));
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    const notes = readFileSync(join(dir, 'out.xml'), 'utf-8').match(/<note>.*?<\/note>/g)!;
    expect(notes.slice(0, 6).map((note) => /<fingering>(\d)/.exec(note)?.[1])).toEqual(['5', undefined, '1', undefined, undefined, undefined]);
  });

  it('reads a repeat whose kind stands in quotes and a number apart from its #, as older files write them', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    const old = SYNTHETIC.replace('Global =', 'beams = \\set stemLeftBeamCount = # 3\nGlobal =').replace('c4 d e f |', '\\repeat "volta" 2 { c4 d e f | }').replace('{ c1 |', '{ \\repeat "volta" 2 { c1 | }');
    writeFileSync(join(dir, 'in.ly'), old);
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    const xml = readFileSync(join(dir, 'out.xml'), 'utf-8');
    expect(xml.match(/<note[ >]/g)).toHaveLength(15);
    expect(xml).toContain('<repeat direction="backward"/>');
  });

  it('a phrase kept in a name with a transpose of its own moves again where the music around it is transposed', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    const kept = `\\version "2.18.0"
Strum = \\transpose c d { c'2 }
MD = \\transpose c c' { \\Strum \\Strum | c'1 | }
MS = { c1 | c1 | }
\\score { \\new PianoStaff << \\new Staff { \\time 4/4 \\MD } \\new Staff { \\clef bass \\MS } >> \\layout {} }`;
    writeFileSync(join(dir, 'in.ly'), kept);
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    const pitches = [...readFileSync(join(dir, 'out.xml'), 'utf-8').matchAll(/<step>(\w)<\/step>(?:<alter>.*?<\/alter>)?<octave>(\d)<\/octave>/g)].map((m) => m[1]! + m[2]!);
    expect(pitches.filter((pitch) => pitch !== 'C3')).toEqual(['D5', 'D5', 'C5']);
  });

  it('a short last ending and the pick-up after it are one bar, so the bars after them are not barred a beat off', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    const waltz = `\\version "2.18.0"
MD = \\relative c'' { \\repeat volta 2 { c4 d e | } \\alternative { { f4 e d | } { f4 r } } g4 | a4 b c | d2. | }
MS = \\relative c { \\clef bass \\repeat volta 2 { c2. | } \\alternative { { d2. | } { d4 r } } r4 | e2. | f2. | }
\\score { \\new PianoStaff << \\new Staff { \\time 3/4 \\MD } \\new Staff { \\MS } >> \\layout {} }
`;
    writeFileSync(join(dir, 'in.ly'), waltz);
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    const bars = readFileSync(join(dir, 'out.xml'), 'utf-8').split('<measure ').slice(1);
    const steps = bars.map((bar) => [...bar.matchAll(/<step>(\w)</g)].map((m) => m[1]).join(''));
    expect(steps).toEqual(['CDEC', 'FEDD', 'FGD', 'ABCE', 'DF']);
    expect(bars[2]).toContain('<ending number="2" type="start"/>');
    expect(bars[2]).toContain('<ending number="2" type="discontinue"/>');
  });

  it('reads the Italian note names of italiano.ly: do re mi, d for a sharp, b for a flat', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    const italian = `\\version "2.18.0"
\\include "italiano.ly"
MD = \\relative do'' { do4 red mib fadd | solbb4 la sib si | r2 s2 | }
MS = \\relative do { \\clef bass <do mi sol>1 | do1 | do1 | }
\\score { \\new PianoStaff << \\new Staff { \\time 4/4 \\key mib \\major \\MD } \\new Staff { \\MS } >> \\layout {} }
`;
    writeFileSync(join(dir, 'in.ly'), italian);
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    const xml = readFileSync(join(dir, 'out.xml'), 'utf-8');
    const pitches = [...xml.matchAll(/<step>(\w)<\/step>(?:<alter>(-?\d)<\/alter>)?<octave>(\d)</g)].map((m) => `${m[1]}${m[2] ?? ''}/${m[3]}`);
    expect(pitches).toEqual(['C/5', 'D1/5', 'E-1/5', 'F2/5', 'C/3', 'E/3', 'G/3', 'G-2/5', 'A/5', 'B-1/5', 'B/5', 'C/3', 'C/3']);
    expect(xml).toContain('<fifths>-3<');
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

describe('tools/import/lilypond/check.py', () => {
  /** The bars of a small MusicXML file as `check.py` lays them out in a playing order: each note's start in quarters and its MIDI number. */
  const laidOut = (order: string) => {
    const dir = mkdtempSync(join(tmpdir(), 'ly2xml-'));
    writeFileSync(join(dir, 'in.ly'), SYNTHETIC);
    execFileSync('python3', ['-I', join(__dirname, 'ly2xml.py'), join(dir, 'in.ly'), join(dir, 'out.xml'), join(dir, 'meta.json')], { stdio: 'pipe' });
    const script = `import sys, json; sys.path.insert(0, sys.argv[1]); import check; m, g = check.xml_notes(sys.argv[2]); print(json.dumps([[float(s), n[0][1]] for s, l, n in check.in_order(m, sys.argv[3])]))`;
    return JSON.parse(execFileSync('python3', ['-I', '-c', script, __dirname, join(dir, 'out.xml'), order], { encoding: 'utf-8' })) as [number, number][];
  };

  it('lays the bars out in the order they are played, so a MIDI file with its repeats written out can be compared', () => {
    expect(laidOut('1-4').map(([t]) => t)).toEqual([0, 4, 8, 12]);
    const repeated = laidOut('1-2,1-2,4');
    expect(repeated.map(([t]) => t)).toEqual([0, 4, 8, 12, 16]);
    expect(repeated[2]![1]).toBe(repeated[0]![1]);
  });

  it('takes a part of a bar in quarters, for a repeat that starts inside it', () => {
    const [first, half, rest] = laidOut('1,3[0-2],4');
    expect([first![0], half![0], rest![0]]).toEqual([0, 4, 6]);
  });

  it('refuses an order that names a bar the score does not have', () => {
    expect(() => laidOut('1-5')).toThrow(/bar 5/);
  });
});
