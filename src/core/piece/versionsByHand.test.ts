import { describe, expect, it } from 'vitest';
import { versionGroups, type VersionPiece } from './versions';
import { NO_VERSIONS_BY_HAND, likelySongs, parseVersionsByHand, serializeVersionsByHand, withJoined, withSeparated } from './versionsByHand';

const piece = (id: string, title: string, points: number | null = 10, composer?: string): VersionPiece => ({ id, title, points, ...(composer ? { composer } : {}) });
const pieces = [piece('river', 'River', 12), piece('river-full', 'River', 40), piece('stream', 'The Stream', 20, 'A. One'), piece('hill', 'Hill', 5, 'B. Two')];

describe('versions joined and separated by hand', () => {
  it('ft_1_80.AC8 joined pieces are one song whatever their titles and composers, easiest first', () => {
    const joined = withJoined(NO_VERSIONS_BY_HAND, ['river', 'river-full', 'stream']);
    expect(versionGroups(pieces, joined).get('stream')).toEqual(['river', 'stream', 'river-full']);
    expect(versionGroups(pieces, joined).has('hill')).toBe(false);
    expect(versionGroups(pieces, withJoined(joined, ['hill', 'stream'])).get('hill')).toEqual(['hill', 'river', 'stream', 'river-full']);
  });

  it('ft_1_80.AC8 one join to one version brings the versions of its title along', () => {
    expect(versionGroups(pieces, withJoined(NO_VERSIONS_BY_HAND, ['river', 'stream'])).get('river-full')).toEqual(['river', 'stream', 'river-full']);
  });

  it('ft_1_80.AC9 a separated piece stands alone though its title is the same, and the rest stay one song', () => {
    const apart = withSeparated(NO_VERSIONS_BY_HAND, 'river', ['river-full']);
    expect(versionGroups(pieces, apart).size).toBe(0);
    const three = withJoined(NO_VERSIONS_BY_HAND, ['river', 'river-full', 'stream']);
    const left = versionGroups(pieces, withSeparated(three, 'river', ['river-full', 'stream']));
    expect(left.has('river')).toBe(false);
    expect(left.get('stream')).toEqual(['stream', 'river-full']);
  });

  it('ft_1_80.AC9 the one that held the others together can leave without parting them', () => {
    const chain = withJoined(withJoined(NO_VERSIONS_BY_HAND, ['river', 'stream']), ['stream', 'hill']);
    expect(versionGroups(pieces, withSeparated(chain, 'stream', ['river', 'river-full', 'hill'])).get('hill')).toEqual(['hill', 'river', 'river-full']);
  });

  it('ft_1_80.AC9 a version that came by its title after the join stays with the song when the joined one leaves', () => {
    const joined = withJoined(NO_VERSIONS_BY_HAND, ['river', 'stream']);
    expect(versionGroups(pieces, withSeparated(joined, 'river', ['stream', 'river-full'])).get('stream')).toEqual(['stream', 'river-full']);
  });

  it('ft_1_80.AC9 separating one of two composers\' pieces makes no song of the other and one that names none', () => {
    const minuets = [piece('m1', 'Minuet', 1, 'A. Bach'), piece('m2', 'Minuet', 2, 'B. Petzold'), piece('m3', 'Minuet', 3)];
    expect(versionGroups(minuets, withSeparated(NO_VERSIONS_BY_HAND, 'm2', [])).size).toBe(0);
  });

  it('ft_1_80.AC9 a separated piece can be joined again, and a join can be taken back', () => {
    const back = withJoined(withSeparated(NO_VERSIONS_BY_HAND, 'river', ['river-full']), ['river', 'river-full']);
    expect(versionGroups(pieces, back).get('river')).toEqual(['river', 'river-full']);
    expect(versionGroups(pieces, withSeparated(withJoined(NO_VERSIONS_BY_HAND, ['hill', 'stream']), 'hill', ['stream'])).has('stream')).toBe(false);
  });

  it('ft_1_80.AC10 the record is read back, and a missing, broken or unknown one changes nothing', () => {
    const record = withSeparated(withJoined(NO_VERSIONS_BY_HAND, ['a', 'b', 'c']), 'c', ['a', 'b']);
    expect(parseVersionsByHand(serializeVersionsByHand(record))).toEqual(record);
    for (const text of [null, '{', '[]', 'null', '{"schemaVersion":2,"joined":[],"apart":[]}', '{"schemaVersion":1,"joined":[[3]],"apart":[]}', '{"schemaVersion":1,"joined":[],"apart":"x"}']) {
      expect(parseVersionsByHand(text)).toEqual(NO_VERSIONS_BY_HAND);
    }
  });

  it('ft_1_80.AC8 the songs most like the piece are offered first, the rest by title, never its own versions', () => {
    const offered = [piece('z', 'Autumn', 1), piece('own', 'River', 1), piece('b', 'Blue River', 1), piece('c', 'Zebra', 1, 'A. One'), piece('d', 'By the River Blue', 1)];
    expect(likelySongs(piece('x', 'Blue River, slowly', 1, 'A. One'), offered, new Set(['own']))).toEqual(['b', 'd', 'c', 'z']);
  });
});
