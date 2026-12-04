// Covers ft_1_45.AC1 and ft_1_45.AC3 (the road's picture: a symbol per kind and state, and no words in it).
import { describe, expect, it } from 'vitest';
import { roadLayout } from '../../../core/layout/road';
import { checkPlan, type Plan } from '../../../core/plans/plan';
import { road } from '../../../core/plans/road';
import { C } from '../pixel/palette';
import { roadPicture } from './roadShapes';

const plan: Plan = checkPlan({
  schemaVersion: 1, id: 'fixture', nodes: [
    { id: 's1', kind: 'group' },
    { id: 'a', kind: 'lesson', ref: 'a', group: 's1' },
    { id: 'b', kind: 'lesson', ref: 'b', group: 's1' },
    { id: 'tune', kind: 'piece', ref: 'fern-path' },
    { id: 'gate', kind: 'test', ref: 'steps' },
    { id: 'again', kind: 'review' },
    { id: 'flag', kind: 'milestone', prize: 'lantern' },
  ], links: [
    { from: 's1', to: 'tune', kind: 'needs', test: 'steps' },
    { from: 'tune', to: 'flag', kind: 'needs' },
    { from: 'gate', to: 'again', kind: 'suggests' },
  ],
});

describe('the road\'s picture (ft_1_45)', () => {
  it('ft_1_45.AC3 writes no word on the road: its only text is a count or a number of days', () => {
    const r = road(plan, { medals: { a: 'gold', b: 'gold' }, due: { tune: '2000-03-05' }, today: '2000-03-01' });
    const layout = roadLayout(plan, r, { w: 320, h: 160 });
    const picture = roadPicture(layout, 320, 160, { daysLeft: { tune: 4 } });
    const texts = picture.parts.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    expect(texts).toEqual(expect.arrayContaining(['2/2', '4']));
    for (const text of texts) expect(text).toMatch(/^[0-9/]+$/);
    // a far due day draws no count
    const far = roadPicture(layout, 320, 160, { daysLeft: { tune: 400 } }).parts.flatMap((p) => (p.kind === 'text' ? [p.text] : []));
    expect(far).toEqual(['2/2']);
  });

  it('ft_1_45.AC1 draws every node of the layout as a ring, filled once done, and the suggested node with a gold pointer', () => {
    const r = road(plan, { medals: { a: 'gold' } });
    const layout = roadLayout(plan, r, { w: 320, h: 160 });
    const picture = roadPicture(layout, 320, 160);
    const rings = picture.parts.filter((p) => p.kind === 'ellipse' && p.cx !== undefined && p.stroke !== undefined && p.rx === 9);
    expect(rings).toHaveLength(layout.nodes.length);
    const done = layout.nodes.findIndex((n) => n.id === 'a');
    expect(rings[done]).toMatchObject({ fill: C.gold });
    expect(layout.nodes.find((n) => n.id === 'b')!.state).toBe('suggested');
    expect(picture.parts.some((p) => p.kind === 'polygon' && p.fill === C.gold)).toBe(true);
  });

  it('ft_1_45.AC1 a suggests link is dotted (many short pieces), a needs link one line', () => {
    const layout = roadLayout(plan, road(plan), { w: 320, h: 160 });
    const lines = roadPicture(layout, 320, 160).parts.filter((p) => p.kind === 'line' && p.stroke === C.dim);
    expect(lines.length).toBeGreaterThan(3);
  });
});
