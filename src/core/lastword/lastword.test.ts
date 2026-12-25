import { describe, expect, it } from 'vitest';
import birdCalls from '../../../content/band/bird-calls.json';
import birdSayings from '../../../content/voices/birdwatcher/sayings.json';
import oakVoice from '../../../content/voices/oak-spirit.json';
import { chartSchema } from '../chart';
import { SHIPPED_LADDERS } from '../../../tests/helpers/ladders';
import { Random } from '../random';
import { movesIn, parseSayings, parseVoicePack } from '../voices';
import { birdCallsSchema } from '../band/birdCall';
import {
  askedSong, atFirstTry, atHome, callsOf, chartAfter, deal, emptySheets, isChain, isFound, isMade, keyOf, LAST_WORD, LAST_WORD_RULES, LAST_WORD_STEPS, leftsTurn, lengthsOf, linesChart, makeSong, midiOf, ownsTurn, playOwn, playWord, RHYTHMS, roundOf, songRequest, startFind,
  startMaking, startOf, stepAfter, stepOf, stillOpen, WORD, wordOf, type Find, type Line, type Making, type SongRequest,
} from '.';
import { LineJudge } from './song';

const { moves } = parseVoicePack(oakVoice);
const LADDERS = SHIPPED_LADDERS;
const first: SongRequest = { rhythm: RHYTHMS[0]!, home: 1, low: 0, high: 5, moves, widest: 4, lines: 8 };
const songs = RHYTHMS.map((rhythm, i) => {
  const ask = { ...first, rhythm, high: i % 2 ? 8 : 5 };
  return { ask, song: makeSong(ask, Random.derive('song', i)) };
});
const play = (find: Find, steps: readonly (number | null)[]) => steps.reduce(playWord, find);

describe('the song (ft_1_85.AC1)', () => {
  it('chains: each line begins with the three notes the one before ended on, and no word is called twice', () => {
    for (const { ask, song } of songs) {
      expect(song.lines).toHaveLength(ask.lines);
      expect(isChain(song.lines)).toBe(true);
      const words = song.lines.slice(0, -1).map((l) => String(wordOf(l)));
      expect(new Set(words).size).toBe(words.length);
      for (const w of song.lines.map(wordOf)) expect(new Set(w).size).toBeGreaterThan(1);
    }
  });

  it('stays inside its keys and the widest step, and ends on the home note', () => {
    for (const { ask, song } of songs) {
      const notes = song.lines.flat();
      expect(Math.min(...notes)).toBeGreaterThanOrEqual(ask.low);
      expect(Math.max(...notes)).toBeLessThanOrEqual(ask.high);
      for (const line of song.lines) line.forEach((s, i) => { if (i > 0) expect(Math.abs(s - line[i - 1]!)).toBeLessThanOrEqual(ask.widest); });
      expect((song.lines.at(-1)!.at(-1)! - ask.home) % 7).toBe(0);
    }
  });

  it('is the same for the same seed and another for another', () => {
    const again = makeSong(songs[0]!.ask, Random.derive('song', 0));
    expect(again).toEqual(songs[0]!.song);
    expect(makeSong(songs[0]!.ask, Random.derive('song', 'other')).lines).not.toEqual(again.lines);
  });

  it('is a chart the game can read and play, line by line and whole', () => {
    for (const { ask, song } of songs) {
      const whole = chartSchema.parse(linesChart(song.lines, 0, ask));
      expect(whole.notes).toHaveLength(song.lines.flat().length);
      song.lines.forEach((line, i) => {
        const chart = chartSchema.parse(linesChart([line], i, ask));
        expect(chart.notes.map((n) => stepOf(n.midi))).toEqual([...line]);
        expect(chart.notes.reduce((sum, n) => sum + n.dur, 0)).toBe(chart.bars.at(-1)!.endTick);
        expect(chartAfter(chart, WORD).notes[0]).toEqual(chart.notes[WORD]);
      });
    }
  });
});

