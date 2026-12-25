import { describe, expect, it } from 'vitest';
import { pitchClass } from '../chart/pitch.ts';
import cellsJson from '../../../content/solo/jazz-cells.json';
import { Random } from '../random.ts';
import { loadCells } from '../solo/cells.ts';
import { FIGURE_RULES, makeFigure, mannerNow, parseManner, parseSayings, sceneScale, type Figure, type FigureRequest, type Manner } from './index.ts';

// synthetic tunes: a call that climbs the chord, and lines by step
const line = (tune: string, at: number, halves: readonly (readonly [number, number])[], lengths: readonly number[]) => {
  let beat = 0;
  return { tune, line: at, notes: halves.map(([half, step], i) => { const note = [half, step, beat, lengths[i]!] as [number, number, number, number]; beat += lengths[i]!; return note; }) };
};
const sayings = parseSayings({
  schemaVersion: 1, id: 'sailor',
  lines: [
    line('call', 0, [[0, 0], [4, 2], [7, 4], [4, 2], [0, 0]], [1, 1, 2, 1, 2]),
    line('call', 1, [[7, 4], [5, 3], [4, 2], [2, 1], [0, 0]], [1, 1, 1, 1, 4]),
    line('walk', 0, [[0, 0], [2, 1], [4, 2], [5, 3], [7, 4], [9, 5], [7, 4], [5, 3], [4, 2]], [1, 1, 1, 1, 1, 1, 1, 1, 2]),
    line('walk', 1, [[4, 2], [4, 2], [5, 3], [7, 4], [7, 4], [5, 3], [4, 2]], [1, 0.5, 0.5, 1, 1, 1, 3]),
  ],
});
const manner: Manner = { call: 'call', pace: 0.5, talk: 0.6, firm: 0.5, high: 0.5, wander: 0.5 };
const chords = [{ bass: 36, notes: [60, 64, 67] }, { bass: 41, notes: [57, 60, 65] }, { bass: 43, notes: [59, 62, 67] }];
const request: FigureRequest = {
  sayings, manner, moment: { alone: false }, chord: chords[0]!, chords, range: { low: 60, high: 84 }, rings: false, seconds: 7, heard: [],
  moves: Array.from({ length: 7 }, (_, from) => Array.from({ length: 7 }, (_u, to) => (Math.abs(from - to) === 1 ? 4 : 1))),
};
const figures = (change: Partial<FigureRequest> = {}, count = 120): Figure[] =>
  Array.from({ length: count }, (_, i) => makeFigure({ ...request, ...change }, new Random(`figure ${i}`))).filter((f) => f !== null);
const mean = (of: readonly number[]) => of.reduce((a, b) => a + b, 0) / of.length;
const dialled = (dial: Exclude<keyof Manner, 'call'>, at: number) => figures({ manner: { ...manner, [dial]: at } }, 60);

