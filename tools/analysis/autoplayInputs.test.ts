import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pieceFoldersOf, readCheckInputs } from './autoplayInputs';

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

  it('ft_1_57.AC15 shares the pieces among workers: every piece in exactly one share, none read twice', () => {
    const root = mkdtempSync(join(tmpdir(), 'autoplay-shards-'));
    for (const name of ['a', 'b', 'c', 'd', 'e']) {
      const piece = join(root, name);
      mkdirSync(piece);
      writeFileSync(join(piece, 'piece.abc'), 'X:1\nM:4/4\nL:1/4\nQ:1/4=90\nK:C\nC D E F |]\n');
      writeFileSync(join(piece, 'piece.meta.json'), JSON.stringify({ id: name, title: 'Tune', level: 1, status: 'draft', hands: ['RH'], phrases: [], styles: [], tags: [], source: 'synthetic', license: 'CC0-1.0', generator: { kind: 'manual' } }));
    }
    const shares = [0, 1, 2].map((index) => readCheckInputs([root, join(root, 'missing')], { index, count: 3 }));
    expect(shares.flatMap((s) => s.pieces.map((p) => p.id)).sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(shares.map((s) => s.pieces.length + s.refused.length)).toEqual([2, 2, 2]);
  });

  it('ft_1_57.AC8 reads a tune of the band as the pieces its parts are, and its tune with the chords', () => {
    const read = readCheckInputs(['content/band/up-she-rises']);
    expect(read.refused).toEqual([]);
    expect(read.pieces.map((p) => p.id)).toEqual(['tune', 'tune-full', 'second', 'second-full', 'chords', 'chords-full', 'bass', 'bass-full', 'both', 'both-full'].map((part) => `up-she-rises-${part}`));
  });

  it('ft_1_57.AC15 finds the piece folders a change touches, for the check in npm run check', () => {
    const changed = ['content/pieces/ode/piece.abc', 'content/pieces/ode/piece.meta.json', 'content/corpus/czerny-op599/no-12/score.chart.json', 'src/core/judge/wait.ts', 'content/band/up-she-rises/tune.abc', 'content/pieces/README.md', 'content/corpus/czerny-op599/book.json'];
    expect(pieceFoldersOf(changed)).toEqual(['content/band/up-she-rises', 'content/corpus/czerny-op599/no-12', 'content/pieces/ode']);
  });
});
