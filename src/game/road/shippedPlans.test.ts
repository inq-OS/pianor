// Covers core_16.AC8 (a shipped milestone and its prize pass the plan's checks) and core_16.AC1 for the shipped plans.
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkPlan } from '../../core/plans/plan';
import { road } from '../../core/plans/road';
import { earnedPrizes } from '../../core/plans/prize';
import { lessonTreeLinks } from '../../core/lessons/path';
import { LESSONS } from '../lessonContent';
import { FIRST_MONTH_PLAN, FIRST_STEPS_PLAN, FIRST_WEEKS_PLAN, MANOUCHE_PLAN, OFFERED_PLANS, PLAN_REFS, SHIPPED_PLANS, STYLES_PLAN } from './shippedPlans';
import { prizesEarnedBy, roadOffer } from './roadData';

describe('the shipped plans (content/curricula/)', () => {
  it('core_16.AC1 each checks against the lessons, tests and items, and names only pieces the game ships', () => {
    for (const plan of SHIPPED_PLANS.values()) {
      expect(() => checkPlan(plan, PLAN_REFS)).not.toThrow();
      for (const n of plan.nodes.filter((x) => x.kind === 'piece')) expect(existsSync(`content/pieces/${n.ref}/piece.meta.json`), n.ref).toBe(true);
    }
  });

  it('core_16.AC10 the first weeks ask where the keys lie, steps and skips, the bass staff, keeping a beat, and one hand\'s single notes of each hand before new music, the ear, and two keys at once', () => {
    const order: string[] = [];
    const done = new Set<string>(), medals: Record<string, string> = {}, tests = new Set<string>();
    for (;;) {
      const at = road(FIRST_WEEKS_PLAN, { medals, done, tests });
      if (at.suggested === null && at.suggestedTest === null) break;
      const next = at.suggested ?? at.suggestedTest!.test;
      order.push(next);
      const node = at.nodes.find((n) => n.id === at.suggested);
      if (node === undefined) tests.add(next);
      else if (node.kind === 'lesson') medals[node.ref!] = 'gold';
      else done.add(node.id);
    }
    expect(order).toEqual(['black-keys', 'fisherman-1', 'white-keys', 'pebble-hop', 'steps-and-skips', 'bass-staff', 'keep-the-beat', 'cave-rumble', 'new-music', 'by-ear', 'chord-steps', 'half-step', 'whole-step', 'steps-test', 'steps-review']);
    expect(earnedPrizes(FIRST_WEEKS_PLAN, road(FIRST_WEEKS_PLAN, { medals, done, tests }))).toEqual([{ milestone: 'first-month', prize: 'road-compass', earnedBy: ['week-4'] }]);
  });

  it('core_16.AC10 the plans given before stay on the road of a student who has one, and are offered no more', () => {
    expect(SHIPPED_PLANS.get('first-steps')).toBe(FIRST_STEPS_PLAN);
    expect(SHIPPED_PLANS.get('first-month')).toBe(FIRST_MONTH_PLAN);
    expect([...OFFERED_PLANS.keys()]).toEqual(['first-weeks', 'lesson-book', 'manouche', 'styles']);
  });

  it('ft_1_58.AC13 the manouche course teaches each idiom before the piece built on it and no lesson before one it needs', () => {
    const order: string[] = [];
    const done = new Set<string>(), medals: Record<string, string> = {};
    for (let next = road(MANOUCHE_PLAN, { medals, done }).suggested; next !== null; next = road(MANOUCHE_PLAN, { medals, done }).suggested) {
      order.push(next);
      const node = MANOUCHE_PLAN.nodes.find((n) => n.id === next)!;
      if (node.kind === 'lesson') medals[node.ref!] = 'gold';
      else done.add(node.id);
    }
    expect(order).toHaveLength(MANOUCHE_PLAN.nodes.filter((n) => n.kind === 'lesson' || n.kind === 'piece').length);
    for (const [lesson, piece] of [['harmonic-minor', 'dark-eyes-beginner'], ['minor-seventh', 'rain-on-the-roof'], ['non-chord-tones', 'round-the-corner'],
      ['sixth-add9-chords', 'six-lanterns'], ['diminished-seventh', 'loose-shutter'], ['accompaniment-patterns', 'night-tram'], ['triplets', 'sparks']]) {
      expect(order.indexOf(lesson!), piece).toBeGreaterThanOrEqual(0);
      expect(order.indexOf(lesson!), piece).toBeLessThan(order.indexOf(piece!));
    }
    for (const { from, to } of lessonTreeLinks(LESSONS)) {
      if (order.includes(from) && order.includes(to)) expect(order.indexOf(from), `${to} needs ${from}`).toBeLessThan(order.indexOf(to));
    }
    // the sevenths are asked one from another, so each stands in the course
    expect(order).toEqual(expect.arrayContaining(['dominant-seventh', 'minor-seventh', 'half-diminished-seventh', 'diminished-seventh']));
    expect(order.slice(-3)).toEqual(['two-guitars', 'corner-cafe', 'dark-eyes']);
  });

  it('ft_1_94.AC9 the course of the styles teaches what a style asks before its first piece, no lesson before one it needs, and each beginner\'s piece before the full one', () => {
    const order: string[] = [];
    const done = new Set<string>(), medals: Record<string, string> = {};
    for (let next = road(STYLES_PLAN, { medals, done }).suggested; next !== null; next = road(STYLES_PLAN, { medals, done }).suggested) {
      order.push(next);
      const node = STYLES_PLAN.nodes.find((n) => n.id === next)!;
      if (node.kind === 'lesson') medals[node.ref!] = 'gold';
      else done.add(node.id);
    }
    expect(order).toHaveLength(STYLES_PLAN.nodes.filter((n) => n.kind === 'lesson' || n.kind === 'piece').length);
    const before = (a: string, b: string) => { expect(order, b).toEqual(expect.arrayContaining([a, b])); expect(order.indexOf(a), b).toBeLessThan(order.indexOf(b)); };
    for (const [lesson, piece] of [['time-signatures', 'barn-floor'], ['dotted-notes', 'barn-floor'], ['dotted-notes', 'warm-sand'], ['syncopation', 'warm-sand'], ['syncopation', 'fire-circle'], ['syncopation', 'quick-kettle'], ['harmonic-minor', 'two-chairs'], ['harmonic-minor', 'button-dance'], ['twelve-bar-blues', 'late-ferry'], ['minor-seventh', 'wet-street']] as const) before(lesson, `${piece}-beginner`);
    const full = order.filter((id) => order.includes(`${id}-beginner`));
    expect(full).toHaveLength(12);
    for (const id of full) before(`${id}-beginner`, id);
    for (const { from, to } of lessonTreeLinks(LESSONS)) if (order.includes(from) && order.includes(to)) before(from, to);
  });

  it('core_16.AC8 the first steps\' milestone gives the compass once all of it is done, naming what was played', () => {
    const medals = { 'half-step': 'gold', 'whole-step': 'gold' };
    const pieces = new Set(['pebble-hop', 'chord-steps', 'cave-rumble', 'steps-review']);
    const without = road(FIRST_STEPS_PLAN, { medals, done: pieces });
    expect(earnedPrizes(FIRST_STEPS_PLAN, without)).toEqual([]);
    const all = road(FIRST_STEPS_PLAN, { medals, done: pieces, tests: new Set(['steps-test']) });
    expect(earnedPrizes(FIRST_STEPS_PLAN, all)).toEqual([{ milestone: 'first-month', prize: 'road-compass', earnedBy: ['stage-2'] }]);
  });

  it('core_16.AC8 the compass\'s tooltip names the nodes its stage held, a group by what is in it', () => {
    const medals = { 'half-step': 'gold', 'whole-step': 'gold' } as const;
    const r = road(FIRST_STEPS_PLAN, { medals, done: new Set(['pebble-hop', 'chord-steps', 'cave-rumble', 'steps-review']), tests: new Set(['steps-test']) });
    const pieces = { find: (id: string) => (id === 'cave-rumble' ? ({ chart: { title: 'Cave Rumble' } } as never) : undefined) };
    expect(prizesEarnedBy([{ plan: FIRST_STEPS_PLAN, road: r } as never], pieces)).toEqual(new Map([['road-compass', 'Whole steps, Cave Rumble, Review']]));
  });
});

describe('Kiur\'s offer from the road (ft_1_45 rule 5)', () => {
  const pieces = { find: () => undefined };
  it('ft_1_45.AC2 offers the first plan\'s next step by its name, passing over the teacher\'s pieces', () => {
    const first = { plan: FIRST_STEPS_PLAN, road: road(FIRST_STEPS_PLAN, {}), due: {} };
    const def = { plan: { ...FIRST_STEPS_PLAN, id: 'default' }, road: road(FIRST_STEPS_PLAN, {}), due: {} };
    expect(roadOffer([def, first], pieces)).toMatchObject({ road: first, name: 'Piece' });
    expect(roadOffer([def], pieces)).toBeNull();
  });
});
