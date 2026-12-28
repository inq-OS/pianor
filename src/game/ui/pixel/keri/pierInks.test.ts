import { describe, expect, it } from 'vitest';
import { runFindings } from '../../../../../tools/art/sceneChecks.ts';
import { lchOf } from '../paint/lab.ts';
import { F, SHARED } from './pierInks.ts';

describe("the pier's own colours", () => {
  it.each(['crag', 'iron', 'rust'] as const)('%s turns towards the light in small steps and keeps its highlight pale', (name) => {
    const day = SHARED.at('day'), hexes = F[name].map((p) => day[p]!).sort((a, b) => lchOf(a).l - lchOf(b).l);
    expect(runFindings(name, hexes, 'material')).toEqual([]);
  });
});
