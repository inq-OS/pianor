import { describe, expect, it } from 'vitest';
import cellsJson from '../../../content/templates/rhythm-cells.json';
import progressionsJson from '../../../content/backing/progressions.json';
import soloJson from '../../../content/solo/jazz-cells.json';
import tonalJson from '../../../content/bank/tonal-model.json';
import { pitchClass } from '../chart/pitch';
import { swungTick } from '../chart/swing';
import { PPQ, ticksPerBar } from '../chart/time';
import { Random } from '../random';
import { loadCells } from '../solo/cells';
import { riffLengths } from '../solo/riffTrade';
import { parseTemplates, type RhythmCell } from '../templates';
import { chordInKey, numeralOf, parseNumeral } from './degree';
import { inStyle, trackFrom } from './edit';
import { TRADE_BARS, chordAtTick, makePhrase, tradeCells, type PhraseContent } from './phrase';
import { roundOf, type Round } from './round';
import { loadProgressions, playedBars, type BackingTrack } from './track';
import { Trade, canTrade, emptyTurn, soundingAt, spellOver } from './trade';

const PROGRESSIONS = loadProgressions(progressionsJson);
const named = (id: string) => trackFrom(PROGRESSIONS.find((p) => p.id === id)!);
const content: PhraseContent = { cells: parseTemplates(cellsJson).templates as RhythmCell[], moves: tonalJson.counts, widest: 4 };
const four = named('round-of-four');
const FULL = 4 * PPQ;
const chord = (text: string) => parseNumeral(text)!;

describe('the game\'s four bars (ft_1_81 slice 2)', () => {
  const over = (track: BackingTrack) => playedBars(track).slice(0, TRADE_BARS).map((b) => b.chords);
  const tracks: BackingTrack[] = [
    ...PROGRESSIONS.map((p) => (p.feel ? inStyle(trackFrom(p), p.feel, PROGRESSIONS)! : trackFrom(p))).filter((t) => playedBars(t).length >= TRADE_BARS && canTrade(t, content)),
    { ...named('three-chords'), meter: { num: 3, den: 4 }, fifths: -3 }, { ...named('three-chords'), meter: { num: 6, den: 8 }, fifths: 4 }, { ...named('minor-three'), fifths: 3 },
  ];

  it('ft_1_81.AC10 holds every phrase to its chords: strong and long notes are the chord\'s, the others steps between, and the end asks', () => {
    for (const track of tracks) for (let seed = 0; seed < 8; seed++) {
      const bars = over(track);
      const phrase = makePhrase(track, bars, content, new Random(`${track.sections[0]!.from}-${seed}`))!;
      const own = phrase.map((n) => chordInKey(track, chordAtTick(bars, track.meter, n.tick)).tones.includes(pitchClass(n.midi)));
      const full = ticksPerBar(track.meter, PPQ);
      phrase.forEach((n, i) => {
        if (n.tick % full === 0) expect(own[i]).toBe(true);
        if (own[i]) return;
        for (const other of [phrase[i - 1], phrase[i + 1]]) expect(Math.abs(other!.midi - n.midi)).toBeLessThanOrEqual(2);
      });
      const home = chordInKey(track, { degree: 1, alter: 0, suffix: '' }).tones[0];
      expect(own.at(-1)).toBe(true);
      expect(pitchClass(phrase.at(-1)!.midi)).not.toBe(home);
      expect(phrase.at(-1)!.tick).toBeGreaterThanOrEqual(3 * full);
      expect(phrase.every((n) => n.midi >= 60 && n.midi <= 80)).toBe(true);
    }
  });

  it('gives one phrase for a seed, another for another, and begins with the rhythm it is handed', () => {
    const make = (seed: string, opening?: Parameters<typeof makePhrase>[4]) => makePhrase(four, over(four), content, new Random(seed), opening)!;
    expect(make('a')).toEqual(make('a'));
    expect(make('a')).not.toEqual(make('b'));
    const opening = [{ ticks: 720, rest: false }, { ticks: 240, rest: false }, { ticks: 960, rest: false }];
    expect(make('a', opening).filter((n) => n.tick < FULL).map((n) => [n.tick, n.dur])).toEqual([[0, 720], [720, 240], [960, 960]]);
  });

  it('has nothing to trade with in a meter no rhythm is known in', () => {
    expect(canTrade(four, content)).toBe(true);
    expect(canTrade({ ...four, meter: { num: 9, den: 8 } }, content)).toBe(false);
    expect(tradeCells(content.cells, { num: 2, den: 2 }).length).toBeGreaterThan(0);
  });
});

