// Covers ft_1_82.AC15 and ft_1_83.AC2: a musician plays its part in time, where its instrument sounds like itself, with a player's breaths and slurs.
import { describe, expect, it } from 'vitest';
import { meetingTune } from '../../src/core/band/meeting';
import { breathsOf, moveOf, octaveFor, phraseEndsIn, phraseEndsOf, playedPart } from '../../src/core/band/playing';
import { fullBarTicks, meterAt, pickupTicks, playbackLengthMs, playbackNotes, pulseTicks, sliceChart, tickToMs, type Chart } from '../../src/core/chart';
import { MAX_STAFF_SPACE, MIN_STAFF_SPACE } from '../../src/core/layout/staff';
import { layoutOnOnePage } from '../../src/core/layout/staffSettings';
import { MUSICIANS as BAND } from '../../src/game/adventure/scenesData';
import { SCENE_VOICES, shippedDials } from '../../src/game/humming';
import { BAND_DIR, checkBandTune, listBandTunes } from '../../tools/piece/band';
import { loadLevelsFile } from '../../tools/piece/levels';
import { PARTS, partPieceId } from '../../src/core/band/tune';

const { levels } = loadLevelsFile('content/curriculum/levels.json');
const MUSICIANS = [...BAND.values()];
const tunes = listBandTunes(BAND_DIR).map((tune) => [tune, new Map(checkBandTune(BAND_DIR, tune, levels).pieces.map((p) => [p.meta.id, p.chart]))] as const);

describe('a musician playing its part', () => {
  it.each(tunes)('ft_1_83.AC2 %s on the harmonica keeps every note on its beat, never runs into the next and ends with the tune', (tune, charts) => {
    for (const job of ['tune', 'second']) {
      const chart = charts.get(`${tune}-${job}`)!, heard = playbackNotes(chart, { tempoScale: 0.5 }), part = playedPart(chart, 'harmonica', 50);
      expect(part).toHaveLength(heard.length);
      part.forEach((n, i) => expect(n.at * 1000).toBeCloseTo(heard[i]!.startMs, 3));
      const move = octaveFor('harmonica', heard.map((n) => n.midi));
      expect(part.map((n) => n.midi - move)).toEqual(heard.map((n) => n.midi));
      part.forEach((note, i) => {
        expect(note.length).toBeGreaterThan(0);
        expect(note.at + note.length).toBeLessThanOrEqual((part[i + 1]?.at ?? playbackLengthMs(chart, { tempoScale: 0.5 }) / 1000) + 0.001);
        // joined notes touch, all others leave air between them
        if (part[i + 1]?.slur) expect(note.at + note.length).toBeCloseTo(part[i + 1]!.at, 3);
        expect(note.midi).toBeGreaterThanOrEqual(60);
        expect(note.midi).toBeLessThanOrEqual(93);
      });
    }
  });

  it.each(tunes)('ft_1_82.AC15 in %s a beat is begun anew and leans more than what lies between, counted in the meter and from the bar line', (tune, charts) => {
    const chart = charts.get(`${tune}-tune`)!, pulse = pulseTicks(meterAt(chart.meterMap, 0)), heard = playedPart(chart, 'harmonica', 100);
    const onBeat = playbackNotes(chart).map((n) => { const { tick, bar } = chart.notes[n.noteIndexes[0]!]!, { startTick, endTick } = chart.bars[bar]!; return (tick - (bar === 0 ? endTick : startTick)) % pulse === 0; });
    expect(heard.filter((n, i) => n.slur && onBeat[i])).toEqual([]);
    const mean = (beat: boolean) => { const levels = heard.filter((_, i) => onBeat[i] === beat).map((n) => n.level); return levels.reduce((a, b) => a + b, 0) / levels.length; };
    if (onBeat.includes(false)) expect(mean(true)).toBeGreaterThan(mean(false));
  });

  it('ft_1_83.AC2 a part under an instrument is played an octave higher, one in its reach where it is written', () => {
    expect(octaveFor('harmonica', [60, 62, 64])).toBe(12);
    expect(octaveFor('harmonica', [67, 72, 76])).toBe(0);
    expect(octaveFor('nylon', [60, 62, 74])).toBe(0);
  });
});

