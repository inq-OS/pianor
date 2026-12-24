// Covers ft_1_21.AC6 and ft_1_22.AC19 (the level a character tugs at, among those whose piece it may teach).
import { describe, expect, it } from 'vitest';
import type { CharacterDef } from '../../core/character/character';
import type { WorldState } from '../../core/island/worldState';
import type { PieceCatalogue } from '../pieceCatalogue';
import { characterTug } from './characterTug';

const def = { id: 'spirit', phrases: { '1': ['first'], '2': ['second'] } } as unknown as CharacterDef;
const pieces = { find: (id: string) => ({ chart: { id } }) } as unknown as Pick<PieceCatalogue, 'find'>;
const won: WorldState = { flags: [], items: [], teacherVisits: [], met: { spirit: { firstDay: '1998-11-19', lastDay: '1998-11-19', taught: ['first'], tugs: { won: 1, lost: 0, bestLevel: 1 } } } };

describe('the tug a character plays now', () => {
  it('ft_1_21.AC6 is one level above the best won with it', () => {
    expect(characterTug(def, 1, won, pieces, () => true)).toMatchObject({ level: 2, chart: { id: 'second' } });
  });

  it('ft_1_22.AC19 passes over a level whose piece the character may not teach, which nobody could learn with it', () => {
    expect(characterTug(def, 1, won, pieces, (level) => level === 1)).toMatchObject({ level: 1, chart: { id: 'first' } });
    expect(characterTug(def, 1, won, pieces, () => false)).toBeNull();
  });
});
