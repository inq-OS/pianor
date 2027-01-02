// Covers core_14.AC3.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import catalogJson from '../../content/lessons/catalog.json';
import pieceTopicsJson from '../../content/curriculum/piece-topics.json';
import { loadPieceTopics, pieceBarTopics } from '../../src/core/knowledge/pieceTopics';
import { tieLinks } from '../../src/core/chart/ties';
import { catalogTopicIds, loadCatalog } from '../../src/core/lessons/catalog';
import { checkPieceFolder, listPieceFolders } from '../../tools/piece/folder';
import { loadLevelsFile } from '../../tools/piece/levels';

const root = join(__dirname, '../..');
const dir = join(root, 'content/pieces');
const { levels } = loadLevelsFile(join(root, 'content/curriculum/levels.json'));
const table = loadPieceTopics(pieceTopicsJson, new Set(catalogTopicIds(loadCatalog(catalogJson))));

describe('the bar topics of the real pieces (core_14 rule 2)', () => {
  // One test a piece: the book grows, and one test over all of it outgrows its time limit.
  it.each(listPieceFolders(dir))('core_14.AC3 gives every bar with notes of %s to play the staff\'s lines and spaces and its clef, and the piece some rhythm topic', (folder) => {
    const chart = checkPieceFolder(dir, folder, levels).compiled?.chart;
    if (!chart) throw new Error(`${folder} did not compile`);
    const bars = pieceBarTopics(chart, table);
    expect(bars, folder).toHaveLength(chart.bars.length);
    const playTracks = new Set(chart.tracks.filter((t) => t.role === 'play').map((t) => t.id));
    // A bar that only holds a note tied over from the bar before has nothing new to press.
    const { continuations } = tieLinks(chart, playTracks);
    const played = new Set(chart.notes.filter((n, i) => playTracks.has(n.track) && !continuations.has(i)).map((n) => n.bar));
    for (const bar of played) {
      expect(bars[bar], `${folder} bar ${bar}`).toContain('B1');
      expect(bars[bar]!.some((t) => t === 'B2' || t === 'B3'), `${folder} bar ${bar}`).toBe(true);
    }
    expect(bars.flat().some((t) => t.startsWith('C')), folder).toBe(true);
  });
});
