import { describe, expect, it } from 'vitest';
import { NO_VERSIONS_BY_HAND, withJoined, withSeparated } from '../core/piece/versionsByHand';
import { songVersions, wholeSong } from './songVersions';

const piece = (id: string, title: string, difficulty: number) => ({ chart: { id, title }, difficulty });

describe('the versions of a song a player has', () => {
  it('ft_1_80.AC9 a version turned off here stays with the song when another is separated, as other players have it', () => {
    let record = withJoined(NO_VERSIONS_BY_HAND, ['river', 'stream']);
    const context = (hiddenPieces: string[]) => ({
      pieces: { list: () => [piece('river', 'River', 1), piece('river-full', 'River', 9), piece('stream', 'Stream', 5), piece('part', 'River', 2)] },
      songs: { pieceIds: () => new Set(['part']) }, profiles: { hiddenPieces }, versionsByHand: { now: () => record },
    }) as unknown as Parameters<typeof songVersions>[0];
    const mine = context(['river-full']);
    expect(songVersions(mine).get('river')).toEqual(['river', 'stream']);
    expect(wholeSong(mine, 'river')).toEqual(['river', 'stream', 'river-full']);
    record = withSeparated(record, 'river', wholeSong(mine, 'river').filter((id) => id !== 'river'));
    expect(songVersions(context([])).get('stream')).toEqual(['stream', 'river-full']);
  });
});
