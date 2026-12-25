import { describe, expect, it } from 'vitest';
import balladsJson from '../../../content/voices/traveller/ballads.json';
import { BALLAD_RULES, balladTune, guitarKey, parseBallads } from './ballad';

const { ballads } = parseBallads(balladsJson), touch = { pace: 0.5, talk: 0.5, firm: 0.5, high: 0.5, wander: 0.5 };
const played = ballads.map((ballad) => ({ ballad, tune: balladTune(ballad, { character: 'traveller', instrument: 'nylon', touch }, { level: 1 }) }));
/** Every note with its time from the beginning. */
const notesOf = ({ stretches }: (typeof played)[number]['tune']) => {
  let from = 0;
  return stretches.flatMap(({ seconds, plays }) => { const at = from; from += seconds; return plays.flatMap((p) => p.notes.map((n) => ({ ...n, at: n.at + at }))); });
};

describe('a ballad for one guitar (ft_1_82 rule 23)', () => {
  it('ft_1_82.AC31 there are ten, each two to three minutes, on the strings a hand can reach', () => {
    expect(ballads).toHaveLength(10);
    for (const { ballad, tune } of played) {
      const seconds = tune.stretches.reduce((sum, s) => sum + s.seconds, 0), midis = notesOf(tune).map((n) => n.midi);
      expect(seconds, ballad.tune).toBeGreaterThan(120);
      expect(seconds, ballad.tune).toBeLessThan(190);
      expect(Math.min(...midis), ballad.tune).toBeGreaterThanOrEqual(40);
      expect(Math.max(...midis), ballad.tune).toBeLessThanOrEqual(BALLAD_RULES.tune.high);
      // one alone may play it
      expect(tune).toMatchObject({ id: ballad.tune, own: true, leads: 'traveller', who: ['traveller'] });
    }
  });

  it('ft_1_82.AC31 the whole tune is heard twice in its order, with the thumb and the fingers under it', () => {
    for (const { ballad, tune } of played) {
      const move = guitarKey(ballad), all = notesOf(tune).sort((a, b) => a.at - b.at), melody = [...ballad.notes, ...ballad.notes].map((n) => n.midi + move);
      let next = 0;
      for (const n of all) if (n.midi === melody[next]) next++;
      expect(next, ballad.tune).toBe(melody.length);
      expect(all.length, ballad.tune).toBeGreaterThan(melody.length * 1.4);
      // never more notes at once than there are strings
      for (const n of all) expect(all.filter((m) => Math.abs(m.at - n.at) < 0.05).length, ballad.tune).toBeLessThanOrEqual(6);
    }
  });

  it('ft_1_82.AC31 it is not kept to a clock, and a firmer hand plays louder', () => {
    const [ballad] = ballads, by = (firm: number) => balladTune(ballad!, { character: 'traveller', instrument: 'nylon', touch: { ...touch, firm } }, { level: 1 });
    const mean = (t: ReturnType<typeof by>) => { const levels = notesOf(t).map((n) => n.level); return levels.reduce((a, b) => a + b, 0) / levels.length; };
    expect(mean(by(1))).toBeGreaterThan(mean(by(0)) * 1.2);
    const lines = by(0.5).stretches.map((s) => Math.round(s.seconds * 10));
    expect(new Set(lines).size).toBeGreaterThan(3);
  });
});
