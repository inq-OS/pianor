import { describe, expect, it } from 'vitest';
import { pitchClass } from '../chart/pitch.ts';
import { Random } from '../random.ts';
import { HABIT_RULES, HABITS, habitsNow, isTouch, makeFigure, ofStrings, parseSayings, touched, type CharacterHabit, sceneScale, type Figure, type FigureRequest, type Habit } from './index.ts';

// synthetic: a call up and down the chord and a line by step
const line = (tune: string, at: number, halves: readonly (readonly [number, number])[], lengths: readonly number[]) => {
  let beat = 0;
  return { tune, line: at, notes: halves.map(([half, step], i) => { const note = [half, step, beat, lengths[i]!] as [number, number, number, number]; beat += lengths[i]!; return note; }) };
};
const sayings = parseSayings({
  schemaVersion: 1, id: 'player',
  lines: [
    line('call', 0, [[0, 0], [4, 2], [7, 4], [4, 2], [0, 0]], [1, 1, 3, 1, 2]),
    line('call', 1, [[7, 4], [5, 3], [4, 2], [2, 1], [0, 0]], [1, 1, 1, 1, 4]),
    line('walk', 0, [[0, 0], [2, 1], [4, 2], [5, 3], [7, 4], [9, 5], [7, 4], [5, 3], [4, 2]], [1, 1, 3, 1, 1, 1, 1, 1, 2]),
  ],
});
const chords = [{ bass: 36, notes: [60, 64, 67] }, { bass: 41, notes: [57, 60, 65] }, { bass: 43, notes: [59, 62, 67] }];
const asked = (habits: readonly Habit[], chord = chords[0]!): FigureRequest => ({
  sayings, habits: habits.map((is) => ({ is, likely: 2 })), manner: { call: 'call', pace: 0.6, talk: 0.7, firm: 0.5, high: 0.6, wander: 0.4 }, moment: { alone: false }, chord, chords,
  range: { low: 52, high: 91 }, rings: habits.some(ofStrings), seconds: 7, heard: [],
  moves: Array.from({ length: 7 }, (_, from) => Array.from({ length: 7 }, (_u, to) => (Math.abs(from - to) === 1 ? 4 : 1))),
});
const figures = (habits: readonly Habit[], chord = chords[0]!, count = 60): Figure[] => Array.from({ length: count }, (_, i) => makeFigure(asked(habits, chord), new Random(`habit ${i}`))).filter((f) => f !== null);
/** What a habit put beside the tune. */
const added = ({ notes, melody }: Figure) => notes.filter((n) => !melody.some((m) => m.at === n.at && m.midi === n.midi));