describe('a musician breathing between phrases', () => {
  /** A slow one, whose breaths are long. */
  const NATURE = { pace: 0, firm: 0.5 };
  /** The chart's struck notes with what was played for each, and how far each lies from the first full bar. */
  const told = (chart: Chart) => {
    const part = playedPart(chart, 'harmonica', 100, undefined, NATURE), pickup = pickupTicks(chart.bars, chart.meterMap, chart.ppq);
    return playbackNotes(chart).filter((n) => n.noteIndexes.length > 0).map((n, i) => ({ ...part[i]!, from: chart.notes[n.noteIndexes[0]!]!.tick - pickup, held: n.endMs - n.startMs }));
  };

  it.each(['greensleeves', 'the-black-nag', 'blow-the-man-down', 'the-water-is-wide'])('ft_1_82.AC15 %s, which begins with a pick-up, is breathed in before the pick-up of its next phrase', (tune) => {
    const chart = new Map(tunes).get(tune)!.get(`${tune}-tune`)!, notes = told(chart), bar = fullBarTicks(chart.meterMap, chart.ppq), pickup = pickupTicks(chart.bars, chart.meterMap, chart.ppq);
    const msPerTick = playbackLengthMs(chart) / chart.bars.at(-1)!.endTick;
    const breathed = notes.filter((n) => n.length * 1000 < n.held - 100).map((n) => n.from + n.held / msPerTick);
    expect(breathed.length).toBeGreaterThan(3);
    for (const end of breathed) expect(Math.abs(((end + pickup + bar) % (2 * bar)) - bar)).toBeLessThan(1);
  });

  it.each(['greensleeves', 'the-black-nag', 'blow-the-man-down', 'the-water-is-wide'])('ft_1_82.AC15 a few bars of %s are breathed where the whole tune is', (tune) => {
    const chart = new Map(tunes).get(tune)!.get(`${tune}-tune`)!, ends = phraseEndsOf(chart);
    const breathed = (part: Chart, from: number, own?: readonly number[]) => {
      const msPerTick = playbackLengthMs(part) / part.bars.at(-1)!.endTick, played = playbackNotes(part).filter((n) => n.noteIndexes.length > 0);
      return playedPart(part, 'harmonica', 100, moveOf(chart, 'harmonica'), NATURE, 'tune', own).flatMap((n, i) => {
        const held = played[i]!.endMs - played[i]!.startMs;
        return n.length * 1000 < held - 100 ? [Math.round(from + played[i]!.endMs / msPerTick)] : [];
      });
    };
    const whole = breathed(chart, 0);
    for (const [first, last] of [[2, 5], [1, 4], [3, 8]] as const) {
      const from = chart.bars[first]!.startTick, to = chart.bars[last]!.endTick;
      const inside = (ticks: number[]) => ticks.filter((tick) => tick < to - 1);
      expect(inside(breathed(sliceChart(chart, first, last), from, phraseEndsIn(ends, chart, { first, last })))).toEqual(inside(whole).filter((tick) => tick > from));
    }
  });

  it('ft_1_82.AC15 no breath is taken within the last bar of a tune, which a pick-up may leave short', () => {
    const early = tunes.flatMap(([tune, charts]) => [...charts].flatMap(([id, chart]) => {
      const last = chart.bars.at(-1)!, pickup = pickupTicks(chart.bars, chart.meterMap, chart.ppq), msPerTick = playbackLengthMs(chart) / last.endTick;
      return told(chart).filter((n) => n.length * 1000 < n.held - 100).map((n) => n.from + pickup + n.held / msPerTick).filter((end) => end > last.startTick + 1 && end < last.endTick - 1).map((end) => `${tune} ${id} ${end}`);
    }));
    expect(early).toEqual([]);
  });
});

describe('a part breath by breath', () => {
  it.each(tunes)('ft_1_83.AC2 the breaths of %s together are the whole part, each beginning on a note of the page and none running into the next', (tune, charts) => {
    for (const job of ['tune', 'tune-full', 'second', 'second-full', 'chords', 'chords-full'] as const) {
      const chart = charts.get(`${tune}-${job}`)!, whole = playedPart(chart, 'harmonica', 80), breaths = breathsOf(chart, 'harmonica', 80);
      expect(breaths.flatMap((b) => b.notes.map((n) => n.midi))).toEqual(whole.map((n) => n.midi));
      let i = 0;
      for (const [k, { tick, end, notes }] of breaths.entries()) {
        expect(notes[0]!.at).toBe(0);
        // joined inside, never to the breath before
        expect(notes.map((n) => n.slur)).toEqual(notes.map((_, at) => at > 0));
        const start = whole[i]!.at;
        for (const n of notes) expect(start + n.at).toBeCloseTo(whole[i++]!.at, 6);
        // where it is heard, on a clock that runs even: in swing the second eighth of a beat comes late
        expect(tickToMs(chart.tempoMap, tick, chart.ppq) / 1000 / 0.8).toBeCloseTo(start, 6);
        expect(end).toBeGreaterThan(tick);
        const next = breaths[k + 1];
        if (next && next.tick !== tick) expect(end).toBeLessThanOrEqual(next.tick);
      }
    }
  });

  it.each(tunes)('ft_1_83.AC2 some bars of %s sound on the keys they have in the whole tune, however low the bars by themselves', (tune, charts) => {
    for (const job of ['tune', 'second'] as const) {
      const chart = charts.get(`${tune}-${job}`)!, whole = breathsOf(chart, 'harmonica', 80).flatMap((b) => b.notes.map((n) => n.midi)), move = moveOf(chart, 'harmonica');
      for (let bar = 0; bar < chart.bars.length; bar++) {
        const slice = sliceChart(chart, bar, bar), heard = breathsOf(slice, 'harmonica', 80, move).flatMap((b) => b.notes.map((n) => n.midi));
        expect(heard).toEqual(playbackNotes(slice).filter((n) => n.noteIndexes.length > 0).map((n) => n.midi + move));
        for (const midi of heard) expect(whole).toContain(midi);
      }
    }
  });
});

