import { describe, expect, it } from 'vitest';
import { addNode, canAdd, freeNodeId, freeNodeName, linkTargets, moveNode, moveTo, newSong, removeNode, renameNode, retitle, setBlankBars, setValue, valuesAt, writeBlank } from './edit.ts';
import { resolveSong } from './resolve.ts';
import { songSchema, walkSong, type Song, type SongNode } from './schema.ts';

const blank = (id: string, name = id): SongNode => ({ kind: 'blank', id, name, bars: 8 });
const ids = (song: Song) => walkSong(song.nodes).map(({ node, groupDepth }) => `${'.'.repeat(groupDepth)}${node.id}`);

/** A song of: a, a group g holding b and c, then d. */
function sample(): Song {
  const song = newSong('own-song', 'My song', 'a');
  return {
    ...song,
    nodes: [blank('a'), { kind: 'group', id: 'g', name: 'G', nodes: [blank('b'), blank('c')] }, blank('d')],
  };
}

describe('making and editing a song (ft_1_36 rule 12)', () => {
  it('a new part or group takes the first number no row of the song is named with', () => {
    const song = { ...sample(), nodes: [blank('a', 'Part 1'), { kind: 'group' as const, id: 'g', name: 'Group 2', nodes: [blank('b', 'Part 3')] }] };
    expect(freeNodeName(song, (n) => `Group ${n}`)).toBe('Group 1');
    expect(freeNodeName(song, (n) => `Part ${n}`)).toBe('Part 2');
    expect(freeNodeName({ ...song, nodes: [] }, (n) => `Part ${n}`)).toBe('Part 1');
  });

  it('ft_1_36.AC1 a group is never added deeper than four levels', () => {
    let song: Song = { ...sample(), nodes: [blank('x')] };
    let inside = 'x';
    for (let depth = 1; depth <= 4; depth++) {
      const group: SongNode = { kind: 'group', id: `g${depth}`, name: `G${depth}`, nodes: [blank(`p${depth}`)] };
      const place = depth === 1 ? ('end' as const) : { inside };
      expect(canAdd(song, place, group)).toBe(true);
      song = addNode(song, place, group);
      inside = `g${depth}`;
    }
    expect(canAdd(song, { inside }, { kind: 'group', id: 'g5', name: 'G5', nodes: [blank('p5')] })).toBe(false);
    expect(canAdd(song, { inside }, blank('p6'))).toBe(true);
  });

  it('ft_1_36.AC14 a new song takes its title, the defaults and one blank, and passes the song schema', () => {
    const song = newSong('own-song', 'My song', 'Part');
    expect(song.title).toBe('My song');
    expect({ bpm: song.bpm, key: song.key, meter: song.meter }).toEqual({ bpm: 80, key: { fifths: 0, mode: 'major' }, meter: { num: 4, den: 4 } });
    expect(song.nodes).toHaveLength(1);
    expect(song.nodes[0]).toMatchObject({ kind: 'blank', name: 'Part' });
    expect(song.license).toBe('NaN');
    expect(songSchema.safeParse(song).success).toBe(true);
  });

  it('ft_1_36.AC14 a row is added after a row, inside a group or at the end, with an id the song does not have yet', () => {
    const song = sample();
    expect(freeNodeId(song, 'b')).toBe('b-2');
    expect(freeNodeId(song, 'chorus')).toBe('chorus');
    expect(ids(addNode(song, { after: 'b' }, blank('x')))).toEqual(['a', 'g', '.b', '.x', '.c', 'd']);
    expect(ids(addNode(song, { inside: 'g' }, blank('x')))).toEqual(['a', 'g', '.b', '.c', '.x', 'd']);
    expect(ids(addNode(song, 'end', blank('x')))).toEqual(['a', 'g', '.b', '.c', 'd', 'x']);
    // the song given is left as it was
    expect(ids(song)).toEqual(['a', 'g', '.b', '.c', 'd']);
  });

  it('ft_1_36.AC14 a row moves up, down, into the group above and out of its group; a move that cannot be made gives null', () => {
    const song = sample();
    expect(ids(moveNode(song, 'c', 'up')!)).toEqual(['a', 'g', '.c', '.b', 'd']);
    expect(ids(moveNode(song, 'a', 'down')!)).toEqual(['g', '.b', '.c', 'a', 'd']);
    expect(ids(moveNode(song, 'd', 'into')!)).toEqual(['a', 'g', '.b', '.c', '.d']);
    expect(ids(moveNode(song, 'b', 'out')!)).toEqual(['a', 'g', '.c', 'b', 'd']);
    expect(moveNode(song, 'a', 'up')).toBeNull();
    expect(moveNode(song, 'd', 'down')).toBeNull();
    expect(moveNode(song, 'a', 'into')).toBeNull();
    expect(moveNode(song, 'a', 'out')).toBeNull();
  });

  it('ft_1_36.AC14 a move that would put a link before its piece is refused', () => {
    const song: Song = { ...sample(), nodes: [{ kind: 'piece', id: 'p', piece: 'own-x' }, { kind: 'link', id: 'l', to: 'p' }] };
    expect(moveNode(song, 'l', 'up')).toBeNull();
    expect(moveNode(song, 'p', 'down')).toBeNull();
  });

  it('ft_1_36.AC14 a new title is the song\'s name in every language, its old Estonian title gone', () => {
    const renamed = retitle({ ...newSong('x', 'Old', 'Part'), titles: { et: 'Vana' } }, 'New');
    expect(renamed.title).toBe('New');
    expect(renamed.titles).toBeUndefined();
  });

  it('ft_1_36.AC14 a row is renamed; removed, it takes its links with it; the last row is never removed', () => {
    const song = sample();
    expect(walkSong(renameNode(song, 'g', 'Chorus').nodes).find((n) => n.node.id === 'g')!.node).toMatchObject({ name: 'Chorus' });
    expect(ids(removeNode(song, 'g')!)).toEqual(['a', 'd']);
    const linked: Song = { ...song, nodes: [{ kind: 'piece', id: 'p', piece: 'own-x' }, blank('a'), { kind: 'link', id: 'l', to: 'p' }] };
    expect(ids(removeNode(linked, 'p')!)).toEqual(['a']);
    expect(removeNode({ ...song, nodes: [blank('a')] }, 'a')).toBeNull();
  });
});

