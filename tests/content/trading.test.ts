// Covers ft_1_93.AC1 to AC3: the tunes the characters trade bars over, and what stands on the student's line all through a trade.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import musiciansJson from '../../content/band/musicians.json';
import cellsJson from '../../content/templates/rhythm-cells.json';
import soloCellsJson from '../../content/solo/jazz-cells.json';
import tonalJson from '../../content/bank/tonal-model.json';
import { playedPart } from '../../src/core/band/playing';
import { chordInKey } from '../../src/core/backing/degree';
import { TRADE_BARS } from '../../src/core/backing/phrase';
import { roundOf } from '../../src/core/backing/round';
import { playedBars } from '../../src/core/backing/track';
import { canTrade, Trade } from '../../src/core/backing/trade';
import { VOICE_SAMPLES, type VoiceInstrument } from '../../src/core/sound/sceneVoices';
import { parseTemplates, type RhythmCell } from '../../src/core/templates';
import { loadCells } from '../../src/core/solo/cells';
import { canSolo } from '../../src/core/solo/saxLead';
import { answerLine, answersOver, TRADING, TRADING_BARS, tradeSong } from '../../src/core/trading';
import { formSong } from '../../src/core/trading/form';
import { BAND_DIR, checkBandTune } from '../../tools/piece/band';
import { loadLevelsFile } from '../../tools/piece/levels';

const { levels } = loadLevelsFile('content/curriculum/levels.json');
const content = { cells: parseTemplates(cellsJson).templates as RhythmCell[], moves: tonalJson.counts, widest: 4 };
const songs = musiciansJson.musicians.map(({ character, instrument, tune }) => {
  const chart = checkBandTune(BAND_DIR, tune, levels).pieces.find((p) => p.meta.id === `${tune}-tune`)!.chart;
  return { character, instrument: instrument as VoiceInstrument, chart, song: tradeSong(chart)! };
});