/** Asks for bars `from` to `to` as the player of the band does, `place` bars into the form. */
function ask(trade: Trade, round: Round, from: number, to: number, place = from): number[] {
  return Array.from({ length: to - from }, (_, i) => trade.notesAt(from + i, (place + i) % round.bars, round).length);
}

/** Plays keys as [key, bar it goes down, bar it comes up], in bars of the play. */
const play = (trade: Trade, keys: readonly (readonly [number, number, number])[]) => {
  for (const [midi, down, up] of keys) {
    trade.press(midi, down);
    trade.release(midi, up);
  }
};

const line = (trade: Trade, who: 'game' | 'player', at: number) => {
  const chart = trade.written(trade.now(at)[who]!, at);
  return chart.notes.map((n) => [n.midi, n.tick, n.dur]);
};

describe('trading bars (ft_1_81 slice 2)', () => {
  const trading = (track = four, grid: 'eighth' | 'sixteenth' = 'eighth') => {
    const trade = new Trade(content, 'seed', grid);
    return { trade, round: roundOf(track, null, trade) };
  };

  it('ft_1_81.AC10 the game plays four bars, then keeps silent for four, round after round', () => {
    const { trade, round } = trading();
    const notes = ask(trade, round, 0, 16);
    notes.forEach((n, bar) => (Math.floor(bar / 4) % 2 === 0 ? expect(bar % 4 === 0 ? n : 1).toBeGreaterThan(0) : expect(n).toBe(0)));
    expect([0.5, 3.1, 3.9, 4.1, 8.1].map((at) => { const { turn, countIn } = trade.now(at); return [turn, countIn && [countIn.left, numeralOf(countIn.chord)]]; })).toEqual([['game', null], ['game', [4, 'I']], ['game', [1, 'I']], ['player', null], ['game', null]]);
    expect(trade.now(-0.5)).toEqual({ turn: null, bar: null, game: null, player: null, countIn: null });
    // the player's bars stay to be read while the game plays again
    expect(trade.now(9).player!.from).toBe(4);
  });

  it('ft_1_81.AC11 writes the answer as it was played, on the grid, and only the player\'s own bars of it', () => {
    const { trade, round } = trading();
    ask(trade, round, 0, 9);
    // a key in the game's bars, four quarters let go early and a little off the beat, a half, a key after the end
    play(trade, [[60, 2, 2.2], [67, 3.98, 4.15], [69, 4.26, 4.4], [71, 4.49, 4.6], [72, 4.77, 4.95], [74, 5, 5.5], [76, 8.1, 8.2]]);
    expect(line(trade, 'player', 8.5)).toEqual([[67, 0, 480], [69, 480, 480], [71, 960, 480], [72, 1440, 480], [74, 1920, 960]]);
  });

  it('writes a note held now as far as it has lasted, a chord as one, and a low key on the left hand\'s staff', () => {
    const { trade, round } = trading();
    ask(trade, round, 0, 5);
    trade.press(48, 4);
    trade.press(64, 4.01);
    trade.press(67, 4.02);
    expect(line(trade, 'player', 4.5)).toEqual([[64, 0, 960], [67, 0, 960], [48, 0, 960]]);
    expect(trade.written(trade.now(4.5).player!, 4.5).notes.map((n) => n.track)).toEqual(['rh', 'rh', 'lh']);
  });

  it('writes swung eighths even, and plays its own swung', () => {
    const { trade, round } = trading({ ...four, swing: true });
    ask(trade, round, 0, 5);
    const long = 4 + 320 / FULL;
    play(trade, [[67, 4, long], [69, long, 4.25], [71, 4.25, 4.5]]);
    expect(line(trade, 'player', 5)).toEqual([[67, 0, 240], [69, 240, 240], [71, 480, 480]]);
    const quick = new Trade({ ...content, cells: content.cells.filter((c) => c.id === '4-4-e-e-e-e-e-e-e-e') }, 'seed', 'eighth');
    const beat = round.barMs / 4;
    expect(quick.notesAt(0, 0, roundOf({ ...four, swing: true }, null, quick)).slice(0, 3).map((n) => Math.round(n.startMs))).toEqual([0, Math.round((beat * swungTick(240)) / PPQ), Math.round(beat)]);
  });

  it('names the chord the player will begin on while it counts them in, in the next section too', () => {
    const { trade, round } = trading(named('blues'));
    ask(trade, round, 0, 4);
    expect(numeralOf(trade.now(3.5).countIn!.chord)).toBe('IV7');
  });

  it('ft_1_81.AC10 takes up the rhythm the answer began with', () => {
    const { trade, round } = trading();
    ask(trade, round, 0, 8);
    play(trade, [[67, 4, 4.375], [69, 4.375, 4.5], [71, 4.5, 5]]);
    ask(trade, round, 8, 12);
    expect(trade.now(8).game!.notes.filter((n) => n.down < FULL).map((n) => n.down)).toEqual([0, 720, 960]);
  });

  it('ft_1_81.AC10 begins again, the game first, when the chords change or the form jumps, and goes on through a change of tempo or sound', () => {
    const { trade, round } = trading();
    ask(trade, round, 0, 5);
    ask(trade, { ...roundOf({ ...four, bpm: 120, sound: 'piano' }, null, trade) }, 5, 6);
    expect(trade.now(5.5)).toMatchObject({ turn: 'player', player: { from: 4 } });
    const other = roundOf(named('three-chords'), null, trade);
    ask(trade, other, 6, 7);
    expect(trade.now(6.5)).toMatchObject({ turn: 'game', game: { from: 6 } });
    ask(trade, other, 7, 8, 1);
    expect(trade.now(7.5)).toMatchObject({ turn: 'game', game: { from: 7 } });
  });

  it('ft_1_81.AC10 plays a song\'s own tune in its bars, moved to the track\'s key, and leaves the player\'s bars free', () => {
    const { trade } = trading();
    const up = { ...four, fifths: 2 };
    const tune = Array.from({ length: 16 }, (_, i) => ({ tick: i * PPQ, end: (i + 1) * PPQ, midi: 60 + (i % 5) }));
    trade.tune = { key: four, notes: tune };
    const round = roundOf(up, null, trade);
    expect(round.notes.some((n) => n.part === 'tune')).toBe(false);
    expect(ask(trade, round, 0, 8)).toEqual([4, 4, 4, 4, 0, 0, 0, 0]);
    expect(line(trade, 'game', 1).slice(0, 5)).toEqual([0, 1, 2, 3, 4].map((i) => [62 + i, i * PPQ, PPQ]));
    expect(soundingAt(trade.written(trade.now(1).game!), 500)).toEqual([1]);
  });

  it('ft_1_81.AC20 on a saxophone says the very notes the line shows, and leaves a turn that lies too high for it to the piano or guitar', () => {
    const { trade } = trading();
    const track: BackingTrack = { ...four, swing: true };
    const round = roundOf(track, null, trade);
    trade.blown = true;
    const bars = (from: number) => Array.from({ length: 4 }, (_, i) => trade.notesAt(from + i, (from + i) % round.bars, round)).flat();
    const said = bars(0);
    expect(said.map((n) => n.midi)).toEqual(line(trade, 'game', 1).map(([midi]) => midi));
    expect(said.every((n) => n.blown !== undefined)).toBe(true);
    expect(bars(4)).toEqual([]);
    trade.tune = { key: track, notes: Array.from({ length: round.bars * 4 }, (_, i) => ({ tick: i * PPQ, end: (i + 1) * PPQ, midi: 80 + (i % 5) })) };
    const high = bars(8);
    expect(high.map((n) => n.midi).slice(0, 5)).toEqual([80, 81, 82, 83, 84]);
    expect(high.every((n) => n.blown === undefined)).toBe(true);
  });

  it('ft_1_81.AC20 on a saxophone opens with a riff the student reads, then takes up the player\'s rhythm, then has a riff of another rhythm', () => {
    const riffs = loadCells(soloJson).filter((c) => c.role !== 'line' && riffLengths(c));
    const track: BackingTrack = { ...four, swing: true };
    const played = (blown: boolean, reads: PhraseContent = { ...content, riffs }) => {
      const trade = new Trade(reads, 'seed', 'eighth');
      trade.blown = blown;
      const round = roundOf(track, null, trade);
      const lines = [0, 8, 16].map((from) => {
        ask(trade, round, from, from + 4);
        const said = line(trade, 'game', from + 1);
        ask(trade, round, from + 4, from + 8);
        // the answer: a half note and two quarters
        for (const [at, long] of [[0, 0.5], [0.5, 0.25], [0.75, 0.25]] as const) { trade.press(67, from + 4 + at); trade.release(67, from + 4 + at + long * 0.95); }
        return said;
      });
      return lines.map((said) => [0, 2].map((bar) => said.filter(([, tick]) => Math.floor(tick! / FULL) === bar).map(([, tick, dur]) => `${tick! % FULL}:${dur}`).join(' ')));
    };
    const [first, second, third] = played(true);
    expect(first![0]).toBe(first![1]);
    expect(second![0]).toBe('0:960 960:480 1440:480');
    expect(third![0]).toBe(third![1]);
    expect(third![0]).not.toBe(first![0]);
    // the guitar or piano, and a student who reads none of the riffs, keep the made phrase
    expect(played(false)[0]).toEqual(played(true, content)[0]);
    expect(played(false)[0]).not.toEqual(first);
  });

  it('ft_1_81.AC20 trades riffs with a student who reads no more than a third, over the chords that sound, from any bar of a form and round its end', () => {
    const easy = loadCells(soloJson).filter((c) => c.role === 'easy' || (c.role === 'close' && c.notes.every((n) => n.len >= PPQ)));
    for (const id of ['round-of-four', 'home-and-fifth', 'stairs', 'blues', 'minor-swing']) {
      const track: BackingTrack = { ...named(id), swing: true };
      const all = playedBars(track);
      let riffs = 0, begun = 0;
      for (let place = 0; place < all.length; place++) for (let seed = 0; seed < 6; seed++) {
        const trade = new Trade({ ...content, widest: 2, riffs: easy }, `${id}-${seed}`, 'eighth');
        trade.blown = true;
        ask(trade, roundOf(track, null, trade), 0, 4, place);
        const said = line(trade, 'game', 1);
        begun++;
        // the made phrase begins on the beat and fills its bars; a riff's rhythm comes again in the third bar, and its last bar is short
        const rhythm = (bar: number) => said.filter(([, tick]) => Math.floor(tick! / FULL) === bar).map(([, tick, dur]) => `${tick! % FULL}:${dur}`).join(' ');
        if (rhythm(0) !== rhythm(2) || said.at(-1)![1]! + said.at(-1)![2]! > 3 * FULL + 3 * PPQ) continue;
        riffs++;
        for (let bar = 0; bar < TRADE_BARS; bar++) {
          const { tones } = chordInKey(track, all[(place + bar) % all.length]!.chords[0]!.chord);
          const sixth = pitchClass(tones[0]! + 9), seventh = pitchClass(tones[0]! + 10);
          expect(said.filter(([, tick]) => Math.floor(tick! / FULL) === bar).some(([midi]) => [...tones, sixth, seventh].includes(pitchClass(midi!))), `${id} from ${place}, bar ${bar}`).toBe(true);
        }
      }
      expect(riffs / begun, id).toBeGreaterThan(0.6);
    }
  });

  it('stays on a turn\'s last bar when the next turn is asked for late, as after a stutter', () => {
    const { trade, round } = trading();
    ask(trade, round, 0, 4);
    expect([-0.1, 0, 1.5, 3.99, 4.02, 5.3].map((at) => trade.now(at).bar)).toEqual([null, 0, 1, 3, 3, 3]);
    expect(trade.now(4.02).countIn!.left).toBe(1);
  });

  it('ft_1_81.AC11 ends an answer where a change of chords cuts it short', () => {
    const { trade, round } = trading();
    ask(trade, round, 0, 6);
    const other = roundOf(named('three-chords'), null, trade);
    ask(trade, other, 6, 8);
    play(trade, [[67, 4, 4.5], [69, 5.5, 6.4], [71, 6.5, 6.75]]);
    expect(line(trade, 'player', 7)).toEqual([[67, 0, 960], [69, 1.5 * FULL, 960]]);
  });

  it('makes a phrase where the song\'s tune has a triplet, which the line of sixteenths could not show as it sounds', () => {
    const { trade } = trading();
    const third = PPQ / 3;
    const straight = Array.from({ length: 16 }, (_, i) => ({ tick: i * PPQ, end: (i + 1) * PPQ, midi: 96 }));
    const triplet = [0, 1, 2].map((i) => ({ tick: 8 * FULL + i * third, end: 8 * FULL + (i + 1) * third, midi: 96 }));
    trade.tune = { key: four, notes: [...straight, ...triplet, ...straight.slice(1).map((n) => ({ ...n, tick: n.tick + 8 * FULL, end: n.end + 8 * FULL }))] };
    const round = roundOf({ ...four, form: ['A', 'A', 'A'] }, null, trade);
    ask(trade, round, 0, 12);
    expect(trade.now(0).game!.notes.every((n) => n.midi === 96)).toBe(true);
    const made = trade.now(8).game!.notes;
    expect(made.length).toBeGreaterThan(2);
    expect(made.every((n) => n.midi < 96 && n.down % (PPQ / 4) === 0)).toBe(true);
  });

  it('makes a phrase where the song\'s tune lies past the end of the keyboard in the track\'s key, which the line could not show', () => {
    const { trade } = trading();
    const top = Array.from({ length: 16 }, (_, i) => ({ tick: i * PPQ, end: (i + 1) * PPQ, midi: 96 - (i % 5) }));
    const heard = (fifths: number) => {
      trade.tune = { key: four, notes: top };
      const round = roundOf({ ...four, fifths }, null, trade);
      return [ask(trade, round, 0, 4).reduce((sum, n) => sum + n, 0), line(trade, 'game', 1).length, trade.now(1).game!.notes[0]!.midi > 90];
    };
    expect(heard(0)).toEqual([16, 16, true]);
    const [sounds, shown, high] = heard(2);
    expect(shown).toBe(sounds);
    expect(high).toBe(false);
  });

  it('reads swing bar by bar: switched on in the player\'s turn it is written even from there, and the game\'s line follows what is heard', () => {
    const { trade, round } = trading(four, 'sixteenth');
    ask(trade, round, 0, 5);
    ask(trade, roundOf({ ...four, swing: true }, null, trade), 5, 9);
    const long = 5 + 320 / FULL;
    const sixteenth = 1 / 16;
    play(trade, [67, 69, 71, 72].map((midi, i) => [midi, 4 + i * sixteenth, 4 + (i + 1) * sixteenth] as const));
    play(trade, [[71, 5, long], [72, long, 5.25]]);
    // the bar played before the switch stands as it was played
    expect(line(trade, 'player', 8).map(([, tick]) => tick)).toEqual([0, 120, 240, 360, FULL, FULL + 240]);
    const game = trade.now(8.5).game!;
    expect(trade.tickOf(game, 8 + 319 / FULL)).toBeLessThan(240);
    expect(trade.tickOf(game, 8 + 320 / FULL)).toBeCloseTo(240);
  });

  it('spells a key by the chord it is played over, then by the scale and the track\'s other chords', () => {
    const blues = named('blues');
    const name = (track: BackingTrack, over: string, midi: number) => { const s = spellOver(track, chord(over), midi); return `${s.step}${s.alter}${s.octave}`; };
    expect([name(blues, 'I7', 70), name(blues, 'IV7', 63), name(blues, 'IV7', 70), name(blues, 'I7', 66)]).toEqual(['B-14', 'E-14', 'B-14', 'F14']);
    expect(name({ ...named('minor-three'), fifths: -1 }, 'V', 61)).toBe('C14');
    expect([61, 63, 66, 68, 70].map((midi) => name(four, 'I', midi))).toEqual(['C14', 'E-14', 'F14', 'A-14', 'B-14']);
    expect(name({ ...four, fifths: 7 }, 'I', 60)).toBe('B13');
  });
});