describe('a musician playing its part by its nature', () => {
  const mean = (all: readonly number[]) => all.reduce((a, b) => a + b, 0) / all.length;
  const parts = tunes.flatMap(([tune, charts]) => (['tune', 'second', 'chords'] as const).map((job) => charts.get(`${tune}-${job}`)!));
  const ENDS = [0, 0.5, 1].flatMap((pace) => [0, 0.5, 1].map((firm) => ({ pace, firm })));

  it('ft_1_82.AC15 whatever its nature a musician of the band keeps the beat and the notes, and none runs into the next', () => {
    for (const chart of parts) {
      const plain = playedPart(chart, 'harmonica', 80);
      for (const nature of ENDS) {
        const part = playedPart(chart, 'harmonica', 80, undefined, nature);
        expect(part.map(({ at, midi }) => [at, midi])).toEqual(plain.map(({ at, midi }) => [at, midi]));
        for (const [i, { at, length, level }] of part.entries()) {
          expect(length).toBeGreaterThan(0);
          const next = part.slice(i + 1).find((n) => n.at > at);
          if (next) expect(at + length).toBeLessThanOrEqual(next.at + 0.001);
          // a chord is heard as one
          expect(level * Math.sqrt(part.filter((n) => n.at === at).length)).toBeGreaterThan(0.2);
          expect(level).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('ft_1_82.AC15 in the band a firm musician is louder and leans on the bar, a slow one joins more notes and holds them longer', () => {
    const heard = (nature: { pace: number; firm: number }) => parts.map((chart) => ({ chart, part: playedPart(chart, 'harmonica', 80, undefined, nature) }));
    const loud = (all: ReturnType<typeof heard>) => mean(all.flatMap(({ part }) => part.map((n) => n.level)));
    const lean = (all: ReturnType<typeof heard>) => mean(all.map(({ chart, part }) => {
      const beats = new Set(playbackNotes(chart, { tempoScale: 0.8 }).filter((n) => chart.bars.some((b) => b.startTick === chart.notes[n.noteIndexes[0] ?? -1]?.tick)).map((n) => (n.startMs / 1000).toFixed(3)));
      const on = part.filter((n) => beats.has(n.at.toFixed(3))), off = part.filter((n) => !beats.has(n.at.toFixed(3)));
      return off.length === 0 ? 0 : mean(on.map((n) => n.level)) - mean(off.map((n) => n.level));
    }));
    const [soft, firm, slow, quick] = [{ pace: 0.5, firm: 0.2 }, { pace: 0.5, firm: 0.7 }, { pace: 0.2, firm: 0.5 }, { pace: 0.8, firm: 0.5 }].map(heard) as [ReturnType<typeof heard>, ReturnType<typeof heard>, ReturnType<typeof heard>, ReturnType<typeof heard>];
    expect(loud(firm)).toBeGreaterThan(loud(soft) * 1.15);
    expect(lean(firm)).toBeGreaterThan(lean(soft) * 1.3);
    const joined = (all: ReturnType<typeof heard>) => mean(all.flatMap(({ part }) => part.map((n) => (n.slur ? 1 : 0))));
    expect(joined(slow)).toBeGreaterThan(joined(quick) * 1.2);
    expect(mean(slow.flatMap(({ part }) => part.map((n) => n.length)))).toBeGreaterThan(mean(quick.flatMap(({ part }) => part.map((n) => n.length))) * 1.03);
  });

  it('ft_1_82.AC15 no two characters of the island play the same part alike', () => {
    const ways = SCENE_VOICES.flatMap(({ character }) => { const dials = shippedDials(character); return dials ? [JSON.stringify(playedPart(parts[0]!, 'harmonica', 80, undefined, dials))] : []; });
    expect(ways.length).toBeGreaterThan(2);
    expect(new Set(ways).size).toBe(ways.length);
  });

  it('ft_1_82.AC15 the breaths of a part are played by the same nature', () => {
    const nature = { pace: 0.1, firm: 0.9 }, chart = parts[0]!;
    expect(breathsOf(chart, 'harmonica', 80, undefined, nature).flatMap((b) => b.notes.map((n) => [n.midi, n.length, n.level]))).toEqual(playedPart(chart, 'harmonica', 80, undefined, nature).map((n) => [n.midi, n.length, n.level]));
  });
});

describe('the balance of the band', () => {
  /** How loud a part is while it sounds: the power of the notes heard together. */
  const power = (notes: readonly { at: number; length: number; level: number }[]) => {
    const ends = Math.max(...notes.map((n) => n.at + n.length)), begins = notes[0]!.at;
    return notes.reduce((sum, n) => sum + n.length * n.level ** 2, 0) / (ends - begins);
  };

  it.each(tunes)('ft_1_83.AC7 whoever plays %s, the tune is louder than any part under it, a chord of three keys too', (tune, charts) => {
    for (const grown of ['', '-full']) for (const lead of MUSICIANS.filter((m) => m.jobs.includes('tune'))) for (const other of MUSICIANS.filter((m) => m !== lead)) for (const job of other.jobs.filter((j) => j !== 'tune')) {
      const heard = (m: typeof lead, j: (typeof lead)['jobs'][number]) => power(playedPart(charts.get(`${tune}-${j}${grown}`)!, m.instrument, 100, undefined, shippedDials(m.character) ?? undefined, j));
      expect(heard(other, job), `${other.character} on the ${job} under ${lead.character}`).toBeLessThan(heard(lead, 'tune') / 1.2);
    }
  });
});

describe('the band at the staff', () => {
  it.each(tunes)('ft_1_83.AC4 every part of %s stands on one page whatever lines the student has, so its beginning is in view when it goes round', (tune, all) => {
    const options = { viewport: { width: 1920, height: 345 }, minStaffSpace: MIN_STAFF_SPACE, maxStaffSpace: MAX_STAFF_SPACE };
    // at an evening the student has one job
    const charts = PARTS.map((part) => [part, all.get(partPieceId(tune, part))!] as const);
    for (const [id, chart] of charts) {
      for (const lines of [1, 2, 4, 'all'] as const) {
        for (const barsPerLine of ['auto', 2, 4] as const) {
          const { fits, pageCount } = layoutOnOnePage(chart, options, { lines, barsPerLine });
          expect({ fits, pageCount }, `${id} ${lines} lines ${barsPerLine} bars`).toEqual({ fits: true, pageCount: 1 });
        }
      }
    }
  });
});

describe('a tune of the band played where its musicians meet', () => {
  it.each(tunes)('ft_1_82.AC25 the habits of whoever plays %s leave its tune and its beat, and never rub against it', (tune, charts) => {
    const could = MUSICIANS.filter((m) => m.jobs.includes('tune')), chartOf = (job: string) => charts.get(`${tune}-${job}`)!;
    let changed = 0;
    for (const grown of ['', '-full']) for (const lead of could) for (const other of MUSICIANS.filter((m) => m !== lead && m.jobs.includes('second'))) {
      const part = (job: 'tune' | 'second', m: typeof lead) => ({ job, character: m.character, instrument: m.instrument, chart: chartOf(`${job}${grown}`) });
      const habitsOf = (m: typeof lead) => SCENE_VOICES.find((v) => v.character === m.character)!.habits?.map(({ is }) => is);
      const plain = meetingTune(tune, [part('tune', lead), part('second', other)]);
      const dressed = meetingTune(tune, [{ ...part('tune', lead), habits: habitsOf(lead) }, { ...part('second', other), habits: habitsOf(other) }]);
      expect(dressed.stretches[0]).toEqual(plain.stretches[0]);
      dressed.stretches.forEach(({ seconds, plays }, s) => plays.forEach(({ character, notes }, p) => {
        const what = `${character} with ${lead.character}, stretch ${s}`, written = plain.stretches[s]!.plays[p]!.notes;
        if (JSON.stringify(notes) !== JSON.stringify(written)) changed++;
        for (const [i, n] of notes.entries()) {
          expect(n.at, what).toBeGreaterThanOrEqual(0);
          expect(n.length, what).toBeGreaterThan(0.03);
          if (n.slur && i > 0) expect(notes[i - 1]!.at, what).toBeLessThan(n.at);
        }
        const tuneNotes = plain.stretches[s]!.plays.find((q) => q.character === lead.character)!.notes;
        if (character === lead.character) for (const w of written) expect(notes.some((n) => n.midi === w.midi && Math.abs(n.at - w.at) < 0.001), `${what}: ${w.midi} at ${w.at}`).toBe(true);
        for (const n of notes.filter((x) => !written.some((w) => Math.abs(w.at - x.at) < 0.001 && w.midi === x.midi))) {
          expect(n.at + n.length, what).toBeLessThanOrEqual(seconds + 0.01);
          const rubs = tuneNotes.filter((t) => [1, 11].includes((((t.midi - n.midi) % 12) + 12) % 12) && Math.min(t.at + t.length, n.at + n.length) - Math.max(t.at, n.at) > 0.16);
          // a touch on the note above is the tune's own note for a moment
          expect(n.length < 0.1 ? [] : rubs, `${what}: ${n.midi} at ${n.at}`).toEqual([]);
        }
      }));
    }
    expect(changed).toBeGreaterThan(0);
  });

  it('ft_1_82.AC25 what is put under a tune with a pick-up falls on its beats', () => {
    const charts = new Map(tunes).get('greensleeves')!, part = (job: string) => charts.get(`greensleeves-${job}`)!;
    const { stretches } = meetingTune('greensleeves', [{ job: 'tune', character: 'one', instrument: 'harmonica', chart: part('tune'), habits: ['vamp'] }, { job: 'second', character: 'two', instrument: 'clarinet', chart: part('second'), rests: [1] }]);
    const written = playedPart(part('tune'), 'harmonica', 100), bar = part('tune').bars, whole = playbackLengthMs(part('tune')) / 1000;
    const beat = (whole / bar.at(-1)!.endTick) * 720, downbeat = (whole / bar.at(-1)!.endTick) * bar[0]!.endTick;
    let from = 0, added = 0;
    for (const { seconds, plays } of stretches) {
      for (const n of plays.find((p) => p.character === 'one')?.notes ?? []) {
        const at = (from + n.at) % whole;
        if (written.some((w) => Math.abs(w.at - at) < 0.01)) continue;
        added++;
        const beats = (at - downbeat) / beat;
        expect(Math.abs(beats - Math.round(beats)), `${at}`).toBeLessThan(0.02);
      }
      from += seconds;
    }
    expect(added).toBeGreaterThan(0);
  });

  it('ft_1_82.AC25 a tune whose player rests at first is as written when it first comes', () => {
    const charts = new Map(tunes).get('aura-lee')!, all = (habits?: ['drone', 'turn', 'bend']) => meetingTune('aura-lee', [{ job: 'tune', character: 'one', instrument: 'fiddle', chart: charts.get('aura-lee-tune')!, rests: [0], habits }, { job: 'second', character: 'two', instrument: 'clarinet', chart: charts.get('aura-lee-second')!, rests: [2] }]).stretches.map((s) => s.plays.find((p) => p.character === 'one')?.notes);
    const plain = all(), dressed = all(['drone', 'turn', 'bend']), first = plain.findIndex((n) => n !== undefined);
    expect(first).toBeGreaterThan(0);
    expect(dressed[first]).toEqual(plain[first]);
    expect(dressed).not.toEqual(plain);
  });

  it.each(tunes)('ft_1_82.AC21 every note of %s is in one of its stretches, on its beat', (tune, charts) => {
    const jobs = ['tune', 'chords', 'bass'] as const, parts = jobs.map((job, i) => ({ job, character: `m${i}`, instrument: 'accordion' as const, chart: charts.get(`${tune}-${job}`)! }));
    const { stretches } = meetingTune(tune, parts), whole = playbackLengthMs(parts[0]!.chart) / 1000, rounds = Math.round(stretches.reduce((s, { seconds }) => s + seconds, 0) / whole);
    expect(rounds).toBeGreaterThanOrEqual(2);
    parts.forEach(({ job, character, instrument, chart }, i) => {
      let from = 0;
      const heard = stretches.flatMap(({ seconds, plays }) => {
        const own = plays.filter((p) => p.character === character).flatMap((p) => p.notes.map((n) => ({ midi: n.midi, at: from + n.at })));
        from += seconds;
        return own;
      });
      const once = playedPart(chart, instrument, 100), first = i === 0 ? 0 : 1;
      expect(heard, job).toEqual(Array.from({ length: rounds - first }, (_, r) => once.map((n) => ({ midi: n.midi, at: expect.closeTo(n.at + (r + first) * whole, 2) }))).flat());
    });
  });
});