describe('bars traded with a character (ft_1_93)', () => {
  it.each(songs)('ft_1_93.AC3 $character has a tune with chords to trade over, slower than it is played, that comes out even', ({ song, chart }) => {
    expect(TRADING_BARS % playedBars(song.track).length).toBe(0);
    expect(song.track.bpm).toBeLessThan(chart.tempoMap[0]!.bpm);
    expect(canTrade(song.track, content)).toBe(true);
    expect(tradeSong({ ...chart, chords: undefined })).toBeNull();
  });

  it.each(songs)('ft_1_93.AC1 $character plays the tune\'s opening and answers by turns, on notes of its instrument', ({ song, instrument }) => {
    const trade = new Trade(content, 'seed', 'eighth', song.tune), round = roundOf(song.track, null, trade), own = VOICE_SAMPLES[instrument];
    trade.alternates = true;
    const told: string[] = [];
    for (let bar = 0; bar < TRADING_BARS; bar++) {
      trade.notesAt(bar, bar % round.bars, round);
      if (bar % (2 * TRADE_BARS) !== 0) continue;
      const turn = trade.now(bar).game!, chart = trade.written(turn);
      told.push(JSON.stringify(turn.notes));
      const part = playedPart(chart, instrument, 100);
      expect(part.length).toBeGreaterThan(3);
      expect(part.every((n) => n.midi >= Math.min(...own) - 5 && n.midi <= Math.max(...own) + 5)).toBe(true);
    }
    expect(told).toHaveLength(TRADING.answers);
    expect(told[2]).toBe(told[0]);
    expect(new Set([told[0], told[1], told[3]]).size).toBe(3);
  });

  it('ft_1_93.AC1 the border guard\'s saxophone takes up an answer in riffs, in swing over a walking bass', () => {
    const { song } = songs.find(({ character }) => character === 'border-guard')!, riffs = loadCells(soloCellsJson);
    expect(song.track).toMatchObject({ swing: true, feel: 'walk' });
    expect(canSolo(song.track)).toBe(true);
    const told = (blown: boolean) => {
      const trade = new Trade({ ...content, riffs }, 'seed', 'eighth', song.tune, blown), round = roundOf(song.track, null, trade);
      trade.alternates = true;
      return Array.from({ length: 2 * TRADE_BARS + 1 }, (_, bar) => { trade.notesAt(bar, bar % round.bars, round); return bar % (2 * TRADE_BARS) === 0 ? trade.now(bar).game!.notes : null; }).filter((notes) => notes !== null);
    };
    const [opening, riff] = told(true), [same, plain] = told(false);
    expect(opening).toEqual(same);
    expect(riff!.length).toBeGreaterThan(3);
    expect(riff).not.toEqual(plain);
  });

  it('ft_1_83.AC1 the form is heard over the chords as they sound in the tune: a note is home over one and not over the next', () => {
    const { song } = songs.find(({ character }) => character === 'border-guard')!, { beats, tonesAt } = formSong(song.track);
    expect(beats).toBe(4);
    // bar 2 goes from C to G on its last beat; bar 17 is the tune's first again
    expect([tonesAt(1), tonesAt(1.74), tonesAt(1.75), tonesAt(16)].map((tones) => tones.includes(0))).toEqual([true, true, false, false]);
  });

  it.each(songs)('ft_1_93.AC3 the last chord of $character\'s trade is the home of the tune, whatever its mode', ({ song, chart }) => {
    const trade = new Trade(content, 'seed', 'eighth', song.tune), round = roundOf(song.track, null, trade);
    for (let bar = 0; bar < TRADING_BARS; bar++) trade.notesAt(bar, bar % round.bars, round);
    const { tones } = chordInKey(song.track, trade.now(TRADING_BARS - 1).player!.then);
    // by the name of the tune's last chord: a tune may itself end on the third over it (the Coventry Carol)
    const [, letter, sign] = /([A-G])([#b]?)[^\s|]*[\s|]*$/.exec(chart.chords!)!;
    expect(tones[0]).toBe(({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[letter!]! + (sign === '#' ? 1 : sign === 'b' ? 11 : 0)) % 12);
  });

  // the characters rule 1 names; the birdwatcher, the fiddler and the lamp technician are its slice 3
  it.each(songs.filter((s) => ['scholar', 'accordionist', 'fisherman'].includes(s.character)))('ft_1_93.AC4 $character is asked for it in the talk', ({ character }) => {
    const { nodes } = JSON.parse(readFileSync(`content/conversations/${character}.json`, 'utf8')) as { nodes: Record<string, { choices?: { next: string }[]; effects?: object[] }> };
    const trade = Object.keys(nodes).filter((id) => nodes[id]!.effects?.some((e) => 'trade' in e));
    expect(trade).toHaveLength(1);
    expect(Object.values(nodes).some((n) => n.choices?.some((c) => c.next === trade[0]))).toBe(true);
  });

  it('ft_1_93.AC2 the student reads the chords two bars ahead at least, and the answer stays while it is taken up', () => {
    const { song } = songs.find((s) => s.character === 'scholar')!, trade = new Trade(content, 'seed', 'eighth', song.tune), round = roundOf(song.track, null, trade);
    const line = (at: number) => answerLine(trade, song.track, at);
    expect(line(0).hints.length).toBeGreaterThan(0);
    for (let bar = 0; bar < TRADING_BARS; bar++) {
      trade.notesAt(bar, bar % round.bars, round);
      const into = bar % (2 * TRADE_BARS);
      if (into >= TRADE_BARS) {
        trade.press(72, bar);
        trade.release(72, bar + 0.4);
        expect(line(bar + 0.5).chart.notes[0]!.midi).toBe(72);
      }
      if (bar >= 2 * TRADE_BARS && into < TRADING.stays) expect(line(bar)).toMatchObject({ hints: [], turn: { from: bar - into - TRADE_BARS } });
      if (into >= TRADING.stays && into < TRADE_BARS) expect(line(bar)).toMatchObject({ turn: { from: bar - into + TRADE_BARS } });
      expect(line(bar).hints.length > 0).toBe(bar < TRADE_BARS || into >= TRADING.stays);
    }
    expect(line(TRADING_BARS)).toMatchObject({ hints: [], turn: { from: TRADING_BARS - TRADE_BARS } });
    expect([0, 7.9, 8, TRADING_BARS + 1].map(answersOver)).toEqual([0, 0, 1, TRADING.answers]);
  });
});