describe('a trade with a character (ft_1_93)', () => {
  const tune = { key: four, notes: [60, 62, 64, 65, 67, 65, 64, 62].flatMap((midi, i) => [{ midi, tick: i * FULL / 2, end: (i + 1) * FULL / 2 }]) };
  const track: BackingTrack = { ...four, swing: false };
  const play = (trade: Trade, bars: number, upTo?: (bar: number) => void) => {
    const round = roundOf(track, null, trade);
    for (let bar = 0; bar < bars; bar++) {
      trade.notesAt(bar, bar % round.bars, round);
      upTo?.(bar);
    }
  };
  const made = () => Object.assign(new Trade(content, 'partner', 'eighth', tune), { alternates: true });

  it('ft_1_93.AC1 plays the tune, then takes up the rhythm of the answer, by turns', () => {
    const trade = made(), told: { notes: readonly { midi: number; down: number }[] }[] = [];
    play(trade, 24, (bar) => {
      if (bar % 8 === 0) told.push(trade.now(bar).game!);
      // an answer of a half and two quarters in each of its bars
      if (bar % 8 >= 4) for (const [at, up] of [[0, 0.45], [0.5, 0.7], [0.75, 0.95]] as const) {
        trade.press(64, bar + at);
        trade.release(64, bar + up);
      }
    });
    expect(told[0]!.notes.map((n) => n.midi)).toEqual([60, 62, 64, 65, 67, 65, 64, 62]);
    expect(told[1]!.notes.filter((n) => n.down < FULL).map((n) => n.down)).toEqual([0, FULL / 2, (FULL * 3) / 4]);
    expect(told[2]!.notes).toEqual(told[0]!.notes);
  });

  it('ft_1_93.AC2 shows the notes of the chords where nothing is played yet, and what is played in their place', () => {
    const trade = made();
    play(trade, 5);
    const turn = trade.now(4).player!, tones = turn.bars.map((b) => chordInKey(track, b.chords[0]!.chord).tones);
    const before = trade.guided(turn, 4);
    expect(before.hints).toHaveLength(before.chart.notes.length);
    before.chart.bars.forEach((bar) => {
      const own = before.chart.notes.filter((n) => n.bar === bar.index);
      expect(new Set(own.map((n) => pitchClass(n.midi)))).toEqual(new Set(tones[bar.index]));
      expect(own.every((n) => n.midi >= 60 && n.midi < 72 && n.tick === bar.startTick && n.dur === FULL)).toBe(true);
    });
    trade.press(76, 4);
    trade.release(76, 4.2);
    const after = trade.guided(turn, 4.3), first = after.chart.notes.filter((n) => n.bar === 0);
    expect(first[0]).toMatchObject({ midi: 76, tick: 0 });
    expect(after.hints).not.toContain(0);
    expect(first.slice(1).map((n) => n.tick)).toEqual(tones[0]!.map(() => 2 * PPQ));
    // a bar gone by in silence is empty: nothing in it was the player's
    expect(trade.guided(turn, 5.1).chart.notes.some((n) => n.bar === 0 && n.midi !== 76)).toBe(false);
    expect(trade.guided(turn, 8).hints).toEqual([]);
  });

  it('knows the bars ahead of a turn before it begins', () => {
    const trade = made();
    play(trade, 1);
    const ahead = emptyTurn(track, 4, 4 % playedBars(track).length);
    play(trade, 5);
    expect(trade.now(4).player).toEqual(ahead);
  });
});
