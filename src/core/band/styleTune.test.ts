import { describe, expect, it } from 'vitest';
import tunesJson from '../../../content/styles/tunes.json';
import { FIGURES } from '../backing/figures';
import { parseBars, playedBars } from '../backing/track';
import { pulsesPerBar } from '../chart/time';
import { VOICE_SAMPLES } from '../sound/sceneVoices';
import type { MeetingTune } from './meeting';
import { canAlone, canGround, canLead, parseStyleTunes, styleTune, trackOf } from './styleTune';

const tunes = parseStyleTunes(tunesJson), named = (id: string) => tunes.find((t) => t.id === id)!;
const how = { level: 1 };
const rumba = styleTune(named('traveler-rumba'), { lead: { character: 'traveller', instrument: 'nylon' } }, how)!;
const musette = styleTune(named('plaza-musette'), { lead: { character: 'accordionist', instrument: 'accordion' }, ground: { character: 'traveller', instrument: 'nylon' } }, how)!;
const lasts = (t: MeetingTune) => t.stretches.reduce((sum, s) => sum + s.seconds, 0);
/** Every note of one player with its time from the beginning. */
const notesOf = (t: MeetingTune, who: string) => {
  let from = 0;
  return t.stretches.flatMap(({ seconds, plays }) => { const at = from; from += seconds; return plays.filter((p) => p.character === who).flatMap((p) => p.notes.map((n) => ({ ...n, at: n.at + at }))); });
};

