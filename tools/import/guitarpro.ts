/**
 * Guitar Pro files (`.gp3`, `.gp4`, `.gp5`, `.gpx`, `.gp`) as MusicXML for the game's reader (ft_1_58 slice 5a, d365): the
 * tab is parsed by `guitarpro-parser` (Apache-2.0), and each track with pitches becomes one part of one staff, so
 * `musicXmlToChart` and `chartToAbc` do the rest exactly as for any score, and `--rh`/`--lh` of `piece:import` choose the
 * track. Guitars and basses sound an octave below their written notes, so their notes are written an octave above what
 * they sound (the staff a guitarist reads). What the piano cannot play (bends, slides, hammer-ons, harmonics, muted
 * notes) is left out and counted in the warnings. Pure but for the parser it is given.
 *
 * The tabs are other people's work: everything read from them stays in `private/` (d365).
 */
import { parseGuitarPro, type Beat, type FrettedNote, type MasterBar, type PitchedNote, type Song, type Track } from 'guitarpro-parser';
import { SWING_METERS } from '../../src/core/chart/swing.ts';
import { musicXmlToChart, type MusicXmlResult } from '../../src/core/import/musicxml.ts';
import { keyAlters } from '../../src/core/chart/key.ts';
import { midiToSpelling, STEP_SEMITONES, STEPS, type Spelling } from '../../src/core/chart/pitch.ts';

/** guitarpro-parser's ticks a quarter note, kept as MusicXML divisions so no length is rounded. */
const DIVISIONS = 960;

/** The file extensions this reader takes. */
export const GUITAR_PRO_EXTENSIONS = ['.gp', '.gpx', '.gp3', '.gp4', '.gp5'] as const;

