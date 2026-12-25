// Covers ft_1_43 rule 5, ft_1_43.AC3, core_16 rules 1 and 2.
import { describe, expect, it } from 'vitest';
import { checkPlan, planSchema, type Plan } from '../plans/plan';
import { addBox, boxOf, canGive, editPlan, joinBoxes, nameBox, namePlan, newPlan, partBoxes, planLacks, removeBox, removePlan, setRounds, setUnit, setWayTest, studioPlan, type NewBox, type Place } from './planBoard';
import { emptyStudio, studioSchema } from './studio';

const empty: Plan = { schemaVersion: 1, id: 'my-plan', nodes: [], links: [] };
const lesson = (ref: string): NewBox => ({ kind: 'lesson', ref });
const built = (...boxes: [NewBox, Place][]): Plan => boxes.reduce((plan, [box, place]) => addBox(plan, box, place).plan, empty);
const ways = (plan: Plan) => plan.links.map((l) => `${l.from}>${l.to}`);
const chain = built([lesson('a'), null], [lesson('b'), { after: 'a' }], [lesson('c'), { after: 'b' }]);

describe('the boxes of a plan (ft_1_43 rule 5)', () => {
  it('a box is added after the chosen one, or between two, and stands after it in the plan\'s order', () => {
    const between = addBox(chain, { kind: 'piece', ref: 'tune' }, { between: { from: 'a', to: 'b' } }).plan;
    expect(ways(between)).toEqual(['a>tune', 'tune>b', 'b>c']);
    expect(between.nodes.map((n) => n.id)).toEqual(['a', 'tune', 'b', 'c']);
    expect(ways(addBox(chain, lesson('d'), { after: 'a' }).plan)).toEqual(['a>b', 'b>c', 'a>d']);
    expect(addBox(chain, lesson('a'), null).id).toBe('a-2');
  });

  it('a box added to a unit goes in it; one added after a box in a unit stands in that unit; a unit never stands in a unit', () => {
    const plan = built([{ kind: 'group' }, null], [lesson('a'), { after: 'unit' }], [lesson('b'), { after: 'a' }], [{ kind: 'group' }, { after: 'b' }], [lesson('c'), { after: 'unit-2' }]);
    expect(plan.nodes.map((n) => [n.id, n.group])).toEqual([['unit', undefined], ['a', 'unit'], ['b', 'unit'], ['unit-2', undefined], ['c', 'unit-2']]);
    expect(ways(plan)).toEqual(['a>b', 'unit>unit-2']);
    expect(() => checkPlan(plan)).not.toThrow();
  });

  it('a box taken out joins what stood before and after it; a unit taken out leaves its boxes', () => {
    expect(ways(removeBox(chain, 'b'))).toEqual(['a>c']);
    const unit = built([{ kind: 'group' }, null], [lesson('a'), { after: 'unit' }]);
    expect(removeBox(unit, 'unit').nodes).toEqual([{ id: 'a', kind: 'lesson', ref: 'a' }]);
  });

  it('ft_1_43.AC3 a way that would close a loop is refused with the loop, also through a unit', () => {
    const refused = joinBoxes(chain, 'c', 'a');
    expect(refused.plan).toBe(chain);
    expect([...refused.loop!].sort()).toEqual(['a', 'a', 'b', 'c'].sort());
    const units = built([{ kind: 'group' }, null], [lesson('a'), { after: 'unit' }], [lesson('b'), null]);
    const after = joinBoxes(units, 'unit', 'b').plan;
    expect(joinBoxes(after, 'b', 'a').loop).toContain('unit');
    expect(setUnit(after, 'b', 'unit').loop).toContain('unit');
    expect(joinBoxes(units, 'a', 'unit').loop).toEqual(['a', 'unit', 'a']);
    expect(joinBoxes(chain, 'a', 'b')).toEqual({ plan: chain, loop: null });
    expect(ways(joinBoxes(chain, 'a', 'c').plan)).toEqual(['a>b', 'b>c', 'a>c']);
    expect(ways(partBoxes(chain, 'a', 'b'))).toEqual(['b>c']);
  });

  it('a box is named, a trainer\'s rounds stay within what a plan may ask, a way may ask a test', () => {
    expect(boxOf(nameBox(chain, 'a', ' Start '), 'a')!.title).toBe('Start');
    expect(boxOf(nameBox(nameBox(chain, 'a', 'Start'), 'a', ''), 'a')).not.toHaveProperty('title');
    const ear = built([{ kind: 'trainer', ref: 'ear', plays: 3 }, null]);
    expect([0, 4, 99].map((n) => boxOf(setRounds(ear, 'ear', n), 'ear')!.plays)).toEqual([1, 4, 10]);
    const tested = setWayTest(chain, 'a', 'b', 'steps');
    expect([tested.links[0]!.test, setWayTest(tested, 'a', 'b', null)]).toEqual(['steps', chain]);
  });
});

describe('whether a plan can be given', () => {
  it('says what it lacks, box by box, and only one that lacks nothing is given', () => {
    const refs = { lessons: new Set(['a', 'b', 'c']) };
    expect(planLacks(empty)).toEqual([{ id: null, why: 'nothing' }]);
    const plan = built([lesson('a'), null], [{ kind: 'group' }, null], [{ kind: 'milestone' }, null], [lesson('old'), null]);
    expect(planLacks(plan, refs)).toEqual([{ id: 'unit', why: 'emptyUnit' }, { id: 'milestone', why: 'prizeFirst' }, { id: 'old', why: 'gone' }]);
    expect([canGive(plan, refs), canGive(chain, refs), canGive({ ...chain, links: [{ from: 'x', to: 'a', kind: 'needs' }] }, refs)]).toEqual([false, true, false]);
  });
});

describe('the teacher\'s plans in the studio', () => {
  it('one is made, copied from a shipped one, named, changed and removed, its id never another\'s', () => {
    let s = newPlan(newPlan(emptyStudio(), 'Autumn'), 'Weeks', { ...chain, id: 'first-weeks', version: 2 });
    expect(s.plans).toEqual([{ ...empty, title: 'Autumn' }, { ...chain, id: 'my-plan-2', title: 'Weeks', template: 'first-weeks', templateVersion: 2 }]);
    expect(studioSchema.safeParse(s).success).toBe(true);
    expect(planSchema.safeParse(s.plans![1]).success).toBe(true);
    s = namePlan(namePlan(s, 'my-plan', 'Winter'), 'my-plan', ' ');
    expect(studioPlan(s, 'my-plan')!.title).toBe('Winter');
    s = removePlan(editPlan(s, 'my-plan', (p) => addBox(p, lesson('a'), null).plan), 'my-plan');
    expect(newPlan(s, 'x').plans!.map((p) => p.id)).toEqual(['my-plan-2', 'my-plan-3']);
  });
});
