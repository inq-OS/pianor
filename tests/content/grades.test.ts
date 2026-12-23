// Covers core_08.AC40 and AC41 on the grades the repository holds.
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { joinedScore, pointsOf } from '../../src/core/difficulty';
import { readAnchorsFile } from '../../tools/analysis/anchors';
import { boardRatings, chartOf, gradedPieces, gradeProblems, outsidePlaces, ownScores, readGradesFile } from '../../tools/analysis/pieceGrades';
import { PLACES_FILE, readPlaces } from '../../tools/piece/outsidePlaces';

const root = join(__dirname, '../..');
const grades = readGradesFile(join(root, 'content/grades/grades.json'));
const anchors = readAnchorsFile(join(root, 'content/anchors/anchors.json'));

describe('the exam boards’ grades of our pieces (core_08 rule 26)', () => {
  it('core_08.AC40 the file holds no fault: every grade is of a piece the repository holds', () => {
    expect(gradeProblems(grades, anchors, (id) => chartOf(id, root) !== null)).toEqual([]);
  });

  it('core_08.AC41 the kept places are those of today’s grades and score', () => {
    const pieces = gradedPieces(grades, anchors);
    const scores = ownScores(pieces.flatMap((p) => p.ids), root);
    const today = outsidePlaces(boardRatings(pieces, new Map(pieces.map((p) => [p.ids[0]!, scores.get(p.ids[0]!)!]))), pieces);
    const kept = readPlaces([join(root, PLACES_FILE)]);
    expect([...kept.keys()].sort()).toEqual(Object.keys(today).sort());
    const stale = [...kept].filter(([id, place]) => Math.abs(pointsOf(joinedScore(scores.get(id)!, place)) - pointsOf(joinedScore(scores.get(id)!, today[id]))) > 1).map(([id]) => id);
    expect(stale, 'run `npm run grades:join`').toEqual([]);
  });
});