describe('a figure over the chord (ft_1_82)', () => {
  it('ft_1_82.AC2 stays in the instrument, the scale and the time given, and ends on the root, third or fifth', () => {
    for (const chord of chords) {
      const scale = sceneScale({ ...request, chord });
      const made = figures({ chord });
      expect(made.length).toBeGreaterThan(110);
      for (const { notes, said } of made) {
        expect(notes.every((n) => scale.includes(n.midi)), said).toBe(true);
        expect(Math.max(...notes.map((n) => n.at + n.length)), said).toBeLessThanOrEqual(request.seconds);
        expect([0, 3, 4, 7], said).toContain(pitchClass(notes.at(-1)!.midi - chord.bass));
        expect(notes.at(-1)!.length, said).toBeGreaterThanOrEqual(FIGURE_RULES.rest);
      }
    }
  });

  it('ft_1_82.AC2 a note held long is one of the chord, and one off it goes on by step', () => {
    for (const { notes, said } of chords.flatMap((chord) => figures({ chord }).map((f) => ({ ...f, chord }))).map(({ notes: all, said: words, chord }) => ({ said: words, notes: all.map((n, i) => ({ ...n, own: [chord.bass, ...chord.notes].map(pitchClass).includes(pitchClass(n.midi)), next: all[i + 1] })) }))) {
      for (const n of notes.filter((x) => !x.own)) {
        expect(n.length, said).toBeLessThan(FIGURE_RULES.held);
        expect(Math.abs(n.next!.midi - n.midi), said).toBeLessThanOrEqual(2);
      }
    }
  });

  it('ft_1_82.AC2 a phrase leaps between two registers once at most', () => {
    const wide = parseSayings({ schemaVersion: 1, id: 'wide', lines: [line('call', 0, [[0, 0], [12, 7], [7, 4], [4, 2], [16, 9], [12, 7]], [1, 1, 1, 1, 1, 3])] });
    const made = figures({ sayings: wide, manner: { ...manner, talk: 1, wander: 0 } });
    expect(made.length).toBeGreaterThan(0);
    for (const { notes } of made) expect(notes.filter((n, i) => i > 0 && Math.abs(n.midi - notes[i - 1]!.midi) > FIGURE_RULES.split).length).toBeLessThan(2);
  });

  it('ft_1_82.AC3 one seed gives one figure, and the last six are not said again', () => {
    expect(makeFigure(request, new Random('same'))).toEqual(makeFigure(request, new Random('same')));
    const heard: string[] = [];
    for (let i = 0; i < 60; i++) {
      const { said } = makeFigure({ ...request, heard }, new Random(`row ${i}`))!;
      expect(heard.slice(-FIGURE_RULES.forget)).not.toContain(said);
      heard.push(said);
    }
  });

  it('ft_1_82.AC3 the same notes are the same words, whichever line or part of one they are', () => {
    // two tunes that share a line, and a line that is the beginning of another
    const shared = [[0, 0], [4, 2], [7, 4]] as const;
    const twins = parseSayings({ schemaVersion: 1, id: 'twins', lines: [line('one', 0, shared, [1, 1, 2]), line('two', 0, shared, [1, 1, 2]), line('two', 1, [...shared, [4, 2], [0, 0]], [1, 1, 2, 1, 2])] });
    const all = figures({ seconds: 5, sayings: twins, manner: { ...manner, call: 'one' } });
    const words = new Map<string, Set<string>>();
    for (const { said, notes } of all) {
      const heardAs = `${notes.map((n) => n.midi - notes[0]!.midi).join()} ${notes.length}`;
      words.set(heardAs, (words.get(heardAs) ?? new Set()).add(said));
    }
    expect(new Set(all.map((f) => `${f.tune} ${f.way}`)).size).toBeGreaterThan(2);
    expect(words.get('0,4,7 3')?.size).toBe(1);
  });

  it('ft_1_82.AC3 its call comes back more than any other line', () => {
    const made = figures({}, 300);
    expect(made.filter((f) => f.tune === 'call' && f.line === 0).length / made.length).toBeGreaterThan(1.2 / sayings.lines.length);
  });

  it('ft_1_82.AC17 one tune in about four is one it has from the student, played as it is, however often a note comes back, and gone on with', () => {
    const jingle = line('yours:bells', 0, [[4, 2], [4, 2], [4, 2], [4, 2], [4, 2], [7, 4], [0, 0], [4, 2]], [1, 1, 1, 1, 1, 1, 1, 2]);
    const heardFrom = parseSayings({ schemaVersion: 1, id: 'student', lines: [jingle, line('yours:bells', 1, [[5, 3], [4, 2], [2, 1], [0, 0]], [1, 1, 1, 2])] }).lines;
    const made = figures({ heardFrom, manner: { ...manner, wander: 1, pace: 1 } }, 100);
    const theirs = made.filter((f) => f.tune === 'yours:bells');
    expect(theirs.length / made.length).toBeGreaterThan(0.15);
    expect(theirs.length / made.length).toBeLessThan(0.35);
    // never new notes to its rhythm, nor its beginning twice, however much the character likes to make up
    expect(theirs.every((f) => (f.way === 'whole' || f.way === 'head') && f.line === 0)).toBe(true);
    expect(theirs.some((f) => f.said.startsWith('0:1 0:1 0:1 0:1 0:1'))).toBe(true);
    const goesOn = figures({ heardFrom, after: { tune: 'yours:bells', line: 0, midi: 64 } }, 20).filter((f) => f.tune === 'yours:bells' && f.line === 1);
    expect(goesOn.length).toBeGreaterThan(10);
    expect(figures().some((f) => f.tune.startsWith('yours:'))).toBe(false);
  });

  it('ft_1_82.AC18 a tune it took up rests while others have their turn, the call shorter, and half of them where there are few', () => {
    const many = parseSayings({ schemaVersion: 1, id: 'many', lines: ['call', ...'abcdefghijkl'].map((tune, i) => line(tune, 0, [[0, 0], [2, 1], [4, 2], [i % 2 ? 7 : 5, i % 2 ? 4 : 3], [4, 2], [0, 0]], [1, 1, i % 3 ? 1 : 0.5, 1, 1, 2])) });
    const next = (begun: string[], of = many) => new Set(figures({ sayings: of, begun }, 80).map((f) => f.tune));
    for (const tune of [...'abcdef']) expect(next([...'abcdef']).has(tune), tune).toBe(false);
    expect(next(['a', ...'bcdefg']).has('a')).toBe(true);
    expect(next(['call', 'a', 'b', 'c']).has('call')).toBe(false);
    expect(next(['call', 'a', 'b', 'c', 'd']).has('call')).toBe(true);
    // the only tune of a voice never rests, of two one does
    const one = parseSayings({ ...many, lines: [line('call', 0, [[0, 0], [2, 1], [4, 2], [7, 4], [4, 2], [0, 0]], [1, 1, 1, 1, 1, 2])] });
    expect([...next(['call'], one)]).toEqual(['call']);
    expect([...next(['walk', 'call'], sayings)]).toEqual(['walk']);
  });

  it('ft_1_82.AC4 each dial moves what it names', () => {
    const gap = (all: readonly Figure[]) => mean(all.flatMap(({ notes }) => notes.slice(1).map((n, i) => n.at - notes[i]!.at)));
    const size = (all: readonly Figure[]) => mean(all.map((f) => f.notes.length));
    expect(gap(dialled('pace', 0))).toBeGreaterThan(1.5 * gap(dialled('pace', 1)));
    expect(size(dialled('talk', 1))).toBeGreaterThan(size(dialled('talk', 0)) + 1);
    const pick = (what: 'level' | 'midi') => (all: readonly Figure[]) => mean(all.flatMap((f) => f.notes.map((n) => n[what])));
    expect(pick('level')(dialled('firm', 1))).toBeGreaterThan(1.4 * pick('level')(dialled('firm', 0)));
    expect(pick('midi')(dialled('high', 1))).toBeGreaterThan(pick('midi')(dialled('high', 0)) + 4);
    const own = (all: readonly Figure[]) => all.filter((f) => f.way === 'whole').length / all.length;
    expect(own(dialled('wander', 0))).toBeGreaterThan(0.8);
    expect(own(dialled('wander', 1))).toBeLessThan(0.3);
  });

  it('ft_1_82.AC6 on strings the chord\'s notes ring on over a low one, and none rings against a neighbour', () => {
    const chord = { bass: 36, notes: [60, 64, 67, 71] };
    const made = figures({ chord, rings: true, range: { low: 53, high: 83 } });
    expect(made.some(({ notes }) => notes[1]!.at === 0 && notes[0]!.midi === 60 && notes[1]!.midi >= 65)).toBe(true);
    for (const { notes, said } of made) {
      const rubs = notes.some((n, i) => notes.slice(i + 1).some((m) => Math.abs(m.midi - n.midi) === 1 && m.at < n.at + n.length - 1e-9));
      expect(rubs, said).toBe(false);
      // but for one a half step beside a note of the chord, which would rub against that
      for (const n of notes.filter((x) => [0, 4, 7, 11].includes(pitchClass(x.midi)) && !chord.notes.some((c) => Math.abs(c - x.midi) === 1))) {
        const free = Math.min(request.seconds, ...notes.filter((m) => m.at > n.at && Math.abs(m.midi - n.midi) <= 1).map((m) => m.at)) - n.at;
        expect(n.length, said).toBeGreaterThanOrEqual(Math.min(free, FIGURE_RULES.ring) - 1e-9);
      }
    }
  });

  it('ft_1_82.AC9 it fills the time it has, but for a breath', () => {
    for (const rings of [false, true]) for (const seconds of [6, 8]) {
      const left = figures({ rings, seconds, range: { low: 53, high: 84 } }).map(({ notes }) => seconds - Math.max(...notes.map((n) => n.at + n.length)));
      expect(Math.min(...left)).toBeGreaterThanOrEqual(-1e-9);
      expect(left.filter((s) => s > FIGURE_RULES.breath).length / left.length).toBeLessThan(0.05);
    }
  });

  it('ft_1_82.AC9 the tune goes on with its next line, near where the last one ended, and another tune begins at its beginning', () => {
    const own = { ...manner, wander: 0 };
    const on = figures({ manner: own, after: { tune: 'walk', line: 0, midi: 64 } });
    expect(on.filter((f) => f.tune === 'walk' && f.line === 1).length / on.length).toBeGreaterThan(0.9);
    const first = (midi: number) => mean(figures({ manner: own, after: { tune: 'walk', line: 0, midi } }).map((f) => f.notes[0]!.midi));
    expect(first(80)).toBeGreaterThan(first(62) + 2);
    for (const f of figures({ manner: own, after: { tune: 'walk', line: 1, midi: 64 } })) expect(f.line).toBe(0);
  });

  it('ft_1_82.AC6 strings pick the chord under the tune wherever it waits, so they never stop', () => {
    for (const { notes, said } of figures({ rings: true, range: { low: 48, high: 84 }, seconds: 8 })) {
      const starts = notes.map((n) => n.at);
      expect(starts, said).toEqual([...starts].sort((a, b) => a - b));
      expect(Math.max(...starts.slice(1).map((at, i) => at - starts[i]!)), said).toBeLessThan(1.6);
      expect(8 - starts.at(-1)!, said).toBeLessThan(1.6);
    }
  });

  it('ft_1_82.AC2 new notes move as the tunes do over a chord whose scale lacks the home note too', () => {
    // the scale here is D flat's with C flat, so D flat stands for the home note C; these tunes only go from the first degree to the fifth and back
    const moves = Array.from({ length: 7 }, (_, from) => Array.from({ length: 7 }, (_u, to) => ((from === 0 && to === 4) || (from === 4 && to === 0) ? 1000 : 0)));
    const chord = { bass: 37, notes: [61, 65, 68] };
    const place = [{ bass: 36, notes: [60, 67] }, chord, { bass: 42, notes: [66, 70, 71] }, { bass: 39, notes: [63, 71] }];
    expect(sceneScale({ ...request, chord, chords: place }).map(pitchClass)).not.toContain(0);
    const made = figures({ moves, chord, chords: place, manner: { ...manner, wander: 1 } }, 300).filter((f) => f.way === 'new');
    const steps = made.flatMap(({ notes }) => notes.slice(1).map((n, i) => [notes[i]!.midi, n.midi].map(pitchClass).sort((a, b) => a - b).join()));
    expect(steps.length).toBeGreaterThan(15);
    expect(steps.filter((s) => s === '1,8').length / steps.length).toBeGreaterThan(0.5);
  });

  it('ft_1_82.AC19 the student\'s phrase it answers nearly always, not every other time', () => {
    const answers = [0, 1.5, 2, 3, 4].map((at, i, all) => ({ at, len: (all[i + 1] ?? 6) - at, midi: [60, 62, 64, 62, 60][i]! }));
    const made = figures({ answers, asked: true });
    expect(made.filter((f) => f.way === 'answer').length / made.length).toBeGreaterThan(0.85);
  });

  it('ft_1_82.AC12 it answers the phrase another has just played about every other time, in its rhythm and its shape or that turned over, and its own tune goes on after', () => {
    const answers = [0, 1.5, 2, 3, 4].map((at, i, all) => ({ at, len: (all[i + 1] ?? 6) - at, midi: [60, 62, 64, 62, 60][i]! }));
    const after = { tune: 'walk', line: 0, midi: 67 };
    const made = figures({ answers, after, manner: { ...manner, wander: 0 } });
    const taken = made.filter((f) => f.way === 'answer');
    expect(taken.length / made.length).toBeGreaterThan(0.35);
    expect(taken.length / made.length).toBeLessThan(0.65);
    for (const f of taken) {
      // as much of it as it has words for
      expect(answers.map((n) => n.len).join().startsWith(f.said.split(' ').slice(0, -1).map((n) => n.split(':')[1]).join())).toBe(true);
      expect(f).toMatchObject({ tune: 'walk', line: 0, phrase: [] });
    }
    // up, up, down, down, or the other way about
    const ways = taken.map((f) => { const m = f.said.split(' ').map((n) => Number(n.split(':')[0])); return m.slice(1).map((x, i) => Math.sign(x - m[i]!)); });
    const like = ways.map((w) => Math.max(...[1, -1].map((turn) => w.filter((x, i) => x === turn * [1, 1, -1, -1][i]!).length / w.length)));
    // by chance alone 0.56
    expect(mean(like)).toBeGreaterThan(0.7);
    const next = makeFigure({ ...request, after: { tune: taken[0]!.tune, line: taken[0]!.line, midi: taken[0]!.midi }, manner: { ...manner, wander: 0 } }, new Random('on'))!;
    expect([next.tune, next.line]).toEqual(['walk', 1]);
  });

  it('ft_1_82.AC2 a phrase has four notes at least, and in company too a short beginning comes twice now and then', () => {
    const made = figures({ manner: { ...manner, wander: 1 } }, 400);
    expect(Math.min(...made.map((f) => f.said.split(' ').length))).toBeGreaterThanOrEqual(FIGURE_RULES.fewest);
    expect(made.some((f) => f.way === 'twice')).toBe(true);
  });

  it('ft_1_82.AC22 a jazz player makes up lines of its own that lean into the chord from outside and fill their time, and plays its tunes as they are', () => {
    const cells = loadCells(cellsJson), low = { low: 50, high: 78 };
    // chords as full as the island's own
    const chords = [{ bass: 36, notes: [60, 64, 67, 71, 74] }, { bass: 41, notes: [57, 60, 64, 65, 67] }, { bass: 38, notes: [57, 60, 64, 65, 69] }];
    const outside: string[] = [];
    for (const chord of chords) {
      const scale = sceneScale({ ...request, chord, chords, range: low });
      const made = figures({ chord, chords, cells, range: low, manner: { ...manner, wander: 1 } }, 40);
      const own = made.filter((f) => f.way === 'new');
      expect(own.length / made.length).toBeGreaterThan(0.1);
      expect(mean(own.map((f) => f.notes.at(-1)!.at))).toBeGreaterThan(2);
      for (const { notes, said } of own) {
        expect(Math.max(...notes.map((n) => n.at + n.length)), said).toBeLessThanOrEqual(request.seconds);
        expect([0, 3, 4, 7], said).toContain(pitchClass(notes.at(-1)!.midi - chord.bass));
        notes.forEach((n, i) => {
          if (scale.includes(n.midi)) return;
          outside.push(said);
          expect(Math.abs(notes[i + 1]!.midi - n.midi), said).toBe(1);
        });
      }
      for (const f of made.filter((x) => x.way !== 'new')) expect(f.notes.every((n) => scale.includes(n.midi))).toBe(true);
    }
    expect(new Set(outside).size).toBeGreaterThan(10);
  });

  it('ft_1_82.AC2 says nothing where nothing of its fits', () => {
    expect(makeFigure({ ...request, seconds: 1 }, new Random('short'))).toBeNull();
    expect(makeFigure({ ...request, range: { low: 60, high: 62 } }, new Random('narrow'))).toBeNull();
  });
});

