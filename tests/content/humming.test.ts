// What the shipped characters hum over the shipped music (ft_1_82): each voice's lines are what its tunes give, its call is
// one of them, and over every chord of every tune it finds something to say, in time to be played.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Random } from '../../src/core/random';
import { tunesFileSchema } from '../../src/core/sound/music';
import { ringsOn, voicesFileSchema, type VoiceInstrument } from '../../src/core/sound/sceneVoices';
import { DIALS, humFrom, makeFigure, movesIn, sceneScale, type Dial, type Figure } from '../../src/core/voices';
import { buildSayings } from '../../tools/voices/build';
import { askingIds, loadHumming, voiceIds, voiceTunes } from '../../tools/voices/files';

const read = (path: string): unknown => JSON.parse(readFileSync(join(import.meta.dirname, '../..', path), 'utf8'));
const tunes = tunesFileSchema.parse(read('content/music/tunes.json')).tunes;
const { voices } = voicesFileSchema.parse(read('content/music/voices.json'));
/** The voices a character asks in: their tunes are pieces, checked as pieces are. */
const ASKS = new Set(askingIds());
/** The quarters of a dial (1 to 4) that add little in a book of short lines, which has no more to say there; the two halves of the way still move. */
const SMALL = new Set(['accordionist pace 1', 'scholar talk 4', 'birdwatcher talk 4']);
/** The shipped tunes are gone through so many times for one point of a dial, so that a quarter is measured and not drawn by lot. */
const ROUNDS = [1, 2, 3, 4];
/** The harmonica's lowest note is above most of what the traveler plays, and above nearly all of what the saxophone does, and above much of what the accordion, the clarinet and the trumpet do: the share of their phrases it still finds a second voice to. */
const LOW: Partial<Record<VoiceInstrument, number>> = { nylon: 0.1, accordion: 0.4, clarinet: 0.4, trumpet: 0.4, saxophone: 0.05 };
/** As wide as a harmonica or a small harp. */
const range = { low: 60, high: 86 };