describe('a tune in a style on the island (ft_1_94 rule 9)', () => {
  it('ft_1_94.AC6 every part of every tune fills its bars, and its form names parts it has', () => {
    for (const { id, style, parts, form } of tunes) {
      const beats = pulsesPerBar(FIGURES[style].meter);
      for (const [name, { bars, notes }] of Object.entries(parts)) {
        const length = parseBars(bars, beats)!.length * beats;
        notes.forEach((n, i) => expect(n.at + n.len, `${id} ${name} ${i}`).toBeLessThanOrEqual((notes[i + 1]?.at ?? length) + 0.001));
      }
      for (const name of form) expect(Object.keys(parts), id).toContain(name);
    }
  });

  it('ft_1_94.AC6 each lasts a minute and a half to three, in stretches somebody can leave after', () => {
    for (const tune of [rumba, musette]) {
      expect(lasts(tune)).toBeGreaterThan(90);
      expect(lasts(tune)).toBeLessThan(180);
      for (const s of tune.stretches) expect(s.seconds).toBeLessThan(10);
    }
  });

  it('ft_1_94.AC6 the tune is heard whole in the order of its form', () => {
    for (const [tune, made, who] of [[named('traveler-rumba'), rumba, 'traveller'], [named('plaza-musette'), musette, 'accordionist']] as const) {
      const quarter = 60 / tune.bpm, starts = playedBars(trackOf(tune)), beats = FIGURES[tune.style].meter.num;
      const heard = notesOf(made, who);
      tune.form.forEach((part, turn) => {
        const from = starts.findIndex((b) => b.turn === turn) * beats;
        for (const n of tune.parts[part]!.notes) expect(heard.some((h) => h.midi === n.midi && Math.abs(h.at - (from + n.at) * quarter) < 0.02), `${tune.id} ${part} ${n.at}`).toBe(true);
      });
    }
  });

  it('ft_1_94.AC6 every note lies where its instrument sounds like itself, and a hand has the strings for it', () => {
    for (const { plays } of [...rumba.stretches, ...musette.stretches]) for (const { instrument, notes } of plays) for (const n of notes) {
      expect(n.midi).toBeGreaterThanOrEqual(VOICE_SAMPLES[instrument][0] - 5);
      expect(n.midi).toBeLessThanOrEqual(VOICE_SAMPLES[instrument].at(-1)! + 5);
      expect(n.length).toBeGreaterThan(0);
      expect(n.level).toBeGreaterThan(0);
      expect(n.level).toBeLessThanOrEqual(0.7);
    }
    const all = notesOf(rumba, 'traveller');
    for (const n of all) expect(all.filter((m) => Math.abs(m.at - n.at) < 0.03).length).toBeLessThanOrEqual(6);
  });

  it('ft_1_94.AC6 one alone keeps the rhythm under the tune with the thumb, and with the whole hand between', () => {
    const all = notesOf(rumba, 'traveller'), bar = (4 * 60) / named('traveler-rumba').bpm;
    for (let i = 0; i < 76; i++) expect(all.some((n) => n.midi <= 55 && Math.abs(n.at - i * bar) < 0.03), `bar ${i}`).toBe(true);
    const inBar = (i: number) => all.filter((n) => n.at >= i * bar && n.at < (i + 1) * bar).length;
    expect(inBar(0)).toBeGreaterThan(20);
    expect(inBar(5)).toBeLessThan(18);
    // where the tune holds one long note the soft strings keep moving, never above it
    const held = all.filter((n) => n.at >= 7 * bar - 0.02 && n.at < 7.5 * bar - 0.02);
    expect(held.filter((n) => n.midi > 51 - 2 && n.level < 0.3).length).toBeGreaterThanOrEqual(4);
    expect(Math.max(...held.map((n) => n.midi))).toBe(64);
    expect(rumba).toMatchObject({ own: true, leads: 'traveller', who: ['traveller'] });
    expect(musette).toMatchObject({ leads: 'accordionist', who: ['accordionist', 'traveller'] });
  });

  it('ft_1_94.AC6 a hand alone never holds a low fret under a high note, and a blown tune ends on the last chord', () => {
    const all = notesOf(rumba, 'traveller');
    for (const high of all.filter((n) => n.midi >= 70)) for (const low of all.filter((n) => n.midi < 56 && n.level > 0.3 && Math.abs(n.at - high.at) < 0.03)) expect([40, 45, 50, 55], `${high.at}`).toContain(low.midi);
    // three strings lie below the open G, and no hand plays two notes on one
    for (const guitar of [all, notesOf(musette, 'traveller')]) for (const n of guitar) expect(guitar.filter((m) => m.midi < 55 && m.at >= n.at && m.at < n.at + 0.06).length, `${n.at}`).toBeLessThanOrEqual(3);
    expect(musette.stretches.at(-1)!.plays.map((p) => p.character)).toEqual(['accordionist', 'traveller']);
  });

  it('ft_1_94.AC6 it says who can play what, and is not played by who cannot', () => {
    expect([canLead(named('plaza-musette'), 'accordion'), canLead(named('plaza-musette'), 'trumpet') && canLead(named('plaza-musette'), 'saxophone')]).toEqual([true, true]);
    expect([canGround('nylon'), canGround('harp'), canGround('accordion')]).toEqual([true, true, false]);
    expect([canAlone(named('traveler-rumba'), 'nylon'), canAlone(named('plaza-musette'), 'accordion')]).toEqual([true, false]);
    expect(styleTune(named('plaza-musette'), { lead: { character: 'accordionist', instrument: 'accordion' } }, how)).toBeNull();
    expect(styleTune(named('plaza-musette'), { lead: { character: 'fiddler', instrument: 'fiddle' }, ground: { character: 'accordionist', instrument: 'accordion' } }, how)).toBeNull();
  });

  it('ft_1_94.AC6 it is the same each time, and as loud as it is asked to be', () => {
    const again = (level: number) => styleTune(named('traveler-rumba'), { lead: { character: 'traveller', instrument: 'nylon' } }, { level })!;
    expect(again(1)).toEqual(rumba);
    const loudest = (t: MeetingTune) => Math.max(...notesOf(t, 'traveller').map((n) => n.level));
    expect(loudest(again(0.5))).toBeCloseTo(loudest(rumba) / 2, 5);
  });
});