describe('the scale of a place\'s music (ft_1_82.AC2)', () => {
  it('is this chord\'s notes and the others\' where they agree', () => {
    const scale = (chord: number) => [...new Set(sceneScale({ range: { low: 60, high: 71 }, chord: all[chord]!, chords: all }).map(pitchClass))];
    // one chord has F sharp, another F
    const all = [{ bass: 36, notes: [60, 64, 67, 71] }, { bass: 38, notes: [62, 66, 69] }, { bass: 41, notes: [65, 69, 72] }, { bass: 43, notes: [62, 67, 71] }];
    expect(scale(1)).toEqual([0, 2, 4, 6, 7, 9, 11]);
    expect(scale(2)).toEqual([0, 2, 4, 5, 7, 9, 11]);
  });
});

describe('a character\'s nature (ft_1_82 rule 3)', () => {
  it('is five dials from 0 to 1 and a call', () => {
    expect(parseManner({ schemaVersion: 1, ...manner })).toMatchObject(manner);
    expect(() => parseManner({ schemaVersion: 1, ...manner, pace: 1.2 })).toThrow();
    expect(() => parseManner({ schemaVersion: 2, ...manner })).toThrow();
  });

  it('ft_1_82.AC11 is turned by what it feels at an hour and in a storm, both together, never past a dial\'s end', () => {
    const feeling = parseManner({ schemaVersion: 1, ...manner, feels: { night: { pace: -0.3, firm: -0.2 }, storm: { firm: 0.4, talk: 1 } } });
    expect(mannerNow(feeling, { phase: 'day', wind: 2 })).toEqual(feeling);
    expect(mannerNow(feeling, { phase: 'dusk', wind: 0 })).toEqual(feeling);
    const stormyNight = mannerNow(feeling, { phase: 'night', wind: 3 });
    expect([stormyNight.pace, stormyNight.firm, stormyNight.talk].map((x) => Math.round(x * 100))).toEqual([20, 70, 100]);
    expect(stormyNight.call).toBe('call');
    expect(() => parseManner({ schemaVersion: 1, ...manner, feels: { fog: { pace: 0.1 } } })).toThrow();
  });

  it('ft_1_82.AC34 is turned by rain too, beside the hour; in a storm the storm alone is felt', () => {
    const feeling = parseManner({ schemaVersion: 1, ...manner, feels: { night: { pace: -0.1 }, storm: { firm: 0.2 }, rain: { pace: -0.1, talk: 0.1 } } });
    const dials = (now: Parameters<typeof mannerNow>[1]) => { const { pace, talk, firm } = mannerNow(feeling, now); return [pace - feeling.pace, talk - feeling.talk, firm - feeling.firm].map((x) => Math.round(x * 100) + 0); };
    expect(dials({ phase: 'day', wind: 1, weather: 'rain' })).toEqual([-10, 10, 0]);
    expect(dials({ phase: 'night', wind: 1, weather: 'rain' })).toEqual([-20, 10, 0]);
    expect(dials({ phase: 'day', wind: 3, weather: 'rain' })).toEqual([0, 0, 20]);
    expect(dials({ phase: 'day', wind: 1, weather: 'clear' })).toEqual([0, 0, 0]);
  });
});
