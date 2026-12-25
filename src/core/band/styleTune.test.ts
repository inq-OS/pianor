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
const bossa = styleTune(named('traveler-bossa'), { lead: { character: 'traveller', instrument: 'nylon' } }, how)!;
const labajalg = styleTune(named('knoll-labajalg'), { lead: { character: 'fisherman', instrument: 'harmonica' }, ground: { character: 'puuvaim', instrument: 'harp' } }, how)!;
const lasts = (t: MeetingTune) => t.stretches.reduce((sum, s) => sum + s.seconds, 0);
/** Every note of one player with its time from the beginning. */
const notesOf = (t: MeetingTune, who: string) => {
  let from = 0;
  return t.stretches.flatMap(({ seconds, plays }) => { const at = from; from += seconds; return plays.filter((p) => p.character === who).flatMap((p) => p.notes.map((n) => ({ ...n, at: n.at + at }))); });
};

describe('a tune in a style on the island (ft_1_94 rule 9)', () => {
  it('ft_1_94.AC6 every part of every tune fills its bars, and its form names parts it has', () => {
    for (const { id, style, parts, form } of tunes) {
      const { meter } = FIGURES[style], beats = pulsesPerBar(meter), quarters = (meter.num * 4) / meter.den;
      for (const [name, { bars, notes }] of Object.entries(parts)) {
        const length = parseBars(bars, beats)!.length * quarters;
        notes.forEach((n, i) => expect(n.at + n.len, `${id} ${name} ${i}`).toBeLessThanOrEqual((notes[i + 1]?.at ?? length) + 0.001));
      }
      for (const name of form) expect(Object.keys(parts), id).toContain(name);
    }
  });

  it('ft_1_94.AC6 each lasts a minute and a half to three, in stretches somebody can leave after', () => {
    for (const tune of [rumba, musette, bossa, labajalg]) {
      expect(lasts(tune)).toBeGreaterThan(90);
      expect(lasts(tune)).toBeLessThan(180);
      // the slow bossa's last bars ring out longer
      tune.stretches.forEach((s, i) => expect(s.seconds).toBeLessThan(tune === bossa && i === tune.stretches.length - 1 ? 13 : 10));
    }
  });

  it('ft_1_94.AC6 the tune is heard whole in the order of its form', () => {
    for (const [tune, made, who] of [[named('traveler-rumba'), rumba, 'traveller'], [named('plaza-musette'), musette, 'accordionist'], [named('traveler-bossa'), bossa, 'traveller'], [named('knoll-labajalg'), labajalg, 'fisherman']] as const) {
      const quarter = 60 / tune.bpm, starts = playedBars(trackOf(tune)), { num, den } = FIGURES[tune.style].meter, beats = (num * 4) / den;
      const heard = notesOf(made, who);
      tune.form.forEach((part, turn) => {
        const from = starts.findIndex((b) => b.turn === turn) * beats;
        for (const n of tune.parts[part]!.notes) expect(heard.some((h) => h.midi === n.midi && Math.abs(h.at - (from + n.at) * quarter) < 0.02), `${tune.id} ${part} ${n.at}`).toBe(true);
      });
    }
  });

  it('ft_1_94.AC6 every note lies where its instrument sounds like itself, and a hand has the strings for it', () => {
    for (const { plays } of [rumba, musette, bossa, labajalg].flatMap((t) => t.stretches)) for (const { instrument, notes } of plays) for (const n of notes) {
      expect(n.midi).toBeGreaterThanOrEqual(VOICE_SAMPLES[instrument][0] - 5);
      expect(n.midi).toBeLessThanOrEqual(VOICE_SAMPLES[instrument].at(-1)! + 5);
      expect(n.length).toBeGreaterThan(0);
      expect(n.level).toBeGreaterThan(0);
      expect(n.level).toBeLessThanOrEqual(0.7);
    }
    for (const all of [notesOf(rumba, 'traveller'), notesOf(bossa, 'traveller')]) for (const n of all) expect(all.filter((m) => Math.abs(m.at - n.at) < 0.03).length).toBeLessThanOrEqual(6);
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
    const all = notesOf(rumba, 'traveller'), slow = notesOf(bossa, 'traveller');
    for (const own of [all, slow]) for (const high of own.filter((n) => n.midi >= 70 && n.level > 0.3)) for (const low of own.filter((n) => n.midi < 56 && n.level > 0.3 && n.at < high.at + 0.03 && n.at + n.length > high.at + 0.03)) expect([40, 45, 50, 55], `${high.at}`).toContain(low.midi);
    // three strings lie below the open G, and no hand plays two notes on one
    for (const guitar of [all, slow, notesOf(musette, 'traveller')]) for (const n of guitar) expect(guitar.filter((m) => m.midi < 55 && m.at >= n.at && m.at < n.at + 0.06).length, `${n.at}`).toBeLessThanOrEqual(3);
    const [accordion, guitar] = musette.stretches.at(-1)!.plays;
    expect(accordion!.notes.at(-1)).toMatchObject({ midi: 76 });
    expect(accordion!.notes.at(-1)!.length).toBeGreaterThan(3);
    expect(guitar!.notes.filter((n) => n.length > 3).map((n) => n.midi % 12)).toEqual([4, 11, 4, 7, 11]);
    expect(rumba.stretches.at(-1)!.plays[0]!.notes.filter((n) => n.length > 3)).toHaveLength(5);
  });

  it('ft_1_94.AC6 a bossa for one guitar has its bass in every bar and soft strings beside the beat, never within two half steps of the tune', () => {
    const all = notesOf(bossa, 'traveller'), quarter = 60 / named('traveler-bossa').bpm, bar = 4 * quarter;
    for (let i = 0; i < 44; i++) expect(all.some((n) => n.midi <= 55 && Math.abs(n.at - i * bar) < 0.03), `bar ${i}`).toBe(true);
    const from = 4 * bar, soft = all.filter((n) => n.at > from && n.level < 0.3 && n.midi >= 52), tune = named('traveler-bossa').parts.A!.notes;
    expect(soft.filter((n) => Math.abs((n.at / quarter) % 1 - 0.5) < 0.1).length).toBeGreaterThan(20);
    for (const n of soft) for (const t of tune) if (from + t.at * quarter < n.at + 0.01 && from + (t.at + t.len) * quarter > n.at + 0.02) expect(t.midi - n.midi, `${n.at}`).toBeGreaterThanOrEqual(3);
  });

  it('ft_1_94.AC6 the other plays the style under the tune in every bar: a waltz has its bass on one and chords on two and three', () => {
    const guitar = notesOf(musette, 'traveller'), beat = 60 / named('plaza-musette').bpm;
    for (let i = 0; i < 84; i++) {
      const on = (b: number) => guitar.filter((n) => Math.abs(n.at - (i * 3 + b) * beat) < 0.08);
      expect(Math.min(...on(0).map((n) => n.midi)), `bar ${i}`).toBeLessThan(52);
      expect([on(1).length, on(2).length].every((k) => k >= 3), `bar ${i}`).toBe(true);
    }
  });

  it('ft_1_94.AC6 the soft strings stay under the tune, a phrase swells to its third bar, and no string is struck twice at once', () => {
    const all = notesOf(rumba, 'traveller'), quarter = 60 / named('traveler-rumba').bpm, bar = 4 * quarter;
    const tune = named('traveler-rumba').parts.A!.notes.map((n) => ({ midi: n.midi, from: 4 * bar + n.at * quarter, to: 4 * bar + (n.at + n.len) * quarter }));
    for (const soft of all.filter((n) => n.at > 4 * bar && n.at < 20 * bar - 0.1 && n.level < 0.3)) for (const n of tune.filter((t) => t.from < soft.at + 0.01 && t.to > soft.at + 0.02)) expect(n.midi - soft.midi, `${soft.at}`).toBeGreaterThanOrEqual(3);
    const mean = (t: MeetingTune, k: number) => { const own = notesOf(t, t.leads).filter((n) => Math.floor((n.at + 0.01) / (3 * 60 / 172)) % 4 === k && !n.slur); return own.reduce((sum, n) => sum + n.level, 0) / own.length; };
    expect(mean(musette, 2)).toBeGreaterThan(mean(musette, 0) * 1.05);
    for (const instrument of ['nylon', 'harp'] as const) for (const tuneOf of tunes) {
      const notes = notesOf(styleTune(tuneOf, { lead: { character: 'fiddler', instrument: 'fiddle' }, ground: { character: 'x', instrument } }, how)!, 'x');
      for (const n of notes) expect(notes.filter((m) => m !== n && m.midi === n.midi && Math.abs(m.at - n.at) < 0.04), `${tuneOf.id} ${instrument} ${n.at}`).toEqual([]);
    }
  });

  it('ft_1_94.AC6 it says who can play what, and is not played by who cannot', () => {
    expect([canLead(named('plaza-musette'), 'accordion'), canLead(named('plaza-musette'), 'trumpet') && canLead(named('plaza-musette'), 'saxophone')]).toEqual([true, true]);
    expect([canGround('nylon'), canGround('harp'), canGround('accordion')]).toEqual([true, true, false]);
    expect([canAlone(named('traveler-rumba'), 'nylon'), canAlone(named('traveler-bossa'), 'nylon'), canAlone(named('plaza-musette'), 'accordion'), canAlone(named('plaza-musette'), 'nylon')]).toEqual([true, true, false, false]);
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