describe('the song is worth singing (ft_1_85.AC13)', () => {
  const many = RHYTHMS.flatMap((rhythm, i) => [0, 1, 2, 3, 4, 5].map((k) => { const ask = { ...first, rhythm, high: k % 2 ? 8 : 5 }; return { ask, lines: makeSong(ask, Random.derive('worth', i, k)).lines }; }));
  const share = (good: (typeof many)[number][]) => good.length / many.length;

  it('comes back to how it began in its second half, notes and rhythm', () => {
    const opening = ({ ask, lines }: (typeof many)[number], i: number) => `${lines[i]!.slice(0, 5)}|${lengthsOf(ask.rhythm, i).slice(0, 5)}`;
    expect(share(many.filter((song) => [4, 5, 6, 7].some((i) => opening(song, i) === opening(song, 0))))).toBeGreaterThan(0.85);
  });

  it('seldom stands still on three keys', () => {
    const still = (line: Line) => line.some((_, i) => i + 6 <= line.length && Math.max(...line.slice(i, i + 6)) - Math.min(...line.slice(i, i + 6)) < 3);
    expect(share(many.filter(({ lines }) => lines.some(still)))).toBeLessThan(0.3);
  });

  it('weighs the same notes anew in a line of another rhythm', () => {
    const { rhythm } = songs.find(({ ask }) => ask.rhythm.id === 'waltz')!.ask, ask = { ...first, rhythm }, line = [5, 4, 3, 1, 0, 1, 3, 1], judge = new LineJudge(ask);
    const [says, answers] = [rhythm.lines[0]!, rhythm.lines[1]!], alone = new LineJudge(ask).score(line, answers);
    expect(judge.score(line, says)).not.toBe(alone);
    expect(judge.score(line, answers)).toBe(alone);
  });

  it('lands on its highest note, held or first in a bar', () => {
    const lands = ({ ask, lines }: (typeof many)[number]) => {
      const top = Math.max(...lines.flat()), { num, den } = ask.rhythm.meter;
      return lines.some((line, i) => {
        const lengths = lengthsOf(ask.rhythm, i);
        return line.some((step, k) => step === top && (lengths[k]! >= 960 || lengths.slice(0, k).reduce((sum, n) => sum + n, 0) % ((num * 1920) / den) === 0));
      });
    };
    expect(share(many.filter(lands))).toBeGreaterThan(0.9);
  });

  it('keeps nearly one rhythm only in quarters and halves; else no two lines running have the same, and the opening\'s comes back in a line of the student\'s', () => {
    for (const rhythm of RHYTHMS) {
      const lines = Array.from({ length: 8 }, (_, i) => String(lengthsOf(rhythm, i))), bar = (rhythm.meter.num * 1920) / rhythm.meter.den;
      for (const line of rhythm.lines) {
        expect(line.length).toBeGreaterThanOrEqual(2 * WORD);
        // whole bars, and no note over a bar line
        const ends = line.map((_, k) => line.slice(0, k + 1).reduce((sum, n) => sum + n, 0));
        expect(ends.filter((end) => end % bar === 0)).toEqual(Array.from({ length: ends.at(-1)! / bar }, (_, k) => (k + 1) * bar));
      }
      if (rhythm.id === 'walk') continue;
      expect(new Set(lines).size).toBe(4);
      expect(lines.some((line, i) => line === lines[i + 1])).toBe(false);
      expect(lines[5]).toBe(lines[0]);
      // the student has no less to play than in the plainest song
      const own = rhythm.order.filter((_, i) => i % 2 === 1).reduce((sum, kind) => sum + rhythm.lines[kind]!.length, 0);
      expect(own).toBeGreaterThanOrEqual(28);
    }
  });
});

