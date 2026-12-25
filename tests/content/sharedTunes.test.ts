// Every tune a character teaches can be sent to any other (ft_1_95), so any two of them must be able to play it together.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { characterDefSchema } from '../../src/core/character/character';
import { outOfReach } from '../../src/core/band/playing';
import { sharedParts, sharedTune } from '../../src/core/band/sharedTune';
import { pitchClass } from '../../src/core/chart/pitch';
import { songIdOfChart } from '../../src/core/song/chartId';
import { SCENE_VOICES } from '../../src/game/humming';
import { checkPieceFolder, listPieceFolders } from '../../tools/piece/folder';
import { loadLevelsFile } from '../../tools/piece/levels';

const content = join(__dirname, '../../content'), piecesDir = join(content, 'pieces');
const { levels } = loadLevelsFile(join(content, 'curriculum/levels.json'));
const characters = readdirSync(join(content, 'characters')).filter((f) => f.endsWith('.json')).map((f) => characterDefSchema.parse(JSON.parse(readFileSync(join(content, 'characters', f), 'utf8'))));
/** The tunes a character may send on: a whole song stays with the one who teaches it (`carryFacts`). */
const tunesOf = (c: (typeof characters)[number]) => Object.values(c.phrases).flat().filter((id) => songIdOfChart(id) === null);
const taught = new Set(characters.flatMap(tunesOf));
const charts = listPieceFolders(piecesDir).filter((f) => taught.has((JSON.parse(readFileSync(join(piecesDir, f, 'piece.meta.json'), 'utf8')) as { id: string }).id)).map((f) => checkPieceFolder(piecesDir, f, levels).compiled!.chart!);
const teachers = characters.filter((c) => Object.values(c.phrases).flat().length > 0);
const player = (id: string) => { const { instrument, habits } = SCENE_VOICES.find((v) => v.character === id)!; return { character: id, instrument, habits: habits?.map(({ is }) => is) ?? [] }; };

describe('the tunes characters send each other, played by two', () => {
  it('ft_1_95.AC7 every taught tune has something under it for the second to play: a hand of its own, or chords in its meta file', () => {
    expect(charts.map((c) => c.id).sort()).toEqual([...taught].sort());
    expect(charts.filter((c) => sharedParts(c) === null).map((c) => c.id)).toEqual([]);
  });

  it('ft_1_95.AC7 any two play any of them on their own instruments: in reach, not too long, the made second under the tune and never rubbing against it', () => {
    const wrong: string[] = [];
    for (const chart of charts) for (const from of teachers.filter((c) => tunesOf(c).includes(chart.id))) for (const to of teachers) {
      if (to === from) continue;
      const players = [player(from.id), player(to.id)] as const, name = `${chart.id} by ${from.id} and ${to.id}`, tune = sharedTune('x', chart, ...players)!, written = sharedTune('x', chart, { ...players[0], habits: [] }, { ...players[1], habits: [] })!;
      const seconds = tune.stretches.reduce((sum, s) => sum + s.seconds, 0), { both } = sharedParts(chart)!;
      if (seconds > 110) wrong.push(`${name}: ${Math.round(seconds)} s`);
      for (const [i, { plays }] of tune.stretches.entries()) {
        for (const { instrument, notes } of plays) if (outOfReach(instrument, notes.map((n) => n.midi), 0) > 0) wrong.push(`${name} ${i}: ${instrument} is out of its reach`);
        const [lead, second] = plays, under = written.stretches[i]!.plays;
        if (both || !lead || !second) continue;
        for (const n of second.notes) for (const m of lead.notes) if (Math.min(n.at + n.length, m.at + m.length) - Math.max(n.at, m.at) > 0.5 && [1, 11].includes(pitchClass(n.midi - m.midi))) wrong.push(`${name} ${i}: ${n.midi} rubs against ${m.midi}`);
        // the second as it is written; a habit may answer over the tune
        for (const [k, n] of under[1]!.notes.entries()) for (const m of under[0]!.notes) {
          const together = Math.min(n.at + n.length, m.at + m.length) - Math.max(n.at, m.at);
          const risen = m.midi === n.midi && under[1]!.notes[k - 1]?.midi === n.midi - 1; // home from the note under it
          const high = under[1]!.instrument === 'harmonica'; // it has nothing under a tune that goes down to the C it lies above
          if (together > 0.01 && m.midi <= n.midi && !risen && !high) wrong.push(`${name} ${i}: ${n.midi} is not under ${m.midi}`);
        }
      }
    }
    expect([...new Set(wrong)]).toEqual([]);
  });
});
