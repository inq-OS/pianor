// Covers core_14.AC3.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import catalogJson from '../../content/lessons/catalog.json';
import pieceTopicsJson from '../../content/curriculum/piece-topics.json';
import { loadPieceTopics, pieceBarTopics } from '../../src/core/knowledge/pieceTopics';
import { catalogTopicIds, loadCatalog } from '../../src/core/lessons/catalog';
import { checkPieceFolder, listPieceFolders } from '../../tools/piece/folder';
import { loadLevelsFile } from '../../tools/piece/levels';

const root = join(__dirname, '../..');
const dir = join(root, 'content/pieces');
const { levels } = loadLevelsFile(join(root, 'content/curriculum/levels.json'));
const table = loadPieceTopics(pieceTopicsJson, new Set(catalogTopicIds(loadCatalog(catalogJson))));

describe('the bar topics of the real pieces (core_14 rule 2)', () => {
  it('core_14.AC3 gives every bar with notes to play the staff\'s lines and spaces and its clef, and every piece some rhythm topic', () => {
    for (const folder of listPieceFolders(dir)) {
      const chart = checkPieceFolder(dir, folder, levels).compiled?.chart;
      if (!chart) throw new Error(`${folder} did not compile`);
      const bars = pieceBarTopics(chart, table);
      expect(bars, folder).toHaveLength(chart.bars.length);
      const played = new Set(chart.notes.filter((n) => chart.tracks.find((t) => t.id === n.track)?.role === 'play').map((n) => n.bar));
      for (const bar of played) {
        expect(bars[bar], `${folder} bar ${bar}`).toContain('B1');
        expect(bars[bar]!.some((t) => t === 'B2' || t === 'B3'), `${folder} bar ${bar}`).toBe(true);
      }
      expect(bars.flat().some((t) => t.startsWith('C')), folder).toBe(true);
    }
  });
});