describe('the song suits the student (ft_1_85.AC2)', () => {
  const ask = (levels: Record<string, number>, seed: number) => songRequest(LADDERS, levels, moves, 8, Random.derive('ask', seed));
  const seeds = Array.from({ length: 12 }, (_, i) => i);

  it('gives a beginner the plainest rhythm on C4 to A4, small steps only', () => {
    for (const seed of seeds) expect(ask({}, seed)).toMatchObject({ rhythm: { id: 'walk' }, low: 0, high: 5, widest: 2 });
  });

  it('grows with the notes read, the note values and the steps, up to E5', () => {
    const values = (level: number) => new Set(seeds.map((s) => ask({ values: level }, s).rhythm.id));
    expect(values(2)).toEqual(new Set(['walk']));
    expect(values(6)).toEqual(new Set(['walk', 'waltz']));
    expect(values(8).size).toBeGreaterThan(3);
    expect(RHYTHMS.map((r) => r.id).filter((id) => !new Set(Array.from({ length: 80 }, (_, k) => ask({ values: 20 }, k).rhythm.id)).has(id))).toEqual([]);
    expect(ask({ 'reading-c4': 4, 'reading-g4': 2 }, 1).high).toBe(6);
    const far = seeds.map((s) => ask({ 'reading-c4': 9, 'reading-g4': 3, 'reading-c5': 8, intervals: 12 }, s));
    expect(far.every((a) => a.high === 9 && a.widest === 4)).toBe(true);
    // the home note is D or A
    expect(new Set(far.map((a) => a.home))).toEqual(new Set([1, 5]));
  });
});

describe('a song for the left hand (ft_1_85.AC10)', () => {
  const both = { 'reading-c4': 7, 'reading-c3': 5, 'reading-g4': 2, 'reading-c5': 8, hands: 2 };
  const ask = songRequest(LADDERS, both, moves, 8, Random.derive('ask', 1), { left: true }), { lines } = songs[0]!.song;

  it('stands an octave lower on the bass staff, no higher than it is read there, and its keys are heard as its own', () => {
    expect(ask).toMatchObject({ left: true, low: 0, high: 7 });
    const right = linesChart(lines, 0, first), left = linesChart(lines, 0, { ...first, left: true });
    expect(left.tracks).toMatchObject([{ hand: 'LH', clef: 'bass' }]);
    expect(left.notes.map((n) => n.midi + 12)).toEqual(right.notes.map((n) => n.midi));
    expect(left.notes.slice(0, lines[0]!.length).map((n) => keyOf(n.midi, { left: true }))).toEqual([...lines[0]!]);
    expect([keyOf(48, { left: true }), keyOf(60, {}), keyOf(60, { left: true }), keyOf(49, { left: true })]).toEqual([0, 0, 7, null]);
  });

  it('comes every other time, never first', () => {
    const song = { kind: LAST_WORD, asked: askedSong('a|b', {}) }, left = { kind: LAST_WORD, asked: askedSong('a|b', { left: true }) }, other = { kind: 'boat-round', asked: 'x' };
    expect([[], [other], [song, other], [song, left, other], [left, song], [{ kind: LAST_WORD }]].map(leftsTurn)).toEqual([false, false, true, false, true, true]);
    // the log keeps only so many songs, so it is not their number that tells
    expect([299, 300].map((n) => leftsTurn([...Array.from({ length: n }, () => left), song]))).toEqual([true, true]);
  });
});

