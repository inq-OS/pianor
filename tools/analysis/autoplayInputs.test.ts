import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readCheckInputs } from './autoplayInputs';

describe('the auto-player check reads pieces as the game gets them (ft_1_57 rule 9)', () => {
  it('ft_1_57.AC8 compiles a piece folder, walks folders and names a file that does not import with its reason', () => {
    const root = mkdtempSync(join(tmpdir(), 'autoplay-inputs-'));
    const piece = join(root, 'book', 'tune');
    mkdirSync(piece, { recursive: true });
    writeFileSync(join(piece, 'piece.abc'), 'X:1\nM:4/4\nL:1/4\nQ:1/4=90\nK:C\nC D E F |]\n');
    writeFileSync(join(piece, 'piece.meta.json'), JSON.stringify({ id: 'tune', title: 'Tune', level: 1, status: 'draft', hands: ['RH'], phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } }));
    writeFileSync(join(root, 'broken.musicxml'), '<not-a-score/>');
    writeFileSync(join(root, 'notes.txt'), 'ignored');
    const read = readCheckInputs([root]);
    expect(read.pieces.map((p) => p.id)).toEqual(['tune']);
    expect(read.pieces[0]!.chart.notes.map((n) => n.midi)).toEqual([60, 62, 64, 65]);
    expect(read.refused.map((r) => r.id)).toEqual(['broken']);
    expect(read.refused[0]!.reason).toMatch(/MusicXML/);
  });
});