export function isGuitarProFile(path: string): boolean {
  const lower = path.toLowerCase();
  return GUITAR_PRO_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export type GuitarProParse = (bytes: Uint8Array) => Song;

/**
 * Decompress a BCFZ container (Guitar Pro 6) that stops before its declared length: Guitar Pro leaves the unused tail of
 * the last sector out of some files, so what is missing is padding and reads as zeros. The format: a flag bit, then a
 * copy of earlier output (word size, offset back, length, least significant bit first) or up to three literal bytes.
 */
export function decompressBcfzLenient(data: Uint8Array): Uint8Array {
  const length = new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(4, true);
  const out = new Uint8Array(length);
  const end = data.length * 8;
  let bit = 8 * 8;
  const bits = (count: number, reversed: boolean): number | null => {
    if (bit + count > end) return null;
    let value = 0;
    for (let i = 0; i < count; i++, bit++) {
      const b = (data[bit >>> 3]! >>> (7 - (bit & 7))) & 1;
      value = reversed ? value | (b << i) : (value << 1) | b;
    }
    return value;
  };
  let pos = 0;
  while (pos < length) {
    const flag = bits(1, false);
    if (flag === null) break;
    if (flag === 1) {
      const word = bits(4, false);
      const offset = word === null ? null : bits(word, true);
      const size = word === null ? null : bits(word, true);
      if (offset === null || size === null || offset === 0 || offset > pos) break;
      const count = Math.min(offset, size, length - pos);
      out.copyWithin(pos, pos - offset, pos - offset + count);
      pos += count;
    } else {
      const count = bits(2, true);
      if (count === null) break;
      for (let i = 0; i < count && pos < length; i++) {
        const byte = bits(8, false);
        if (byte === null) break;
        out[pos++] = byte;
      }
    }
  }
  return out;
}

export type GuitarProRead = { ok: true; song: Song; warnings: string[] } | { ok: false; reason: string };

/**
 * Parse a Guitar Pro file, forgiving two things Guitar Pro itself reads: bytes after the last bar of a GP3 to GP5 file,
 * and a GP6 container cut short in its padding. Each forgiveness is said in the warnings.
 */
export function readGuitarPro(bytes: Uint8Array, parse: GuitarProParse = parseGuitarPro): GuitarProRead {
  const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
  try {
    return { ok: true, song: parse(bytes), warnings: [] };
  } catch (first) {
    const text = message(first);
    const trailing = /(\d+) bytes follow the last bar/.exec(text);
    let retry: { bytes: Uint8Array; warning: string } | null = null;
    if (trailing) retry = { bytes: bytes.subarray(0, bytes.length - Number(trailing[1])), warning: `${trailing[1]} bytes after the last bar left out` };
    else if (text.includes('compressed data ends') && String.fromCharCode(...bytes.subarray(0, 4)) === 'BCFZ') {
      retry = { bytes: decompressBcfzLenient(bytes), warning: 'the Guitar Pro 6 container ends early: the missing padding read as zeros' };
    }
    if (!retry) return { ok: false, reason: text };
    try {
      return { ok: true, song: parse(retry.bytes), warnings: [retry.warning] };
    } catch (second) {
      return { ok: false, reason: message(second) };
    }
  }
}

/** Counts of what a track holds that the piano staff leaves out, by what the warning says. */
class Dropped {
  private readonly counts = new Map<string, number>();
  add(what: string, n = 1): void {
    this.counts.set(what, (this.counts.get(what) ?? 0) + n);
  }
  list(): string[] {
    return [...this.counts].map(([what, n]) => `${what} (${n})`);
  }
}

/** True for a guitar or bass: by its General MIDI program, or by an open string below G3 when it names none. */
export function soundsOctaveLower(track: Track): boolean {
  if (track.kind !== 'stringed') return false;
  if (track.program !== null) return track.program >= 24 && track.program <= 39;
  return Math.min(...track.tuning) < 55;
}

type PlayedNote = FrettedNote | PitchedNote;

function isFretted(note: PlayedNote): note is FrettedNote {
  return 'fret' in note;
}

/** The notes of a beat the piano plays, counting the guitar marks that are left out. */
function playedNotes(beat: Beat<PlayedNote>, dropped: Dropped): PlayedNote[] {
  if (beat.tremoloPicking) dropped.add('tremolo picking played as one note');
  if (beat.whammy) dropped.add('whammy bar left out');
  const kept: PlayedNote[] = [];
  for (const note of beat.notes) {
    if (isFretted(note)) {
      if (note.dead) {
        dropped.add('muted notes (x) left out');
        continue;
      }
      if (note.bend) dropped.add('bends played as the fretted note');
      if (note.slides.length > 0) dropped.add('slides left out');
      if (note.hopoToNext) dropped.add('hammer-ons and pull-offs played as struck notes');
      if (note.harmonic) dropped.add('harmonics played as the fretted note');
      if (note.trill) dropped.add('trills played as the main note');
      if (note.vibrato) dropped.add('vibrato left out');
    }
    kept.push(note);
  }
  return kept;
}

const TYPE_NAMES: Readonly<Record<string, string>> = {
  doubleWhole: 'breve', whole: 'whole', half: 'half', quarter: 'quarter', eighth: 'eighth',
  '16th': '16th', '32nd': '32nd', '64th': '64th', '128th': '128th', '256th': '256th',
};

/** A key of the tab's key by its letter there (B♭ in F major); any other with a sharp, or a flat in a flat key. */
function spell(midi: number, fifths: number): Spelling {
  const alters = keyAlters(fifths);
  const pc = midi % 12;
  const step = STEPS.find((s) => (((STEP_SEMITONES[s] + alters[s]) % 12) + 12) % 12 === pc);
  if (step === undefined) return midiToSpelling(midi, fifths < 0);
  return { step, alter: alters[step], octave: Math.floor((midi - STEP_SEMITONES[step] - alters[step]) / 12) - 1 };
}

const escapeXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

interface TrackPlan {
  track: Track;
  transpose: number;
}

/** One note, rest or grace note as MusicXML. */
function noteXml(beat: Beat<PlayedNote>, voice: number, pitch: { midi: number; fifths: number } | null, chord: boolean, tie: { start: boolean; stop: boolean }): string {
  const parts: string[] = ['<note>'];
  if (beat.grace) parts.push(beat.grace === 'beforeBeat' ? '<grace slash="yes"/>' : '<grace/>');
  if (chord) parts.push('<chord/>');
  if (pitch) {
    const s = spell(pitch.midi, pitch.fifths);
    parts.push(`<pitch><step>${s.step}</step>${s.alter !== 0 ? `<alter>${s.alter}</alter>` : ''}<octave>${s.octave}</octave></pitch>`);
  } else parts.push('<rest/>');
  if (!beat.grace) parts.push(`<duration>${beat.durationTicks}</duration>`);
  if (tie.stop) parts.push('<tie type="stop"/>');
  if (tie.start) parts.push('<tie type="start"/>');
  parts.push(`<voice>${voice}</voice>`, `<type>${TYPE_NAMES[beat.rhythm.value] ?? 'quarter'}</type>`);
  for (let d = 0; d < beat.rhythm.dots; d++) parts.push('<dot/>');
  const t = beat.rhythm.tuplet;
  if (t) parts.push(`<time-modification><actual-notes>${t.num}</actual-notes><normal-notes>${t.den}</normal-notes></time-modification>`);
  parts.push('</note>');
  return parts.join('');
}

/** The endings a bar's bracket names ("1", "2,3"), or none. */
const endingOf = (bar: MasterBar | undefined) => bar?.alternateEndings.join(',') ?? '';

/** The measure's own marks before its notes: divisions, key, meter, tempo and a repeat start. */
function measureHead(song: Song, m: number, partIndex: number, clef: 'G' | 'F'): string {
  const bar = song.masterBars[m]!;
  const before = m > 0 ? song.masterBars[m - 1]! : null;
  const attrs: string[] = [];
  if (m === 0) attrs.push(`<divisions>${DIVISIONS}</divisions>`);
  if (!before || before.keySignature.accidentals !== bar.keySignature.accidentals || before.keySignature.mode !== bar.keySignature.mode) {
    attrs.push(`<key><fifths>${bar.keySignature.accidentals}</fifths><mode>${bar.keySignature.mode}</mode></key>`);
  }
  if (!before || before.timeSignature.numerator !== bar.timeSignature.numerator || before.timeSignature.denominator !== bar.timeSignature.denominator) {
    attrs.push(`<time><beats>${bar.timeSignature.numerator}</beats><beat-type>${bar.timeSignature.denominator}</beat-type></time>`);
  }
  if (m === 0) attrs.push(`<clef><sign>${clef}</sign><line>${clef === 'G' ? 2 : 4}</line></clef>`);
  const out: string[] = [];
  const ending = endingOf(bar);
  // each bar under a bracket names it: the first of them starts it
  const bracket = ending !== '' && ending !== endingOf(before ?? undefined) ? `<ending number="${ending}" type="start"/>` : '';
  if (bar.repeatStart || bracket) out.push(`<barline location="left">${bracket}${bar.repeatStart ? '<repeat direction="forward"/>' : ''}</barline>`);
  if (attrs.length > 0) out.push(`<attributes>${attrs.join('')}</attributes>`);
  // tempo marks go in the first part only, at the start of their bar (a change inside a bar moves to its start)
  if (partIndex === 0) {
    for (const change of song.tempoChanges.filter((c) => c.masterBar === m)) {
      out.push(`<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${Math.round(change.bpm)}</per-minute></metronome></direction-type><sound tempo="${Math.round(change.bpm)}"/></direction>`);
    }
  }
  return out.join('');
}

/** The written notes of one voice in one bar, filled with rests where the voice is silent, as MusicXML. */
function voiceXml(beats: readonly Beat<PlayedNote>[], voice: number, bar: MasterBar, shift: number, plan: TrackPlan, dropped: Dropped): { xml: string; end: number } {
  const out: string[] = [];
  let cursor = 0;
  const length = bar.durationTicks - shift;
  const rest = (ticks: number) => `<note><rest/><duration>${ticks}</duration><voice>${voice}</voice></note>`;
  for (const whole of beats) {
    const start = whole.startTick - shift;
    // a voice that runs past its bar (an overfull bar in the tab) is cut at the bar line, as Guitar Pro plays it
    if (!whole.grace && (start >= length || start + whole.durationTicks > length)) dropped.add('overfull bars cut at the bar line');
    if (start >= length) break;
    const beat = !whole.grace && start + whole.durationTicks > length ? { ...whole, durationTicks: length - start } : whole;
    if (start < cursor) {
      if (!beat.grace) dropped.add('overlapping beats in a voice left out');
      continue;
    }
    // the silence before a beat comes before its grace notes, which lead into it
    if (start > cursor) {
      out.push(rest(start - cursor));
      cursor = start;
    }
    const notes = playedNotes(beat, dropped);
    if (notes.length === 0) {
      if (!beat.grace) out.push(noteXml(beat, voice, null, false, { start: false, stop: false }));
    } else {
      const ordered = [...notes].sort((a, b) => a.midi - b.midi);
      ordered.forEach((note, i) => {
        out.push(noteXml(beat, voice, { midi: note.midi + plan.transpose, fifths: bar.keySignature.accidentals }, i > 0, { start: note.tie.toNext, stop: note.tie.fromPrevious }));
      });
    }
    if (!beat.grace) cursor = start + beat.durationTicks;
  }
  return { xml: out.join(''), end: cursor };
}

/** One track as a MusicXML part of one staff. */
function partXml(song: Song, plan: TrackPlan, partIndex: number, dropped: Dropped): string {
  const midis = plan.track.bars.flatMap((b) => b.voices.flatMap((v) => v.beats.flatMap((beat) => beat.notes.map((n) => n.midi + plan.transpose))));
  const sorted = [...midis].sort((a, b) => a - b);
  const clef = sorted.length > 0 && sorted[Math.floor(sorted.length / 2)]! < 57 ? 'F' : 'G';
  const measures = song.masterBars.map((bar, m) => {
    const content = plan.track.bars[m] ?? { voices: [] };
    const voices = content.voices.map((v, i) => ({ beats: v.beats, n: i + 1 })).filter((v) => v.beats.length > 0);
    // a pick-up keeps its full length in the parser, its beats at the end: MusicXML wants it short
    const firstStart = Math.min(...voices.flatMap((v) => v.beats.filter((b) => !b.grace).map((b) => b.startTick)), bar.durationTicks);
    const shift = bar.anacrusis ? firstStart : 0;
    const length = bar.durationTicks - shift;
    const body: string[] = [measureHead(song, m, partIndex, clef)];
    if (voices.length === 0) body.push(`<note><rest measure="yes"/><duration>${length}</duration><voice>1</voice></note>`);
    voices.forEach((v, i) => {
      if (i > 0) body.push(`<backup><duration>${length}</duration></backup>`);
      const { xml, end: used } = voiceXml(v.beats, v.n, bar, shift, plan, dropped);
      body.push(xml);
      if (used < length) body.push(`<forward><duration>${length - used}</duration><voice>${v.n}</voice></forward>`);
    });
    if (bar.jumps.length > 0 || bar.targets.length > 0) dropped.add('D.C., D.S., coda and fine marks left out');
    if (bar.repeatEnd && bar.repeatEnd.playCount !== 2) dropped.add('repeats played more than twice read as played twice');
    // an older tab names only the first bar of a first ending, which runs to the repeat sign: the reader ends it there
    const ending = endingOf(bar);
    const over = ending !== '' && ending !== '1' && ending !== endingOf(song.masterBars[m + 1]) ? `<ending number="${ending}" type="stop"/>` : '';
    if (over || bar.repeatEnd) body.push(`<barline location="right">${over}${bar.repeatEnd ? '<repeat direction="backward"/>' : ''}</barline>`);
    return `<measure number="${m + 1}"${bar.anacrusis ? ' implicit="yes"' : ''}>${body.join('')}</measure>`;
  });
  return `<part id="P${partIndex + 1}">${measures.join('')}</part>`;
}

/** The name the part list gives a track, and how it is written. */
export function trackLabel(track: Track): string {
  const octave = soundsOctaveLower(track) ? ', written an octave above its sound' : '';
  return `${track.name || `track ${track.index + 1}`} (${track.kind}${octave})`;
}

/**
 * Whether the piece swings (ft_1_58 rule 5): Guitar Pro's eighth-note triplet feel is the game's swing. The chart swings
 * whole, so a tab that swings in only some bars swings throughout if most of its bars do, and a feel other than the eighth
 * triplet (sixteenths, dotted, Scottish) is played even; each is said.
 */
export function swingOf(song: Song): { swing: boolean; warning?: string } {
  const bars = song.masterBars.length;
  const swung = song.masterBars.filter((b) => b.tripletFeel === 'triplet8th').length;
  const other = song.masterBars.filter((b) => b.tripletFeel && b.tripletFeel !== 'triplet8th').length;
  const swing = swung * 2 > bars;
  const notes: string[] = [];
  if (swung > 0 && swung < bars) notes.push(swing ? `the triplet feel of ${swung} of ${bars} bars played in every bar` : `the triplet feel of ${swung} of ${bars} bars played even`);
  if (other > 0) notes.push(`a feel other than eighth triplets played even (${other} bars)`);
  return notes.length > 0 ? { swing, warning: notes.join('; ') } : { swing };
}

export interface GuitarProXml {
  xml: string;
  warnings: string[];
}

/** A parsed Guitar Pro song as a MusicXML score: one part for each track with pitches (drums left out). */
export function guitarProToMusicXml(song: Song): GuitarProXml {
  const plans: TrackPlan[] = song.tracks.filter((t) => t.kind !== 'percussion').map((track) => ({ track, transpose: soundsOctaveLower(track) ? 12 : 0 }));
  const warnings: string[] = [];
  if (plans.length < song.tracks.length) warnings.push(`drum tracks left out (${song.tracks.length - plans.length})`);
  const dropped = new Dropped();
  const partList = plans.map((p, i) => `<score-part id="P${i + 1}"><part-name>${escapeXml(trackLabel(p.track))}</part-name></score-part>`).join('');
  const parts = plans.map((p, i) => partXml(song, p, i, dropped));
  const title = song.info.title ? `<work><work-title>${escapeXml(song.info.title)}</work-title></work>` : '';
  const xml = `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0">${title}<part-list>${partList}</part-list>${parts.join('')}</score-partwise>`;
  return { xml, warnings: [...warnings, ...dropped.list()] };
}

/** A Guitar Pro file's bytes as a chart, as the game's reader reads its MusicXML, the tab's own warnings first. */
export function guitarProToChart(bytes: Uint8Array, id: string, parse: GuitarProParse = parseGuitarPro): MusicXmlResult {
  const tab = readGuitarPro(bytes, parse);
  if (!tab.ok) return { ok: false, reason: `not a readable Guitar Pro file: ${tab.reason}` };
  const score = guitarProToMusicXml(tab.song);
  const read = musicXmlToChart(score.xml, id);
  if (!read.ok) return read;
  const feel = swingOf(tab.song);
  const swingable = read.chart.meterMap.every((m) => SWING_METERS.includes(m.den));
  const warnings = [...tab.warnings, ...score.warnings, ...(feel.warning ? [feel.warning] : []), ...read.warnings];
  if (feel.swing && !swingable) warnings.push('the triplet feel played even: swing is played in x/4 and 2/2 only');
  return { ...read, chart: feel.swing && swingable ? { ...read.chart, swing: true } : read.chart, warnings };
}