describe('the cards (ft_1_85.AC3)', () => {
  const deals = LAST_WORD_STEPS.flatMap((step) => songs.flatMap(({ ask, song }, s) => [1, 3, 5, 7].map((place) => ({ step, ask, song, place, dealt: deal(song, place, step, ask, Random.derive('deal', step.id, s, place)) }))));

  it('hold the song\'s line and others of the same length, only one beginning with the word, and one more on the same key', () => {
    for (const { song, place, dealt, ask } of deals) {
      const word = String(wordOf(song.lines[place - 1]!));
      expect(dealt.cards).toHaveLength(LAST_WORD_RULES.cards);
      expect(dealt.cards[dealt.right]).toEqual(song.lines[place]);
      expect(dealt.cards.filter((c) => String(startOf(c)) === word)).toHaveLength(1);
      expect(new Set(dealt.cards.map((c) => String(startOf(c)))).size).toBe(dealt.cards.length);
      const same = dealt.cards.filter((c) => c[0] === dealt.cards[dealt.right]![0]);
      expect(same.length).toBeGreaterThan(1);
      for (const card of dealt.cards) {
        expect(card).toHaveLength(song.lines[place]!.length);
        for (const s of card) expect(s >= ask.low && s <= ask.high).toBe(true);
      }
    }
  });

  it('differ in one note on the steps where they are alike, in more on the others', () => {
    for (const { step, dealt } of deals) {
      const own = startOf(dealt.cards[dealt.right]!);
      dealt.cards.forEach((card, i) => {
        if (i === dealt.right) return;
        const differ = startOf(card).filter((s, k) => s !== own[k]).length;
        if (step.alike) expect(differ).toBe(1);
        else expect(differ).toBeGreaterThan(1);
      });
    }
  });

  it('put the right one anywhere', () => {
    expect(new Set(deals.map((d) => d.dealt.right)).size).toBe(LAST_WORD_RULES.cards);
  });
});

describe('finding the line (ft_1_85.AC4)', () => {
  const cards: Line[] = [[2, 3, 4, 3, 2, 1, 0], [2, 1, 0, 1, 2, 3, 2], [4, 3, 2, 1, 0, 1, 2]];
  const start = startFind({ cards, right: 0 });

  it('is done by the three notes of the word, and the cards that no longer fit stand back', () => {
    expect(stillOpen(start)).toEqual([0, 1, 2]);
    const one = play(start, [2]);
    expect(stillOpen(one)).toEqual([0, 1]);
    const found = play(one, [3, 4]);
    expect(isFound(found) && atFirstTry(found)).toBe(true);
    // the keys after it are the line's, not the word's
    expect(playWord(found, 0)).toBe(found);
  });

  it('a wrong key crosses out the card it belongs to and begins the word again; the first try is over', () => {
    const wrong = play(start, [2, 1]);
    expect(wrong).toMatchObject({ played: 0, out: [1], slips: 1 });
    expect(stillOpen(wrong)).toEqual([0, 2]);
    const found = play(wrong, [2, 3, 4]);
    expect(isFound(found)).toBe(true);
    expect(atFirstTry(found)).toBe(false);
  });

  it('a wrong key of no card, or a black one, crosses out nothing', () => {
    expect(play(start, [6])).toMatchObject({ played: 0, out: [], slips: 1 });
    expect(play(start, [null])).toMatchObject({ played: 0, out: [], slips: 1 });
  });

  it('a word begun again on its first note is not a second slip', () => {
    expect(play(start, [2, 3, 2, 3, 4])).toMatchObject({ played: WORD, slips: 1 });
  });
});