describe('values and written parts (ft_1_36 rules 3, 11 and 12)', () => {
  it('ft_1_36.AC14 a row takes its own tempo, key or meter, and Follow the song clears it; with no row the song\'s own default changes', () => {
    const song = sample();
    const own = setValue(song, 'b', 'bpm', 100);
    expect(walkSong(own.nodes).find((n) => n.node.id === 'b')!.node).toMatchObject({ bpm: 100 });
    const followed = setValue(own, 'b', 'bpm', undefined);
    expect('bpm' in walkSong(followed.nodes).find((n) => n.node.id === 'b')!.node).toBe(false);
    expect(setValue(song, null, 'key', { fifths: 1, mode: 'major' }).key).toEqual({ fifths: 1, mode: 'major' });
    expect(setValue(song, null, 'meter', undefined).meter).toEqual(song.meter);
  });

  it('ft_1_36.AC15 a written blank becomes a piece node with the same id, name, labels and own values', () => {
    const song: Song = { ...sample(), nodes: [{ kind: 'blank', id: 'chorus', name: 'Chorus', bars: 8, labels: ['chorus'], bpm: 90 }] };
    const written = writeBlank(song, 'chorus', 'own-chorus');
    expect(written.nodes[0]).toEqual({ kind: 'piece', id: 'chorus', piece: 'own-chorus', name: 'Chorus', labels: ['chorus'], bpm: 90 });
    expect(songSchema.safeParse(written).success).toBe(true);
    // a node that is no blank stays as it is
    expect(writeBlank(written, 'chorus', 'own-other')).toEqual(written);
  });
});

