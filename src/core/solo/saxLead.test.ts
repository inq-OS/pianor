import { describe, expect, it, vi } from 'vitest';
import progressionsJson from '../../../content/backing/progressions.json';
import raw from '../../../content/solo/jazz-cells.json';
import { stepTempo, trackFrom } from '../backing/edit';
import { roundOf, type BackingTune, type LeadNote } from '../backing/round';
import { loadProgressions, playedBars, type BackingTrack } from '../backing/track';
import { Random } from '../random';
import { loadCells } from './cells';
import { SAX_RANGE, SaxLead, canSolo, oneAtATime, soloChords, speak } from './saxLead';
import { makeSolo, rhythmOf } from './solo';

// watched, to see which phrase of a chorus is its riff
vi.mock(import('./solo'), async (original) => {
  const real = await original();
  return { ...real, makeSolo: vi.fn(real.makeSolo) };
});

const PROGRESSIONS = loadProgressions(progressionsJson);
const cells = loadCells(raw);
const swinging = (id: string): BackingTrack => ({ ...trackFrom(PROGRESSIONS.find((p) => p.id === id)!), swing: true });
const minor = swinging('minor-swing');
/** The notes of `bars` bars, with their times from the start of the play. */
function played(lead: SaxLead, track: BackingTrack, bars: number, from = 0, place = 0): LeadNote[] {
  const round = roundOf(track, null, lead);
  return Array.from({ length: bars }, (_, i) => lead.notesAt(from + i, (place + i) % round.bars, round).map((n) => ({ ...n, startMs: n.startMs + i * round.barMs, endMs: n.endMs + i * round.barMs }))).flat();
}

