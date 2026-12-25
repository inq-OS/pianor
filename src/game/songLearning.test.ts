import { describe, expect, it } from 'vitest';
import { chartWith } from '../../tests/helpers/charts';
import { DEFAULT_LEARN_SETTINGS, START_PROGRESS, type LearnProgress } from '../core/learn/progress';
import type { GameContext } from './context';
import type { Piece } from './pieceList';
import { SongCatalogue, songChartId } from './songCatalogue';
import { learningOf } from './songLearning';

const pieces = ['a', 'b'].map((id): Piece => ({ chart: { ...chartWith([{ tick: 0, dur: 1920, midi: 60 }]), id, title: id }, status: 'approved', level: 1, unlockLevel: 1, source: 'test' }));
const file = {
  schemaVersion: 1, id: 's', title: 'S', status: 'approved', source: 'original', license: 'CC0-1.0', bpm: 120, key: { fifths: 0, mode: 'major' }, meter: { num: 4, den: 4 },
  nodes: pieces.map((p, i) => ({ kind: 'piece', id: `n${i}`, piece: p.chart.id })),
};

/** Where a player with this progress is in learning the song of pieces a and b. */
function learning(progress: Record<string, Partial<LearnProgress>>) {
  const songs = new SongCatalogue({ files: [file], showDrafts: true, piece: (id) => pieces.find((p) => p.chart.id === id), partsOff: () => [] });
  const profiles = { learnProgressOf: (id: string) => ({ ...START_PROGRESS, ...progress[id] }), learnSettings: DEFAULT_LEARN_SETTINGS };
  const context = { profiles, songs, pieces: { find: (id: string) => pieces.find((p) => p.chart.id === id) } };
  return learningOf(context as unknown as Pick<GameContext, 'profiles' | 'pieces' | 'songs'>, songs.find('s')!);
}

const day = (n: number) => `2000-01-0${n}T10:00:00.000Z`;

describe('learning a song in the game', () => {
  const before = { a: { learnedAt: day(1) }, [songChartId('s')]: { learnedAt: day(3) } };

  it('ft_1_36.AC19 the learned whole is asked again after a part is first learned later, not after a part is learned again', () => {
    expect(learning({ ...before, b: { learnedAt: day(2) } }).done).toBe(true);
    expect(learning({ ...before, b: { learnedAt: day(4) } })).toMatchObject({ done: false, next: { kind: 'whole' } });
    expect(learning({ ...before, b: { learnedAt: day(4), firstLearnedAt: day(2) } }).done).toBe(true);
  });
});