describe('a new piece and a link at a place (ft_1_36 rules 1 and 17)', () => {
  const facts = () => ({ title: 'X', bars: 4, bpm: 80, key: { fifths: 0, mode: 'major' as const }, meter: { num: 4, den: 4 }, phrases: [] });
  /** a, a group g (its own tempo 100) holding the piece p, then the piece q. */
  function placed(): Song {
    return { ...sample(), nodes: [blank('a'), { kind: 'group', id: 'g', name: 'G', bpm: 100, nodes: [{ kind: 'piece', id: 'p', piece: 'own-p' }] }, { kind: 'piece', id: 'q', piece: 'own-q' }] };
  }

  it('ft_1_36.AC21 a new piece takes the values of its place: after a row what that row follows, inside a group the group\'s, at the end the song\'s', () => {
    const song = placed();
    const rows = resolveSong(song, facts).rows;
    expect(valuesAt(song, rows, { after: 'p' }).bpm).toBe(100);
    expect(valuesAt(song, rows, { inside: 'g' }).bpm).toBe(100);
    expect(valuesAt(song, rows, { after: 'g' }).bpm).toBe(80);
    expect(valuesAt(song, rows, 'end').bpm).toBe(80);
  });

  it('ft_1_36.AC21 a link may play only a piece before its place, a group\'s own pieces included after the group', () => {
    const rows = resolveSong(placed(), facts).rows;
    expect(linkTargets(rows, { after: 'a' }).map((r) => r.id)).toEqual([]);
    expect(linkTargets(rows, { after: 'g' }).map((r) => r.id)).toEqual(['p']);
    expect(linkTargets(rows, { inside: 'g' }).map((r) => r.id)).toEqual(['p']);
    expect(linkTargets(rows, 'end').map((r) => r.id)).toEqual(['p', 'q']);
    expect(linkTargets(rows, { after: 'gone' })).toEqual([]);
  });

  it('ft_1_36.AC14 a row moves to any place in the song, never into itself, before its piece or where it already is', () => {
    const song = sample();
    expect(ids(moveTo(song, 'd', { after: 'a' })!)).toEqual(['a', 'd', 'g', '.b', '.c']);
    expect(ids(moveTo(song, 'a', { inside: 'g' })!)).toEqual(['g', '.b', '.c', '.a', 'd']);
    expect(ids(moveTo(song, 'g', { after: 'd' })!)).toEqual(['a', 'd', 'g', '.b', '.c']);
    expect(moveTo(song, 'g', { inside: 'g' })).toBeNull();
    expect(moveTo(song, 'g', { after: 'b' })).toBeNull();
    expect(moveTo(song, 'd', { after: 'g' })).toBeNull();
    expect(moveTo(song, 'd', { inside: 'a' })).toBeNull();
    const linked: Song = { ...song, nodes: [blank('a'), { kind: 'piece', id: 'p', piece: 'own-x' }, { kind: 'link', id: 'l', to: 'p' }] };
    expect(moveTo(linked, 'l', { after: 'a' })).toBeNull();
  });

  it('ft_1_36.AC14 a blank takes another planned length', () => {
    expect(setBlankBars(sample(), 'b', 16).nodes[1]).toMatchObject({ nodes: [{ id: 'b', bars: 16 }, { id: 'c', bars: 8 }] });
  });

  it('ft_1_36.AC15 a blank longer than a piece can be keeps the bars left as a blank after the piece', () => {
    const song = setBlankBars(sample(), 'a', 40);
    expect(writeBlank(song, 'a', 'own-x', 32).nodes.slice(0, 2)).toEqual([
      { kind: 'piece', id: 'a', piece: 'own-x', name: 'a' }, { kind: 'blank', id: 'a-2', name: 'a', bars: 8 },
    ]);
    expect(writeBlank(song, 'a', 'own-x', 40).nodes).toHaveLength(3);
  });
});