describe('the empty sheet and an ending of one\'s own (ft_1_85.AC14)', () => {
  const [{ ask, song }] = songs as [(typeof songs)[number]], own = song.lines[7]!, step = LAST_WORD_STEPS[0]!;

  it('lies among the cards once as a decoy and once for the last line, never on the first', () => {
    const sheets = Array.from({ length: 20 }, (_, i) => emptySheets(8, Random.derive('sheets', i)));
    for (const places of sheets) expect(places.at(-1)).toBe(7);
    expect(new Set(sheets.map(String))).toEqual(new Set(['3,7', '5,7']));
  });

  it('as a decoy leaves the song\'s line on a written card, and on the last line none of the written cards begins with the word', () => {
    for (let i = 0; i < 12; i++) for (const place of [3, 5, 7]) {
      const dealt = deal(song, place, step, ask, Random.derive('empty', i, place), true), word = String(startOf(song.lines[place]!));
      expect(dealt.cards).toHaveLength(LAST_WORD_RULES.cards);
      const written = dealt.cards.filter((_, k) => k !== dealt.empty);
      expect(written.filter((c) => String(startOf(c)) === word)).toHaveLength(place === 7 ? 0 : 1);
      expect(dealt.empty === dealt.right).toBe(place === 7);
      expect(dealt.cards[dealt.right]).toEqual(song.lines[place]);
      // the word is written on it as it is played, so it fits as long as the word goes on
      const found = play(startFind(dealt), startOf(song.lines[place]!));
      expect(isFound(found) && atFirstTry(found) && stillOpen(found).includes(dealt.empty!)).toBe(true);
      // one more written card begins on the word's key, so no single key tells
      expect(written.some((c) => c[0] === song.lines[place]![0] && c !== song.lines[place])).toBe(true);
    }
  });

  it('a wrong key crosses out a written card, never the empty sheet', () => {
    const cards: Line[] = [[2, 3, 4, 1], [2, 1, 0, 1], [4, 3, 2, 1]], wrong = play(startFind({ cards, right: 0, empty: 0 }), [2, 1]);
    expect([wrong.out, stillOpen(wrong)]).toEqual([[1], [0, 2]]);
  });

  it('takes any white key of the song for the notes between, and only the home note for the last', () => {
    const made = (steps: readonly (number | null)[]) => steps.reduce<Making>((m, s) => playOwn(m, s, ask), startMaking(own)), between = own.length - WORD - 1;
    const free = Array.from({ length: between }, (_, i) => i % 6), home = own.at(-1)!;
    expect(startMaking(own).line).toEqual(startOf(own));
    expect(made([ask.low, ask.high]).line).toEqual([...startOf(own), ask.low, ask.high]);
    // a black key, or one the student does not read yet, is not written
    expect(made([null, ask.high + 1, ask.low - 1])).toMatchObject({ line: startOf(own), missed: false });
    const last = made(free);
    expect([atHome(last), isMade(last)]).toEqual([true, false]);
    expect(playOwn(last, home + 1, ask)).toMatchObject({ line: last.line, missed: true });
    const done = made([...free, home]);
    expect([done.line.length, done.missed, isMade(done)]).toEqual([own.length, false, true]);
    expect(playOwn(done, home, ask)).toBe(done);
    expect(made([...free, home + 1, home])).toMatchObject({ line: done.line, missed: true });
  });

  it('comes in every third song at most, never in the first two, whichever hand they were for', () => {
    const plain = { kind: LAST_WORD, asked: askedSong('a|b', {}) }, left = { kind: LAST_WORD, asked: askedSong('a|b', { left: true }) };
    const mine = { kind: LAST_WORD, asked: askedSong('a|b', {}, true) }, leftMine = { kind: LAST_WORD, asked: askedSong('a|b', { left: true }, true) }, other = { kind: 'boat-round', asked: 'x|own' };
    expect([[], [plain, other], [plain, left], [plain, left, other], [mine, plain], [mine, plain, left], [plain, leftMine], [plain, plain, mine]].map(ownsTurn)).toEqual([false, false, true, true, false, true, false, false]);
    expect([leftsTurn([mine]), leftsTurn([leftMine])]).toEqual([true, false]);
  });
});