describe('the saxophone over a backing track (ft_1_81 slice 7)', () => {
  it('ft_1_81.AC20 plays only over swing in four', () => {
    expect(canSolo(minor)).toBe(true);
    expect(canSolo({ ...minor, swing: false })).toBe(false);
    expect(canSolo({ ...minor, meter: { num: 3, den: 4 } })).toBe(false);
    expect(played(new SaxLead(cells, 'a'), { ...minor, swing: false }, 4)).toEqual([]);
  });

  it('hears a dominant that leads to a minor chord as a dark one, and equal chords as one', () => {
    const chords = soloChords(minor);
    expect(chords[0]).toMatchObject({ tick: 0, ticks: 2 * 1920, colour: 'm6' });
    // V7 goes home to i6
    expect(chords.find((c) => c.tick === 4 * 1920)).toMatchObject({ colour: 'dark' });
    expect(chords.reduce((sum, c) => sum + c.ticks, 0)).toBe(16 * 1920);
  });

  it('ft_1_81.AC20 over every progression, in any key, round after round, plays one note at a time in the range of a tenor and never falls silent for long', () => {
    for (const p of PROGRESSIONS.filter((one) => one.feel === undefined)) for (const fifths of [-5, 0, 4]) {
      const track = { ...swinging(p.id), fifths };
      if (!canSolo(track)) continue;
      const notes = played(new SaxLead(cells, `${p.id}${fifths}`), track, 32);
      const barMs = roundOf(track).barMs;
      expect(notes.length, p.id).toBeGreaterThan(60);
      notes.forEach((n, i) => {
        expect(n.midi >= SAX_RANGE.low && n.midi <= SAX_RANGE.high, `${p.id}: ${n.midi}`).toBe(true);
        expect(n.endMs).toBeGreaterThan(n.startMs);
        const next = notes[i + 1];
        if (!next) return;
        expect(n.endMs, `${p.id} note ${i}`).toBeLessThanOrEqual(next.startMs + 1);
        expect(next.startMs - n.endMs, `${p.id} after note ${i}`).toBeLessThan(4 * barMs);
        // joined notes know of each other
        expect(n.blown?.intoMs !== undefined).toBe(next.blown?.from !== undefined);
        if (next.blown?.from !== undefined) expect(next.blown.from).toBe(n.midi);
      });
    }
  });

  it('ft_1_81.AC20 goes on with whole phrases when the chords change or a section is opened, and keeps its line through a change of tempo', () => {
    const lead = new SaxLead(cells, 'b');
    const other = { ...minor, fifths: 2 };
    const before = played(lead, minor, 3);
    const slower = played(lead, { ...minor, bpm: stepTempo(minor.bpm, -1) }, 2, 3, 3);
    expect(played(new SaxLead(cells, 'b'), minor, 5).slice(before.length).map((n) => n.midi)).toEqual(slower.map((n) => n.midi));
    const after = played(lead, other, 8, 5, 5);
    expect(after.length).toBeGreaterThan(10);
    expect(after[0]!.blown?.from).toBeUndefined();
  });

  it('ft_1_81.AC20 plays a song\'s tune first and makes up the next round, and an octave lower where the tune lies too high', () => {
    const track: BackingTrack = { ...minor, sections: [{ name: 'A', bars: 'i | iv | V7 | i' }] };
    const tune: BackingTune = { key: track, notes: [76, 79, 81, 79].map((midi, i) => ({ tick: i * 1920, end: i * 1920 + 1920, midi })) };
    const lead = new SaxLead(cells, 'c', tune);
    expect(playedBars(track)).toHaveLength(4);
    expect(played(lead, track, 4).map((n) => n.midi)).toEqual([64, 67, 69, 67]);
    const own = played(lead, track, 16, 4);
    expect(own.length).toBeGreaterThan(20);
    expect(played(lead, track, 4, 20).map((n) => n.midi)).toEqual([64, 67, 69, 67]);
  });

  it('ft_1_81.AC20 never sounds two notes at once, broken into by other chords, by the tune or at the end of a chorus', () => {
    const tune: BackingTune = { key: minor, notes: Array.from({ length: 32 }, (_, i) => ({ tick: i * 960, end: i * 960 + 1400, midi: i % 2 ? 60 : 70 })) };
    for (let seed = 0; seed < 150; seed++) {
      const lead = new SaxLead(cells, `s${seed}`, seed % 3 === 0 ? tune : null);
      const { barMs } = roundOf(minor);
      const cut = 3 + (seed % 11);
      const notes = played(lead, minor, cut);
      if (seed % 3 === 1) lead.tune = tune;
      if (seed % 3 === 2) lead.tune = null;
      const changed = seed % 2 ? { ...minor, fifths: 3 } : minor;
      notes.push(...played(lead, changed, 40, cut, cut).map((n) => ({ ...n, startMs: n.startMs + cut * barMs, endMs: n.endMs + cut * barMs })));
      notes.forEach((n, i) => { if (notes[i + 1]) expect(n.endMs, `seed ${seed} note ${i}`).toBeLessThanOrEqual(notes[i + 1]!.startMs + 1); });
    }
  });

  it('ft_1_81.AC20 leaves the song\'s tune at the next bar when it is switched off', () => {
    const tune: BackingTune = { key: minor, notes: Array.from({ length: 16 }, (_, i) => ({ tick: i * 1920, end: i * 1920 + 1920, midi: 60 })) };
    const lead = new SaxLead(cells, 'off', tune);
    expect(new Set(played(lead, minor, 4).map((n) => n.midi))).toEqual(new Set([60]));
    lead.tune = null;
    expect(new Set(played(lead, minor, 8, 4, 4).map((n) => n.midi)).size).toBeGreaterThan(3);
  });

  it('ft_1_81.AC20 opens no chorus with the riff rhythm of one of the four before', () => {
    vi.mocked(makeSolo).mockClear();
    played(new SaxLead(cells, 'riffs'), minor, 40 * 16);
    const riffs = vi.mocked(makeSolo).mock.results.flatMap((r) => (r.type === 'return' ? r.value : [])).filter((p) => p.idea === 'riff').map((p) => rhythmOf(p.notes));
    expect(riffs.length).toBeGreaterThan(20);
    riffs.forEach((rhythm, i) => { expect(riffs.slice(Math.max(0, i - 4), i), `riff ${i}`).not.toContain(rhythm); });
  });

  it('makes a very long form up in parts, chords and all, without a hole where they meet', () => {
    const long: BackingTrack = { ...minor, sections: [{ name: 'A', bars: Array.from({ length: 25 }, () => 'i | iv | V7 | i').join(' | ') }] };
    const bars = playedBars(long).length;
    expect(bars).toBe(100);
    const notes = played(new SaxLead(cells, 'long'), long, bars);
    const { barMs } = roundOf(long);
    for (let b = 0; b < bars; b += 4) expect(notes.some((n) => n.startMs >= b * barMs && n.startMs < (b + 4) * barMs), `bars ${b}`).toBe(true);
  });

  it('lets a held note of a written line give way to the next one', () => {
    expect(oneAtATime([{ tick: 0, dur: 960, midi: 60 }, { tick: 480, dur: 480, midi: 72 }]).map((n) => n.dur)).toEqual([480, 480]);
  });

  it('swings its eighths and leaves triplets even', () => {
    const spoken = speak([{ tick: 0, dur: 240, midi: 60 }, { tick: 240, dur: 240, midi: 62 }, { tick: 480, dur: 160, midi: 63 }, { tick: 640, dur: 160, midi: 65 }, { tick: 800, dur: 160, midi: 63 }], new Random('x'));
    expect(spoken.map((n) => n.start)).toEqual([0, 320, 480, 640, 800]);
  });
});