/** Why a tune may not be in a public repository: free only when the US and the EU both let it go, every writer counted (d365). A writer whose death is not known passes only where the tune is so old that it must be over 70 years ago. */
function notFree(source: string, year: number): string[] {
  const published = /published (?:about )?(\d{4})/.exec(source);
  const deaths = [...source.matchAll(/\(died (\d{4})\)/g)].map((m) => Number(m[1]));
  const undated = [...source.matchAll(/\b(?:by|and) (\p{Lu}[^,;(]+?) *(?=[,;(]| and |$)(?!\((?:died \d{4}|death not known)\))/gu)].map((m) => m[1]!);
  return [
    ...undated.map((name) => `EU: no year of death for ${name}`),
    ...(published && year - Number(published[1]) > 95 ? [] : ['US: not published over 95 years ago, or no year named']),
    ...(source.includes('(death not known)') && !(published && year - Number(published[1]) > 200) ? ['EU: a writer who may not be dead over 70 years'] : []),
    ...(deaths.length > 0 && deaths.every((d) => year - d > 70) ? [] : ['EU: a writer not dead over 70 years, or none named']),
  ];
}

describe('the characters\' humming (ft_1_82)', () => {
  it('ft_1_82.AC10 every tune a character only plays is free in the US and in the EU, its writers and its year named', () => {
    expect(notFree('A. Composer (died 1937), arranged by B. Player (died 1960); published 1909', 2026)).toHaveLength(1);
    expect(notFree('traditional; published 1950', 2026)).toHaveLength(2);
    expect(notFree('A. Composer (died 1868), collected by B. Player on his travels; published 1855', 2026)).toHaveLength(1);
    expect(notFree('traditional, collected by A. One and B. Two (died 1900); published 1855', 2026)).toHaveLength(1);
    expect(notFree('A. Composer (death not known), collected by B. Player (died 1937); published 1909', 2026)).toHaveLength(1);
    for (const voice of voiceIds().filter((id) => !ASKS.has(id))) for (const { id, source } of voiceTunes(voice)) expect(notFree(source, new Date().getFullYear()), `${voice}: ${id}`).toEqual([]);
  });

  it('ft_1_82.AC1 every voice\'s lines are what its tunes give (npm run voices:build), its call among them', () => {
    for (const id of voiceIds()) {
      expect(read(`content/voices/${id}/sayings.json`), id).toEqual(buildSayings(id, voiceTunes(id)));
      const { sayings, manner } = loadHumming(id);
      expect(sayings.lines.some((l) => l.tune === manner.call && l.line === 0), id).toBe(true);
    }
  });

  it('ft_1_82.AC2 every chord of the music has a scale of seven notes', () => {
    for (const { id, chords } of tunes) for (const chord of chords) expect(sceneScale({ chord, chords, range: { low: 60, high: 71 } }), id).toHaveLength(7);
  });

  it('ft_1_82.AC2 every character finds figures over every chord, most of them different; alone it says more (ft_1_82.AC5)', () => {
    for (const id of voiceIds()) {
      const humming = { ...loadHumming(id), moves: movesIn(loadHumming(id).sayings), range, rings: ringsOn(voices.find((v) => v.tunes === id)!.instrument), seconds: 7 };
      const notes = [true, false].map((alone) => {
        const heard: string[] = [], begun: string[] = [];
        let after: Figure | undefined;
        const sizes = tunes.flatMap((tune) => tune.chords.map((chord, i) => {
          const figure = makeFigure({ ...humming, moment: { alone }, chord, chords: tune.chords, heard, begun, after }, new Random(`${id} ${tune.id} ${i}`));
          expect(figure, `${id} over ${tune.id} ${i}`).not.toBeNull();
          heard.push(figure!.said);
          if (figure!.tune !== after?.tune) begun.push(figure!.tune);
          after = figure!;
          // the notes of the tune, without what strings pick under it
          return figure!.said.split(' ').length;
        }));
        expect(new Set(heard).size / heard.length, id).toBeGreaterThan(0.5);
        return sizes.reduce((a, b) => a + b, 0) / sizes.length;
      });
      expect(notes[0], id).toBeGreaterThan(notes[1]! + 0.5);
    }
  });

  it.each(voiceIds())('ft_1_82.AC4 every dial is heard over its whole range in the voice of %s: each quarter of the way moves what it names', (id) => {
    const mean = (all: readonly number[]) => all.reduce((a, b) => a + b, 0) / all.length;
    // how much a quarter more of a dial must add at least; the pace and the talk by their ratio
    const heardAs: Record<Dial, [(all: readonly Figure[]) => number, number]> = {
      pace: [(all) => -Math.log(mean(all.flatMap(({ notes }) => notes.slice(1).map((n, i) => n.at - notes[i]!.at)))), 0.05],
      talk: [(all) => Math.log(mean(all.map((f) => f.said.split(' ').length))), 0.01],
      firm: [(all) => mean(all.flatMap((f) => f.notes.map((n) => n.level))), 0.03],
      high: [(all) => mean(all.flatMap((f) => f.notes.map((n) => n.midi))), 0.25],
      wander: [(all) => all.filter((f) => f.way !== 'whole').length / all.length, 0.05],
    };
    // without the strings' picking, so that only the tune is measured
    const humming = { ...loadHumming(id), moves: movesIn(loadHumming(id).sayings), range, rings: false, seconds: 7, moment: { alone: true } };
    for (const dial of DIALS) {
      const [measure, step] = heardAs[dial];
      const at = [0, 0.25, 0.5, 0.75, 1].map((value) => measure(ROUNDS.flatMap((round) => tunes.flatMap((tune) => tune.chords.flatMap((chord, i) => {
        const figure = makeFigure({ ...humming, manner: { ...humming.manner, [dial]: value }, chord, chords: tune.chords, heard: [] }, new Random(`${tune.id} ${i} ${round}`));
        return figure ? [figure] : [];
      })))));
      const all = `${id} ${dial}: ${at.map((y) => y.toFixed(2)).join(' ')}`;
      at.slice(1).forEach((x, i) => {
        if (!SMALL.has(`${id} ${dial} ${i + 1}`)) expect.soft(x - at[i]!, all).toBeGreaterThan(step);
      });
      at.slice(2).forEach((x, i) => expect.soft(x - at[i]!, all).toBeGreaterThan(2 * step));
    }
  });

  it.each(voices.map((lead) => [lead.character, lead] as const))('ft_1_82.AC16 every other character finds a second voice to the phrases of %s over the shipped music, but where the tune lies too low, and it never rubs', (_, lead) => {
    const hum = humFrom(new Map(voiceIds().map((id) => [id, loadHumming(id)])));
    const random = new Random('duets');
    for (const other of voices) {
      if (lead === other) continue;
      let phrases = 0, seconds = 0;
      for (const tune of tunes) for (const chord of tune.chords) {
        const own = hum(lead, { chord, chords: tune.chords, alone: false, seconds: 6.5, heard: [], begun: [], after: undefined, answers: undefined, now: undefined }, () => random.next());
        if (!own) continue;
        phrases++;
        const second = own.second!(other);
        if (!second) continue;
        seconds++;
        expect(chord.notes.map((n) => n % 12), `the end over ${tune.id}`).toContain(second.at(-1)!.midi % 12);
        for (const n of second) for (const m of own.beside!) {
          if (Math.min(n.at + n.length, m.at + m.length) - Math.max(n.at, m.at) > 0.31) expect([1, 11], `${lead.character} and ${other.character}, ${tune.id}`).not.toContain(Math.abs(n.midi - m.midi) % 12);
        }
      }
      const room = (other.instrument === 'harmonica' && LOW[lead.instrument]) || (lead.instrument === 'saxophone' ? 0.6 : 0.7);
      expect(seconds / phrases, `${other.character} under ${lead.character}`).toBeGreaterThan(room);
    }
  });
});