describe('the steps (ft_1_85.AC5)', () => {
  const cards: Line[] = [[2, 3, 4], [2, 1, 0]];
  const clean = play(startFind({ cards, right: 0 }), [2, 3, 4]), slipped = play(startFind({ cards, right: 0 }), [6, 2, 3, 4]);
  const step = LAST_WORD_STEPS[1]!;

  it('move on after a song with enough lines found at the first try, and never back', () => {
    expect(stepAfter([]).id).toBe('seen');
    const good = roundOf(step, [clean, clean, slipped, clean], false), poor = roundOf(step, [clean, slipped, slipped, clean], false);
    expect(good).toEqual({ kind: LAST_WORD, step: 'seen-alike', of: 4, right: 3, wrong: 1, counted: true });
    expect(poor.counted).toBe(false);
    expect(stepAfter([good]).id).toBe('gone');
    expect(stepAfter([good, poor]).id).toBe('gone');
    expect(stepAfter([poor]).id).toBe('seen-alike');
    expect(stepAfter([{ kind: 'mend', step: 'heard', counted: true }]).id).toBe('seen');
    expect(stepAfter([{ kind: LAST_WORD, step: 'heard-alike', counted: true }]).id).toBe('heard-alike');
  });

  it('a song left early is kept and never counts', () => {
    expect(roundOf(step, [clean, clean, clean], true)).toMatchObject({ of: 3, counted: false, left: true });
  });
});

describe('keys and steps', () => {
  it('a white key is a step from middle C and back, a black one is none', () => {
    for (let s = -5; s <= 14; s++) expect(stepOf(midiOf(s))).toBe(s);
    for (const black of [61, 63, 66, 68, 70, 73]) expect(stepOf(black)).toBeNull();
  });
});

describe('the birdwatcher\'s songs (ft_1_85.AC11)', () => {
  const calls = callsOf(birdCallsSchema.parse(birdCalls).calls), birds = movesIn(parseSayings(birdSayings));
  const far = { 'reading-c4': 9, 'reading-g4': 3, 'reading-c5': 8, intervals: 12, values: 10 };
  const ask = (levels: Record<string, number>, seed: number, left = false) => songRequest(LADDERS, levels, birds, 8, Random.derive('birds', seed), { left, calls });
  const seeds = Array.from({ length: 24 }, (_, i) => i);

  it('opens on a call of a bird tune in C that the student can read, a beginner too, and more of them open up with the levels', () => {
    const heads = (levels: Record<string, number>) => new Set(seeds.map((s) => String(ask(levels, s).head)));
    for (const seed of seeds) expect(ask({}, seed)).toMatchObject({ home: 0, low: 0, high: 5, widest: 2 });
    // the cuckoo's two notes among them
    expect(heads({})).toEqual(new Set(['4,2,4,2', '2,4,2,1,0', '0,0,2,2,1']));
    expect(heads(far).size).toBeGreaterThan(heads({}).size);
    expect(ask({ ...far, 'reading-c3': 5, hands: 2 }, 1, true)).toMatchObject({ left: true, home: 0 });
  });

  it('sings the call first, calls it again after the half as a word to find, and is a chain that ends on C', () => {
    for (const seed of seeds.slice(0, 8)) {
      const asked = ask(seed % 2 ? far : {}, seed), { lines } = makeSong(asked, Random.derive('birds song', seed)), head = asked.head!;
      expect(lines[0]!.slice(0, head.length)).toEqual([...head]);
      expect(isChain(lines)).toBe(true);
      expect(lines.at(-1)!.at(-1)! % 7).toBe(0);
      expect(new Set(lines.slice(0, -1).map((l) => String(wordOf(l)))).size).toBe(7);
      expect(Math.max(...lines.flat())).toBeLessThanOrEqual(asked.high);
      // lines 1, 3, 5 and 7 are the student's
      expect(lines[5]!.slice(0, head.length)).toEqual([...head]);
      expect(lengthsOf(asked.rhythm, 5)).toEqual(lengthsOf(asked.rhythm, 0));
    }
  });

  it('comes half way home at the fourth line in most songs', () => {
    const home = seeds.filter((seed) => makeSong(ask(seed % 2 ? far : {}, seed), Random.derive('birds half', seed)).lines[3]!.at(-1)! % 7 === 0);
    expect(home.length).toBeGreaterThanOrEqual(20);
  });
});
