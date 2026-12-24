import { describe, expect, it } from 'vitest';
import progressionsJson from '../../../content/backing/progressions.json';
import raw from '../../../content/solo/jazz-cells.json';
import { setTempo, trackFrom } from '../backing/edit';
import { roundOf, type BackingTune, type LeadNote } from '../backing/round';
import { loadProgressions, playedBars, type BackingTrack } from '../backing/track';
import { Random } from '../random';
import { loadCells } from './cells';
import { SAX_RANGE, SaxLead, canSolo, soloChords, speak } from './saxLead';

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
  it('ft_1_81.AC16 plays only over swing in four', () => {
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

  it('ft_1_81.AC16 over every progression, in any key, round after round, plays one note at a time in the range of a tenor and never falls silent for long', () => {
    for (const p of PROGRESSIONS) for (const fifths of [-5, 0, 4]) {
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

  it('ft_1_81.AC16 goes on with whole phrases when the chords change or a section is opened, and keeps its line through a change of tempo', () => {
    const lead = new SaxLead(cells, 'b');
    const other = { ...minor, fifths: 2 };
    const before = played(lead, minor, 3);
    const slower = played(lead, setTempo(minor, -1), 2, 3, 3);
    expect(played(new SaxLead(cells, 'b'), minor, 5).slice(before.length).map((n) => n.midi)).toEqual(slower.map((n) => n.midi));
    const after = played(lead, other, 8, 5, 5);
    expect(after.length).toBeGreaterThan(10);
    expect(after[0]!.blown?.from).toBeUndefined();
  });

  it('ft_1_81.AC16 plays a song\'s tune first and makes up the next round, and an octave lower where the tune lies too high', () => {
    const track: BackingTrack = { ...minor, sections: [{ name: 'A', bars: 'i | iv | V7 | i' }] };
    const tune: BackingTune = { key: track, notes: [76, 79, 81, 79].map((midi, i) => ({ tick: i * 1920, end: i * 1920 + 1920, midi })) };
    const lead = new SaxLead(cells, 'c', tune);
    expect(playedBars(track)).toHaveLength(4);
    expect(played(lead, track, 4).map((n) => n.midi)).toEqual([64, 67, 69, 67]);
    const own = played(lead, track, 16, 4);
    expect(own.length).toBeGreaterThan(20);
    expect(played(lead, track, 4, 20).map((n) => n.midi)).toEqual([64, 67, 69, 67]);
  });

  it('swings its eighths and leaves triplets even', () => {
    const spoken = speak([{ tick: 0, dur: 240, midi: 60 }, { tick: 240, dur: 240, midi: 62 }, { tick: 480, dur: 160, midi: 63 }, { tick: 640, dur: 160, midi: 65 }, { tick: 800, dur: 160, midi: 63 }], new Random('x'));
    expect(spoken.map((n) => n.start)).toEqual([0, 320, 480, 640, 800]);
  });
});