describe('the habits of a player (ft_1_82 rule 20)', () => {
  it.each(HABITS)('ft_1_82.AC24 %s stays in the scale, the instrument and the time, and changes no note of the tune', (habit) => {
    let heard = 0;
    for (const chord of chords) {
      const scale = sceneScale(asked([habit], chord)), plain = Array.from({ length: 60 }, (_, i) => makeFigure({ ...asked([habit], chord), habits: undefined }, new Random(`habit ${i}`)));
      figures([habit], chord).forEach((figure, i) => {
        expect(figure.said).toBe(plain[i]!.said);
        expect(figure.melody).toEqual(plain[i]!.melody);
        expect(figure.notes[0]!.at).toBe(0);
        // a note leaned on comes late by its share, every other note of the tune where it was
        const late = habit === 'lean' ? HABIT_RULES.lean.longest : 0;
        for (const m of figure.melody) expect(figure.notes.some((n) => n.midi === m.midi && n.at >= m.at - 1e-9 && n.at <= m.at + late + 1e-9), figure.said).toBe(true);
        for (const n of figure.notes) {
          expect(scale, figure.said).toContain(n.midi);
          expect(n.at).toBeGreaterThanOrEqual(0);
          expect(n.length).toBeGreaterThan(0.02);
          expect(n.at + n.length).toBeLessThanOrEqual(7.0001);
        }
        if (JSON.stringify(figure.notes) !== JSON.stringify(plain[i]!.notes)) heard++;
      });
    }
    expect(heard).toBeGreaterThan(15);
  });

  it.each(HABITS)('ft_1_82.AC24 %s never rubs against the tune nor drowns it', (habit) => {
    for (const figure of chords.flatMap((chord) => figures([habit], chord))) {
      const loudest = Math.max(...figure.melody.map((n) => n.level));
      const tune = figure.notes.filter((n) => figure.melody.some((m) => m.at === n.at && m.midi === n.midi));
      for (const n of added(figure)) {
        expect(n.level).toBeLessThanOrEqual(loudest);
        for (const t of tune) if ([1, 11].includes(pitchClass(t.midi - n.midi))) expect(Math.min(t.at + t.length, n.at + n.length) - Math.max(t.at, n.at), figure.said).toBeLessThanOrEqual(HABIT_RULES.rub + 0.01);
      }
    }
  });

  it('ft_1_82.AC24 a slurred note follows the one it is slurred out of', () => {
    for (const { notes } of figures(['turn', 'tongue', 'call', 'run', 'echo', 'thirds', 'drone', 'dance', 'vamp'])) notes.forEach((n, i) => { if (n.slur) expect(n.at).toBeGreaterThan(notes[i - 1]!.at); });
  });

  it.each(HABITS)('ft_1_82.AC24 %s puts nothing into a tune from the student', (habit) => {
    const heardFrom = [{ ...sayings.lines[0]!, tune: 'yours:x' }];
    let played = 0;
    for (let i = 0; i < 200; i++) {
      const figure = makeFigure({ ...asked([habit]), heardFrom }, new Random(`yours ${i}`));
      if (figure?.tune !== 'yours:x') continue;
      played++;
      for (const m of figure.melody) expect(figure.notes.some((n) => n.at === m.at && n.midi === m.midi && n.slide === undefined)).toBe(true);
      if (isTouch(habit)) expect(figure.notes).toHaveLength(figure.melody.length);
    }
    expect(played).toBeGreaterThan(5);
  });

  it('ft_1_82.AC24 one whom another joins plays the tune without what would crowd the other', () => {
    for (const { beside, melody } of figures(['call', 'run', 'echo', 'thirds', 'drone', 'dance', 'vamp'])) expect(beside.map((n) => [n.at, n.midi])).toEqual(melody.map((n) => [n.at, n.midi]));
    for (const { beside, notes } of figures(['roll', 'thumb'])) expect(beside).toEqual(notes);
  });

  it('ft_1_82.AC24 the fiddle leans on an open string, the harp sweeps past the tune, the thumb goes between two strings', () => {
    const drones = Array.from({ length: 60 }, (_, i) => makeFigure({ ...asked(['drone']), manner: { ...asked([]).manner, high: 0.2 } }, new Random(`drone ${i}`))!).flatMap(added).map((n) => n.midi);
    expect(drones.length).toBeGreaterThan(20);
    expect(drones.every((m) => (HABIT_RULES.drone.strings as readonly number[]).includes(m))).toBe(true);
    expect(figures(['sweep']).filter((f) => Math.max(...added(f).map((n) => n.midi)) > Math.max(...f.melody.map((n) => n.midi))).length).toBeGreaterThan(20);
    for (const f of figures(['thumb'])) expect(new Set(added(f).map((n) => n.midi)).size).toBeGreaterThan(1);
  });

  it('ft_1_82.AC24 a quick note into a note of the tune is taken from the one before, so the tune keeps its time', () => {
    const tune = [60, 67, 67, 64, 60].map((midi, i) => ({ at: i * 0.6, length: i < 4 ? 0.6 : 3, midi, level: 0.5, slur: i > 0 && i !== 2 }));
    for (const kind of ['grace', 'pass'] as const) {
      let quick = 0;
      for (let i = 0; i < 40; i++) {
        const { notes, did } = touched(tune, tune.length, [kind], [60, 62, 64, 65, 67, 69], new Random(`quick ${i}`));
        for (const t of tune) expect(notes.some((n) => n.midi === t.midi && Math.abs(n.at - t.at) < 1e-9)).toBe(true);
        notes.forEach((n, k) => { if (k > 0) expect(notes[k - 1]!.at + notes[k - 1]!.length).toBeLessThanOrEqual(n.at + 1e-9); });
        quick += notes.length - tune.length;
        expect(did).toEqual(notes.length > tune.length ? [kind] : []);
      }
      expect(quick).toBeGreaterThan(15);
      expect(quick).toBeLessThan(40 * 3);
    }
  });

  it('ft_1_82.AC24 a signal is struck on the first long note, not on a later, longer one', () => {
    const tune = [[60, 0.4], [64, 0.8], [62, 0.4], [60, 3]].map(([midi, length], i, all) => ({ at: all.slice(0, i).reduce((sum, [, l]) => sum + l!, 0), length: length!, midi: midi!, level: 0.5, slur: i > 0 }));
    const struck = Array.from({ length: 40 }, (_, i) => touched(tune, 4, ['tongue'], [60, 62, 64, 65], new Random(`signal ${i}`)).notes).filter((notes) => notes.length > 4);
    expect(struck.length).toBeGreaterThan(15);
    for (const notes of struck) expect(notes.filter((n) => n.midi === 64)).toHaveLength(3);
  });

  it('ft_1_82.AC26 a tune begins plainer than it goes on', () => {
    const after = { tune: 'call', line: 0, midi: 72 };
    const share = (more: Partial<FigureRequest>) => {
      const all = Array.from({ length: 200 }, (_, i) => makeFigure({ ...asked(['grace', 'run', 'drone', 'turn']), habits: (['grace', 'run', 'drone', 'turn'] as const).map((is) => ({ is, likely: 1 })), ...more }, new Random(`grows ${i}`))).filter((f) => f !== null);
      return { first: all.filter((f) => f.line === 0), later: all.filter((f) => f.line === 1) };
    };
    const mean = (all: readonly Figure[]) => all.reduce((sum, f) => sum + f.did.length, 0) / all.length;
    expect(mean(share({ after }).later)).toBeGreaterThan(mean(share({}).first) * 1.25);
  });

  it('ft_1_82.AC34 rain changes what comes, but not in a storm', () => {
    const habits: CharacterHabit[] = [{ is: 'echo', rain: 2, storm: 0.5 }, { is: 'trill', rain: 0 }];
    const likely = (now: NonNullable<Parameters<typeof habitsNow>[1]['now']>) => habitsNow(habits, { now, alone: true });
    expect(likely({ phase: 'day', wind: 0, weather: 'rain' })).toEqual([{ is: 'echo', likely: 2 }]);
    expect(likely({ phase: 'day', wind: 3, weather: 'rain' })).toEqual([{ is: 'echo', likely: 0.5 }, { is: 'trill', likely: 1 }]);
  });

  it('ft_1_82.AC26 a habit just heard rests, and the hour, a storm and company change what comes', () => {
    const habits: CharacterHabit[] = [{ is: 'echo', night: 1.5, storm: 0 }, { is: 'drone', company: 0.5 }];
    const now = (phase: 'day' | 'night', wind: 1 | 3 = 1) => ({ phase, wind });
    const names = (of: Parameters<typeof habitsNow>[1]) => habitsNow(habits, of).map(({ is, likely }) => `${is} ${likely}`);
    expect(names({ now: now('day'), alone: true })).toEqual(['echo 1', 'drone 1']);
    expect(names({ now: now('night'), alone: false })).toEqual(['echo 1.5', 'drone 0.5']);
    expect(names({ now: now('night', 3), alone: true })).toEqual(['drone 1']);
    expect(names({ now: undefined, alone: true, done: [['drone'], ['echo']] })).toEqual(['drone 1']);
    expect(names({ now: undefined, alone: true, done: [['echo'], ['drone']] })).toEqual(['echo 1', 'drone 1']);
  });
});
