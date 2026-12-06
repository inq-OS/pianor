// Covers core_14.AC1.
import { describe, expect, it } from 'vitest';
import catalogJson from '../../../content/lessons/catalog.json';
import halfStep from '../../../content/lessons/half-step.json';
import majorScale from '../../../content/lessons/major-scale.json';
import wholeStep from '../../../content/lessons/whole-step.json';
import { loadCatalog } from '../lessons/catalog.ts';
import { lessonTopicGraph, loadLessons } from '../lessons/lesson.ts';
import { strings } from '../text/strings.ts';
import { topicGraph } from './topics.ts';

const catalog = loadCatalog(catalogJson);
const known = (key: string) => key in strings;

describe('the topic graph (core_14 rule 1)', () => {
  it('core_14.AC1 is built from the catalog, the lessons\' needs and their encompassing links', () => {
    const graph = lessonTopicGraph(catalog, loadLessons([halfStep, wholeStep, majorScale], catalog, known));
    expect(graph.topics.has('A1')).toBe(true);
    expect(graph.topics.size).toBe(catalog.areas.flatMap((a) => a.topics).length);
    expect(graph.needs.get('E1')).toEqual(['D2', 'D3']);
    expect(graph.needs.get('D2')).toEqual(['D1']);
    expect(graph.needs.get('A1')).toBeUndefined();
    expect(graph.encompasses).toEqual([{ from: 'E1', to: 'D1', weight: 0.5 }, { from: 'E1', to: 'D2', weight: 0.5 }]);
  });

  it('core_14.AC1 a loop of needs fails with the ids of the loop named', () => {
    const build = () => topicGraph(['A1', 'A2', 'A3', 'A4'], [{ topic: 'A1', needs: ['A2'] }, { topic: 'A2', needs: ['A3'] }, { topic: 'A3', needs: ['A1'] }, { topic: 'A4', needs: ['A1'] }], []);
    expect(build).toThrow('a loop of needs: A1 → A2 → A3 → A1');
    expect(() => topicGraph(['A1'], [{ topic: 'A1', needs: ['A1'] }], [])).toThrow('a loop of needs: A1 → A1');
  });

  it('core_14.AC1 a loop of encompassing links fails too, with its ids', () => {
    expect(() => topicGraph(['G1', 'G5'], [], [{ from: 'G5', to: 'G1', weight: 0.5 }, { from: 'G1', to: 'G5', weight: 0.5 }])).toThrow('a loop of encompassing links: G1 → G5 → G1');
  });

  it('core_14.AC1 an unknown id fails with every unknown id named, wherever it stands', () => {
    expect(() => topicGraph(['A1'], [{ topic: 'A1', needs: ['Q99', 'Z1'] }], [{ from: 'Y2', to: 'A1', weight: 1 }])).toThrow('unknown topics: Q99, Z1, Y2');
  });

  it('refuses a weight outside 0 to 1', () => {
    expect(() => topicGraph(['A1', 'A2'], [], [{ from: 'A1', to: 'A2', weight: 1.5 }])).toThrow(/weight/);
  });

  it('core_14.AC1 loading lessons fails on a loop through their needs, naming its ids (ft_1_39 slice 2: the tree is checked)', () => {
    const looped = { ...halfStep, needs: ['E1'] }; // D1 needs E1, E1 needs D2, D2 needs D1
    expect(() => loadLessons([looped, wholeStep, majorScale], catalog, known)).toThrow('a loop of needs: D1 → E1 → D2 → D1');
  });

  it('core_14.AC1 loading lessons fails on an encompassing link to an unknown id', () => {
    expect(() => loadLessons([{ ...majorScale, encompasses: [{ from: 'E1', to: 'D77', weight: 0.5 }] }], catalog, known)).toThrow(/D77/);
  });

  it('a lesson encompasses only from its own topic', () => {
    expect(() => loadLessons([{ ...majorScale, encompasses: [{ from: 'D2', to: 'D1', weight: 0.5 }] }], catalog, known)).toThrow(/from its own topic/);
  });
});
