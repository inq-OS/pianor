import { describe, expect, it } from 'vitest';
import type { Beat, FrettedNote, MasterBar, NoteValue, PitchedTrack, Song, StringedTrack, Track } from 'guitarpro-parser';
import { playedRanges } from '../../src/core/chart/roadMap.ts';
import { musicXmlToChart } from '../../src/core/import/musicxml.ts';
import { surveyReport, surveyTab } from './tabSurvey.ts';
import { decompressBcfzLenient, guitarProToChart, guitarProToMusicXml, isGuitarProFile, readGuitarPro, soundsOctaveLower, swingOf } from './guitarpro.ts';

const Q = 960;

function masterBar(index: number, extra: Partial<MasterBar> = {}): MasterBar {
  return {
    index, startTick: index * 4 * Q, durationTicks: 4 * Q, anacrusis: false, timeSignature: { numerator: 4, denominator: 4 },
    keySignature: { accidentals: 0, mode: 'major' }, tripletFeel: null, repeatStart: false, repeatEnd: null, alternateEndings: [],
    section: null, targets: [], jumps: [], doubleBar: false, freeTime: false, fermatas: [], ...extra,
  };
}

function note(midi: number, extra: Partial<FrettedNote> = {}): FrettedNote {
  return {
    tie: { fromPrevious: false, toNext: false }, dynamic: 'mf', ghost: false, accent: null, staccato: false, string: 0, fret: 0, midi,
    dead: false, palmMute: false, letRing: false, tapped: false, leftHandTapped: false, hopoToNext: null, slides: [], harmonic: null,
    bend: null, vibrato: null, trill: null, ...extra,
  };
}

function beat(startTick: number, notes: FrettedNote[], value: NoteValue = 'quarter', extra: Partial<Beat<FrettedNote>> = {}): Beat<FrettedNote> {
  const ticks: Record<string, number> = { whole: 4 * Q, half: 2 * Q, quarter: Q, eighth: Q / 2 };
  return {
    startTick, durationTicks: ticks[value] ?? Q, rhythm: { value, dots: 0, tuplet: null }, grace: null, notes, text: null, chord: null,
    stroke: null, pickStroke: null, tremoloPicking: null, whammy: null, slap: false, pop: false, fade: null, ...extra,
  };
}

function guitar(bars: Beat<FrettedNote>[][], extra: Partial<StringedTrack> = {}): StringedTrack {
  return {
    kind: 'stringed', index: 0, name: 'Solo guitar', shortName: 'gtr', program: 25, lyrics: [], tuning: [64, 59, 55, 50, 45, 40], capo: 0,
    partialCapo: null, fretCount: 19, bars: bars.map((beats) => ({ voices: [{ beats }] })), ...extra,
  };
}

function song(tracks: Track[], bars: MasterBar[]): Song {
  return {
    format: 'gp5', version: '5.10', masterBars: bars, tempoChanges: [{ masterBar: 0, offsetTick: 0, bpm: 92, rampToNext: false }], tracks,
    info: { title: 'Test tab', subtitle: '', artist: '', album: '', words: '', music: '', copyright: '', tabber: '', instructions: '', notices: [] },
  };
}

function chartOf(s: Song) {
  const { xml, warnings } = guitarProToMusicXml(s);
  const read = musicXmlToChart(xml, 'tab');
  if (!read.ok) throw new Error(read.reason);
  return { ...read, tabWarnings: warnings };
}

