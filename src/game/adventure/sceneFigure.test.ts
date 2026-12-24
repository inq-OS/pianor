import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ART_DETAIL } from '../../core/layout/frame';
import { actorDefSchema } from '../../core/scene/actor';
import type { Stance } from '../../core/scene/sceneWalkers';
import { SceneFigure, type FigureStage } from './sceneFigure';

const fisherman = actorDefSchema.parse(JSON.parse(readFileSync(new URL('../../../content/actors/fisherman.json', import.meta.url), 'utf8')));
const figure = new SceneFigure({ area: { x: 0, y: 0, w: 320, h: 180 }, hour: 'day' } as FigureStage, fisherman);
const at: Stance = { x: 300, y: 200, scale: 1, facing: 'right', seen: 'side', walking: false };
const span = (stance: Stance) => { const b = figure.box(stance); return { top: b.y * ART_DETAIL, foot: (b.y + b.h) * ART_DETAIL }; };

describe('the box of a figure in a scene: where it is pressed and what it says stands over (ft_1_24.AC11)', () => {
  it('is lower for one on a log than for one who stands, both down to the ground', () => {
    const stands = span(at), sits = span({ ...at, seat: 'log' });
    expect(sits.top).toBeGreaterThan(stands.top + 10);
    expect(Math.abs(sits.foot - stands.foot)).toBeLessThan(6);
  });

  it('reaches below the seat for one on a ledge, whose legs hang over it, at every size', () => {
    for (const scale of [0.33, 1, 1.5]) {
      const { top, foot } = span({ ...at, scale, seat: 'ledge' });
      expect(foot - at.y).toBeGreaterThan(14 * scale);
      expect(at.y - top).toBeGreaterThan(40 * scale);
    }
  });
});
