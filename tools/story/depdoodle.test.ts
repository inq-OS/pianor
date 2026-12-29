import { describe, expect, it } from 'vitest';
import { parseStory } from '../../src/core/story';
import { chartChanges, storyChart, type ChartDoc } from './depdoodle';

const TEXT = `[part boat]
[puzzle shed-marks]
at      = plaza 10 10 20 20
tool    = lamp 1
play    = rhythm 1 1 2
clue.et = Siin.
clue.en = Here.

[wait fog]
at      = plaza 100 10 20 20
after   = shed-marks
clue.et = Udu.
clue.en = Fog.
`;
const files = [['boat.story', TEXT] as const];
const made = () => storyChart(parseStory(files).story, new Map(files));
const edited = (change: (tab: ChartDoc['tabs'][number]) => void): string[] => {
  const doc = structuredClone(made());
  change(doc.tabs[0]!);
  return chartChanges(made(), doc);
};

describe('the story as a DepDoodle chart', () => {
  it('has a box for every puzzle and wait, with its lines, and an arrow for every "after"', () => {
    const tab = made().tabs[0]!;
    expect(tab.nodes.map((n) => [n.id, n.title, n.kind])).toEqual([['shed-marks', 'Shed marks', 'puzzle'], ['fog', 'Fog', 'gate']]);
    expect(tab.nodes[0]!.note).toContain('play = rhythm 1 1 2');
    expect(tab.nodes[0]!.note).not.toContain('after');
    expect(tab.edges.map((e) => [e.from, e.to])).toEqual([['shed-marks', 'fog']]);
    expect(tab.nodes[1]!.x).toBeGreaterThan(tab.nodes[0]!.x);
  });

  it('tells nothing of boxes that were only moved', () => {
    expect(edited((tab) => { tab.nodes[0]!.x += 100; })).toEqual([]);
  });

  it('tells what was added, taken away and rewritten', () => {
    const told = edited((tab) => {
      tab.nodes.push({ ...tab.nodes[0]!, id: 'node-1', title: 'Old net', note: 'play = notes C4' });
      tab.nodes[0]!.note = tab.nodes[0]!.note.replace('rhythm 1 1 2', 'rhythm 2 2');
      tab.edges.splice(0, 1, { ...tab.edges[0]!, from: 'node-1' });
    }).join('\n');
    expect(told).toContain('new: "Old net"');
    expect(told).toContain('- play = rhythm 1 1 2');
    expect(told).toContain('+ play = rhythm 2 2');
    expect(told).toContain('"Fog" now comes after "Old net"');
    expect(told).toContain('"Fog" no longer comes after "Shed marks"');
  });

  it('says plainly what the story cannot hold', () => {
    const told = edited((tab) => {
      tab.nodes[1]!.prerequisiteMode = 'any';
      tab.edges[0]!.consumesToken = true;
      tab.edges[0]!.label = 'key';
    }).join('\n');
    expect(told).toContain('the story cannot say "any one of"');
    expect(told).toContain('the story cannot use a thing up');
    expect(told).toContain('the story does not keep arrow names');
  });
});