describe('Guitar Pro tabs as notes (ft_1_58.AC8)', () => {
  it('ft_1_58.AC8 writes a guitar an octave above its sound, in the tempo and key of the tab', () => {
    const bars = [masterBar(0, { keySignature: { accidentals: -2, mode: 'major' } })];
    const s = song([guitar([[beat(0, [note(58)]), beat(Q, [note(63)]), beat(2 * Q, [note(62)], 'half')]])], bars);
    const { chart } = chartOf(s);
    expect(chart.notes.map((n) => n.midi)).toEqual([70, 75, 74]);
    expect(chart.notes.map((n) => `${n.spelling.step}${n.spelling.alter}`)).toEqual(['B-1', 'E-1', 'D0']);
    expect(chart.notes.map((n) => n.dur)).toEqual([480, 480, 960]);
    expect(chart.tempoMap[0]!.bpm).toBe(92);
    expect(chart.keyMap[0]!.fifths).toBe(-2);
  });

  it('ft_1_58.AC8 keeps a violin or piano track at its own pitch, and leaves the drums out', () => {
    const violin = guitar([[beat(0, [note(67)], 'whole')]], { index: 1, name: 'Violin', program: 40, tuning: [76, 69, 62, 55] });
    const drums: Track = { kind: 'percussion', index: 2, name: 'Drums', shortName: 'dr', program: null, lyrics: [], bars: [{ voices: [{ beats: [] }] }] };
    const s = song([guitar([[beat(0, [note(60)], 'whole')]]), violin, drums], [masterBar(0)]);
    expect(soundsOctaveLower(violin)).toBe(false);
    const { chart, partNames, tabWarnings } = chartOf(s);
    expect(chart.notes.map((n) => [n.track, n.midi])).toEqual([['p2s1', 67], ['p1s1', 72]].sort((a, b) => Number(a[1]) - Number(b[1])));
    expect(partNames).toEqual({ p1s1: 'Solo guitar (stringed, written an octave above its sound)', p2s1: 'Violin (stringed)' });
    expect(tabWarnings).toContain('drum tracks left out (1)');
  });

  it('ft_1_58.AC8 keeps ties and chords, and counts what the piano cannot play', () => {
    const bars = [masterBar(0), masterBar(1)];
    const s = song([guitar([
      [beat(0, [note(52), note(55)], 'half'), beat(2 * Q, [note(57, { bend: [{ offset: 0, semitones: 0 }, { offset: 1, semitones: 2 }] })]), beat(3 * Q, [note(59, { tie: { fromPrevious: false, toNext: true } })])],
      [beat(0, [note(59, { tie: { fromPrevious: true, toNext: false } })]), beat(Q, [note(40, { dead: true })]), beat(2 * Q, [note(60, { slides: ['shift'], hopoToNext: 'pullOff' })], 'half')],
    ])], bars);
    const { chart, tabWarnings } = chartOf(s);
    expect(chart.notes.filter((n) => n.tick === 0).map((n) => n.midi)).toEqual([64, 67]);
    const tied = chart.notes.find((n) => n.tick === 3 * 480)!;
    expect([tied.midi, tied.tieNext]).toEqual([71, true]);
    expect(chart.notes.some((n) => n.midi === 52)).toBe(false);
    expect(chart.rests.some((r) => r.tick === 4 * 480 + 480 && r.dur === 480)).toBe(true);
    expect(tabWarnings).toEqual(expect.arrayContaining([
      'bends played as the fretted note (1)', 'muted notes (x) left out (1)', 'slides left out (1)', 'hammer-ons and pull-offs played as struck notes (1)',
    ]));
  });

  it('ft_1_58.AC8 writes a pick-up bar short and cuts an overfull bar at its bar line', () => {
    const bars = [masterBar(0, { anacrusis: true }), masterBar(1)];
    const s = song([guitar([
      [beat(3 * Q, [note(55)])],
      [beat(0, [note(57)], 'half'), beat(2 * Q, [note(59)], 'half'), beat(4 * Q, [note(60)])],
    ])], bars);
    const { chart, tabWarnings } = chartOf(s);
    expect(chart.notes.map((n) => [n.tick, n.midi])).toEqual([[0, 67], [480, 69], [1440, 71]]);
    expect(tabWarnings).toContain('overfull bars cut at the bar line (1)');
  });

  it('ft_1_58.AC8 forgives bytes after the last bar and says so', () => {
    const s = song([guitar([[beat(0, [note(60)], 'whole')]])], [masterBar(0)]);
    const parse = (bytes: Uint8Array) => {
      if (bytes.length > 10) throw new Error('Cannot read this Guitar Pro 4 (.gp4) file (byte 10): 4 bytes follow the last bar, so the file was not read as written.');
      return s;
    };
    const read = readGuitarPro(new Uint8Array(14), parse);
    expect(read).toEqual({ ok: true, song: s, warnings: ['4 bytes after the last bar left out'] });
    expect(readGuitarPro(new Uint8Array(3), () => { throw new Error('the file is not a tab'); })).toEqual({ ok: false, reason: 'the file is not a tab' });
  });

  it('ft_1_58.AC8 decompresses a Guitar Pro 6 container cut short, the missing tail as zeros', () => {
    // header, declared length 8; literal chunk "BCF" (flag 0, count 3 reversed = 11), then the stream ends
    const bits = '0' + '11' + [...'BCF'].map((c) => c.charCodeAt(0).toString(2).padStart(8, '0')).join('');
    const bytes = [...'BCFZ'].map((c) => c.charCodeAt(0));
    bytes.push(8, 0, 0, 0);
    const padded = bits.padEnd(Math.ceil(bits.length / 8) * 8, '0');
    for (let i = 0; i < padded.length; i += 8) bytes.push(parseInt(padded.slice(i, i + 8), 2));
    const out = decompressBcfzLenient(new Uint8Array(bytes));
    expect([...out]).toEqual([66, 67, 70, 0, 0, 0, 0, 0]);
  });

  it('knows a Guitar Pro file by its extension', () => {
    expect(['a.gp', 'b.GPX', 'c.gp3', 'd.gp4', 'e.gp5'].every(isGuitarProFile)).toBe(true);
    expect(isGuitarProFile('f.musicxml')).toBe(false);
  });

  it('ft_1_58.AC8 surveys a folder of tabs: each part tried as a piece, and the tabs it cannot read', () => {
    const s = song([guitar([[beat(0, [note(60)], 'whole')]])], [masterBar(0)]);
    const row = surveyTab('a.gp5', musicXmlToChart(guitarProToMusicXml(s).xml, 'a'));
    expect(row.parts).toEqual(['p1s1 Solo guitar (stringed, written an octave above its sound) 1 notes ✓']);
    const report = surveyReport([row, surveyTab('b.gp4', { ok: false, reason: 'not a tab' })]);
    expect(report).toContain('1 of 2 tabs read; 1 notes.');
    expect(report).toContain('not read: not a tab');
  });

  it('ft_1_58.AC8 reads the eighth-note triplet feel as swing when most bars have it', () => {
    const tab = (feels: (MasterBar['tripletFeel'])[]) => song([], feels.map((tripletFeel, i) => masterBar(i, { tripletFeel })));
    expect(swingOf(tab(['triplet8th', 'triplet8th']))).toEqual({ swing: true });
    expect(swingOf(tab([null, null]))).toEqual({ swing: false });
    expect(swingOf(tab(['triplet8th', 'triplet8th', null]))).toEqual({ swing: true, warning: 'the triplet feel of 2 of 3 bars played in every bar' });
    expect(swingOf(tab(['triplet8th', null, 'triplet16th']))).toEqual({ swing: false, warning: 'the triplet feel of 1 of 3 bars played even; a feel other than eighth triplets played even (1 bars)' });
  });

  it('ft_1_58.AC8 marks a swung tab as a swing piece, and keeps a swung 6/8 tab even', () => {
    const tab = (num: number, den: number) => song([guitar([[beat(0, [note(60)], 'eighth'), beat(Q / 2, [note(62)], 'eighth')]])],
      [masterBar(0, { tripletFeel: 'triplet8th', timeSignature: { numerator: num, denominator: den }, durationTicks: Q })]);
    const swung = guitarProToChart(new Uint8Array(1), 'a', () => tab(1, 4));
    expect(swung.ok && swung.chart.swing).toBe(true);
    const even = guitarProToChart(new Uint8Array(1), 'b', () => tab(3, 8));
    expect(even.ok && [even.chart.swing, even.warnings.includes('the triplet feel played even: swing is played in x/4 and 2/2 only')]).toEqual([undefined, true]);
    expect(guitarProToChart(new Uint8Array(1), 'c', () => { throw new Error('bad'); })).toEqual({ ok: false, reason: 'not a readable Guitar Pro file: bad' });
  });

  it('ft_1_58.AC8 writes triplets, grace notes after the silence before their beat, and a second voice', () => {
    const triplet = { value: 'eighth' as const, dots: 0, tuplet: { num: 3, den: 2 } };
    const third = Q / 3;
    const melody = [
      beat(Q, [note(55)], 'eighth', { durationTicks: 0, grace: 'beforeBeat' }), beat(Q, [note(57)]),
      beat(2 * Q, [note(59)], 'eighth', { durationTicks: third, rhythm: triplet }), beat(2 * Q + third, [note(60)], 'eighth', { durationTicks: third, rhythm: triplet }),
      beat(2 * Q + 2 * third, [note(62)], 'eighth', { durationTicks: third, rhythm: triplet }),
    ];
    const bass = [beat(0, [note(40)], 'half')];
    const track = guitar([melody]);
    track.bars[0]!.voices.push({ beats: bass });
    const { chart } = chartOf(song([track], [masterBar(0, { keySignature: { accidentals: -1, mode: 'major' } })]));
    expect(chart.notes.filter((n) => n.voice === 1).map((n) => [n.tick, n.midi])).toEqual([[480, 69], [960, 71], [1120, 72], [1280, 74]]);
    expect(chart.notes.filter((n) => n.voice === 2).map((n) => [n.tick, n.dur, n.midi])).toEqual([[0, 960, 52]]);
    expect(chart.graces).toHaveLength(1);
    expect(chart.graces![0]).toMatchObject({ tick: 480, pitch: { midi: 67 } });
  });

  it('ft_1_58.AC8 spells a key of the tab by its letter there and the others by the key side', () => {
    const notes = [70, 71, 66].map((m, i) => beat(i * Q, [note(m - 12)]));
    const { chart } = chartOf(song([guitar([notes])], [masterBar(0, { keySignature: { accidentals: -7, mode: 'major' } })]));
    expect(chart.notes.map((n) => `${n.spelling.step}${n.spelling.alter}${n.spelling.octave}`)).toEqual(['B-14', 'C-15', 'G-14']);
  });

  it('ft_1_58.AC8 decompresses a back-reference, and retries a short container through it', () => {
    const lit = [...'ABC'].map((c) => c.charCodeAt(0).toString(2).padStart(8, '0')).join('');
    const bits = '0' + '11' + lit + '1' + '0010' + '11' + '11';
    const padded = bits.padEnd(Math.ceil(bits.length / 8) * 8, '0');
    const bytes = [...'BCFZ'].map((c) => c.charCodeAt(0));
    bytes.push(6, 0, 0, 0);
    for (let i = 0; i < padded.length; i += 8) bytes.push(parseInt(padded.slice(i, i + 8), 2));
    const data = new Uint8Array(bytes);
    expect(String.fromCharCode(...decompressBcfzLenient(data))).toBe('ABCABC');
    const s = song([], [masterBar(0)]);
    const parse = (b: Uint8Array) => {
      if (b[0] === 66 && b[3] === 90) throw new Error('the compressed data ends at byte 20, before the declared length was produced.');
      return s;
    };
    expect(readGuitarPro(data, parse)).toEqual({ ok: true, song: s, warnings: ['the Guitar Pro 6 container ends early: the missing padding read as zeros'] });
    expect(readGuitarPro(data, () => { throw new Error('the compressed data ends at byte 20'); })).toEqual({ ok: false, reason: 'the compressed data ends at byte 20' });
  });

  it('ft_1_58.AC8 first and second endings are played as the tab plays them, each bar under the bracket named or only the first', () => {
    const played = (endings: number[][]) => {
      const bars = endings.map((alternateEndings, i) => masterBar(i, { alternateEndings, ...(i === 2 ? { repeatEnd: { playCount: 2 } } : {}) }));
      const s = song([guitar(endings.map((_, i) => [beat(0, [note(60 + i)], 'whole')]))], bars);
      const { chart } = chartOf(s);
      return playedRanges(chart).flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i + 1)).join(' ');
    };
    expect(played([[], [1], [1], [2], [2], []])).toBe('1 2 3 1 4 5 6');
    expect(played([[], [1], [], [2], [], []])).toBe('1 2 3 1 4 5 6');
  });

  it('ft_1_58.AC8 writes marks, changes and every guitar effect it leaves out, and a pitched track at its pitch', () => {
    const bars = [
      masterBar(0, { repeatStart: true, tripletFeel: 'triplet16th' }),
      masterBar(1, { keySignature: { accidentals: 2, mode: 'minor' }, timeSignature: { numerator: 3, denominator: 4 }, durationTicks: 3 * Q, repeatEnd: { playCount: 3 }, alternateEndings: [1], jumps: ['daCapo'] }),
    ];
    const gtr = guitar([
      [
        beat(0, [note(60, { harmonic: { type: 'natural', fret: 12 }, trill: { fret: 2, speed: null }, vibrato: 'slight' })], 'quarter', { tremoloPicking: 'eighth', whammy: [{ offset: 0, semitones: -1 }] }),
        beat(Q, [note(62)], 'quarter', { grace: 'onBeat', durationTicks: Q / 4 }),
        beat(Q, [], 'quarter', { rhythm: { value: 'quarter', dots: 1, tuplet: null }, durationTicks: Q + Q / 2 }),
        beat(2 * Q, [note(64)], 'quarter'),
        beat(Math.round(2.5 * Q), [note(65)], 'half'),
      ],
      [],
    ], { program: null });
    const piano: PitchedTrack = { kind: 'pitched', index: 1, name: '', shortName: '', program: 0, lyrics: [], bars: [{ voices: [{ beats: [] }, { beats: [{ ...beat(0, [], 'half'), notes: [{ tie: { fromPrevious: false, toNext: false }, dynamic: 'mf', ghost: false, accent: null, staccato: false, midi: 72 }] }] }] }, { voices: [] }] };
    const s = { ...song([gtr, piano], bars), tempoChanges: [{ masterBar: 0, offsetTick: 0, bpm: 92, rampToNext: false }, { masterBar: 1, offsetTick: 0, bpm: 100, rampToNext: false }] };
    s.info = { ...s.info, title: '' };
    const { xml, warnings } = guitarProToMusicXml(s);
    expect(xml).toContain('<repeat direction="forward"/>');
    expect(xml).toContain('<repeat direction="backward"/>');
    expect(xml).toContain('<fifths>2</fifths><mode>minor</mode>');
    expect(xml).toContain('<beats>3</beats>');
    expect(xml).toContain('<sound tempo="100"/>');
    expect(xml).toContain('<rest measure="yes"/>');
    expect(xml).toContain('<grace/>');
    expect(xml).toContain('<dot/>');
    expect(xml).toContain('<part-name>track 2 (pitched)</part-name>');
    expect(warnings).toEqual(expect.arrayContaining([
      'tremolo picking played as one note (1)', 'whammy bar left out (1)', 'harmonics played as the fretted note (1)', 'trills played as the main note (1)',
      'vibrato left out (1)', 'overlapping beats in a voice left out (1)', 'overfull bars cut at the bar line (1)',
      'D.C., D.S., coda and fine marks left out (2)', 'repeats played more than twice read as played twice (2)',
    ]));
    expect(swingOf(s)).toEqual({ swing: false, warning: 'a feel other than eighth triplets played even (1 bars)' });
    expect(soundsOctaveLower(gtr)).toBe(true);
    expect(soundsOctaveLower({ ...gtr, tuning: [76, 69, 62, 55] })).toBe(false);
    const { chart } = chartOf(s);
    expect(chart.notes.filter((n) => n.track === 'p2s1').map((n) => n.midi)).toEqual([72]);
  });

  it('ft_1_58.AC8 surveys a tab of two hands, and names a part that does not write', () => {
    const bass = guitar([[beat(0, [note(28)], 'whole')]], { index: 1, name: 'Bass', program: 33, tuning: [43, 38, 33, 28] });
    const row = surveyTab('two.gp5', musicXmlToChart(guitarProToMusicXml(song([guitar([[beat(0, [note(60)], 'whole')]]), bass], [masterBar(0)])).xml, 'two'));
    expect(row.parts.map((p) => p.endsWith('✓'))).toEqual([true, true]);
    const seven = song([guitar([[beat(0, [note(60)], 'whole'), ...[4, 5, 6].map((k) => beat(k * Q, [note(62)]))]])], [masterBar(0, { timeSignature: { numerator: 7, denominator: 4 }, durationTicks: 7 * Q })]);
    const refused = surveyTab('seven.gp5', musicXmlToChart(guitarProToMusicXml(seven).xml, 'seven'));
    expect(refused.parts[0]).toMatch(/✗ /);
  });

  it('core_09.AC81 keeps a tab\'s run of five sixteenths and a triplet of a quarter and an eighth as tuplets the writer writes', () => {
    const five = { value: '16th' as const, dots: 0, tuplet: { num: 5, den: 4 } };
    const run = [0, 1, 2, 3, 4].map((k) => beat((k * Q * 4) / 20, [note(60 + k)], '16th', { durationTicks: (Q * 4) / 20, rhythm: five }));
    const tri = { value: 'quarter' as const, dots: 0, tuplet: { num: 3, den: 2 } };
    const mixed = [beat(Q, [note(67)], 'quarter', { durationTicks: (2 * Q) / 3, rhythm: tri }), beat(Q + (2 * Q) / 3, [note(69)], 'eighth', { durationTicks: Q / 3, rhythm: { ...tri, value: 'eighth' } })];
    const { chart } = chartOf(song([guitar([[...run, ...mixed]])], [masterBar(0, { timeSignature: { numerator: 2, denominator: 4 }, durationTicks: 2 * Q })]));
    expect(chart.tuplets?.map((t) => [t.startTick, t.endTick, t.actual, t.normal])).toEqual([[0, 384, 5, 4], [480, 800, 3, 2]]);
  });
});
