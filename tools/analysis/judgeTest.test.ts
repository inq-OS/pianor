// Covers the hidden test of a judge of music (core_25 rule 7): the spoiled and harmless copies, the boards, the score, and that
// the old books' own passages seldom hold what the facts call out; and written chords in all of it (rule 10).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { chartFromAbc } from '../../tests/helpers/charts.ts';
import { chartSchema } from '../../src/core/chart/index.ts';
import { parseRates, RARE, ratesOf, readMusic } from '../../src/core/musicality/index.ts';
import { Random } from '../../src/core/random.ts';
import { listCorpus } from '../corpus/corpus.ts';
import { loadLevelsFile } from '../piece/levels.ts';
import { boardAbc, type Mark, parseMarks } from './boardControls.ts';
import { bookPassages, isTuned } from './judgePassages.ts';
import { factsText, judgeBoards, looseAbc, type Passage, parseJudgeKey, RATES_FILE, READ_AT_ONCE, scoreJudge } from './judgeTest.ts';
import { judgePage } from './judgePage.ts';
import { harmless, HARMLESS_KINDS, spoil, SPOIL_KINDS } from './spoils.ts';

let passages: Passage[] = [];
beforeAll(() => {
  // every third piece of the books nothing was tuned on: enough of each kind, in a second or two
  passages = bookPassages(listCorpus('content/corpus').filter((p) => !isTuned(p)).filter((_, i) => i % 3 === 0), loadLevelsFile('content/curriculum/levels.json').levels);
});
const notes = (c: { notes: readonly { tick: number; midi: number; dur: number }[] }) => c.notes.map((n) => `${n.tick}:${n.midi}:${n.dur}`).join(' ');

describe('spoiled and harmless copies (core_25 rule 7)', () => {
  it.each(SPOIL_KINDS)('core_25.AC7 a passage spoiled by "%s" is another, still valid passage of the same bars', (kind) => {
    const made = passages.flatMap((p, i) => { const c = spoil(kind, p.chart, new Random(`${kind}${i}`)); return c ? [{ from: p.chart, to: c }] : []; });
    expect(made.length).toBeGreaterThan(0);
    for (const { from, to } of made.slice(0, 20)) {
      expect(notes(to)).not.toBe(notes(from));
      expect(to.bars).toEqual(from.bars);
      expect(chartSchema.safeParse(to).error?.issues ?? []).toEqual([]);
    }
  });

  it('core_25.AC7 a tune that says its first bar in every bar is not called spoiled by saying it again', () => {
    expect(spoil('dull', chartFromAbc('C E D E | C E D E | C E D E | C4 |'), new Random('same'))).toBeNull();
    expect(spoil('dull', chartFromAbc('C E D E | C E D E | F E D E | C4 |'), new Random('other'))).not.toBeNull();
  });

  it.each(HARMLESS_KINDS)('core_25.AC7 a harmless "%s" copy keeps the tune it was made from', (kind) => {
    const made = passages.flatMap((p, i) => { const c = harmless(kind, p.chart, new Random(`${kind}${i}`)); return c ? [{ from: p.chart, to: c }] : []; });
    expect(made.length).toBeGreaterThan(0);
    for (const { from, to } of made.slice(0, 20)) {
      const by = to.range.high - from.range.high;
      const left = new Set(to.notes.map((n) => `${n.tick}:${n.midi - by}`));
      expect(from.notes.every((n) => left.has(`${n.tick}:${n.midi}`))).toBe(true);
    }
  });
});

describe('spoiling a passage with written chords (core_25 rules 7 and 10)', () => {
  const written = (rh: string, lh: string, chords: string, key = 'C') => {
    const { chart, errors } = looseAbc(`X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=80\nK:${key}\nV:RH clef=treble\nV:LH clef=bass\nV:RH\n${rh} |]\nV:LH\n${lh} |]`);
    if (!chart) throw new Error(errors.join('; '));
    return { ...chart, chords };
  };
  const seeds = Array.from({ length: 40 }, (_, i) => new Random(`written${i}`));
  const lead = written('c2 G2 | A2 e2 | d2 G2 | c4', '[C,E,]4 | [D,F,]4 | [G,,F,]4 | [C,E,]4', 'C6 | Dm7 | G7 | %');

  it('core_25.AC13 never plants a note the style is at home with over the written chord', () => {
    const planted = seeds.flatMap((random) => {
      const made = spoil('clash', lead, random, 'jazz') ?? spoil('sign', lead, random, 'jazz');
      return made ? [readMusic(made, 'jazz').tune.find((t, i) => t.note.midi !== readMusic(lead, 'jazz').tune[i]!.note.midi)!] : [];
    });
    expect(planted.length).toBeGreaterThan(0);
    for (const t of planted) expect(['chord', 'colour']).not.toContain(t.role);
    const long = written('c G c G | c e c e | c G c G | c G c2', '[C,E,]4 | [C,E,]4 | [C,E,]4 | [C,E,]4', 'C6 | % | % | %');
    const roles = seeds.flatMap((random) => { const made = spoil('drift', long, random, 'jazz')!; const was = readMusic(long, 'jazz').tune; return readMusic(made, 'jazz').tune.filter((t, i) => t.note.midi !== was[i]!.note.midi).map((t) => t.role); });
    expect(roles.length).toBeGreaterThan(seeds.length);
    for (const role of roles) expect(['chord', 'colour']).not.toContain(role);
    const home = { ...lead, chords: 'C6 | Dm7 | G7 | C6' };
    const ends = seeds.flatMap((random) => { const made = spoil('end', home, random, 'jazz'); return made ? [readMusic(made).tune.at(-1)!.note.midi % 12] : []; });
    // over C6 the seventh and the ninth are colours; of the notes an end may move to only the fourth is wrong
    expect([...new Set(ends)]).toEqual([5]);
  });

  it('core_25.AC13 the chords move with the notes, a repeated bar and a bass note too', () => {
    const flat = written('c4 | d4 | c4 | d4', '[C,E,]4 | [D,F,]4 | [C,E,]4 | [D,F,]4', 'C/E | Dm7:2 Bb7:2 | % | F#dim7');
    expect(spoil('lurch', flat, new Random('l'))!.chords).toBe('C/E | Dm7:2 Bb7:2 | D#m7:2 B7:2 | Gdim7');
    const upbeat = written('G | c2 G2 | c2 e2 | c3', 'z | [C,E,]4 | [C,E,]4 | [C,E,]3', 'C | F | G');
    expect(spoil('lurch', upbeat, new Random('l'))!.chords).toBe('C | F# | G#');
    for (const random of seeds) {
      const moved = harmless('key', lead, random)!;
      expect(readMusic(moved, 'jazz').tune.map((t) => t.role)).toEqual(readMusic(lead, 'jazz').tune.map((t) => t.role));
    }
  });
});

describe('the boards (core_25 rule 7)', () => {
  it('core_25.AC8 holds harmless copies of music whose ties leave no room for a passing note', () => {
    const tied = passages.map((p) => ({ ...p, chart: { ...p.chart, notes: p.chart.notes.map((n, i) => (i === 0 ? { ...n, tieNext: true } : n)) } }));
    const made = judgeBoards(tied, { book: 4 }, ['clash', 'sign', 'left'], 'ties').flatMap(({ key }) => key.tunes.map((t) => t.done));
    expect(made.filter((d) => d === 'key')).toHaveLength(2);
    expect(made).not.toContain('passing');
  });

  it('core_25.AC8 shows no passage twice on a board, hides what was done, and is read in parts', () => {
    const boards = judgeBoards(passages, { book: 16 }, SPOIL_KINDS, 'test');
    for (const { key, sheets, facts } of boards) {
      expect(new Set(key.tunes.map((t) => t.from)).size).toBe(key.tunes.length);
      expect(parseJudgeKey(JSON.parse(JSON.stringify(key)))).toEqual(key);
      expect(sheets.length).toBe(Math.ceil(key.tunes.length / READ_AT_ONCE));
      expect(sheets.join('\n').match(/^== p\d\d \(book\) ==$/gm)).toHaveLength(key.tunes.length);
      expect(facts.join('\n').match(/^FACTS: /gm)).toHaveLength(key.tunes.length);
      for (const text of [...sheets, ...facts]) for (const t of key.tunes) expect(text).not.toContain(t.from.split(' ')[0]!);
    }
    const [a, b] = boards.map(({ key }) => new Map(key.tunes.map((t) => [t.from, t.done])));
    for (const [from, done] of a!) if (b!.has(from)) expect([done, b!.get(from)].filter((d) => d === 'real')).toHaveLength(1);
    expect(judgeBoards(passages, { book: 16 }, SPOIL_KINDS, 'test')).toEqual(boards);
  });

  it('core_25.AC8 says that a piece is cut, and does not judge the end of the cut', () => {
    const board = (cut: boolean) => judgeBoards(passages.map((p) => ({ ...p, cut })), { book: 16 }, SPOIL_KINDS, 'cut')[0];
    const [cut, whole] = [board(true), board(false)];
    expect(cut.sheets.join('\n').match(/^== p\d\d \(book, cut after its last bar here\) ==$/gm)).toHaveLength(cut.key.tunes.length);
    expect(whole.facts.join('\n')).toMatch(/(open|half)-end/);
    expect(cut.facts.join('\n')).not.toMatch(/(open|half|short)-end/);
  });

  it('core_25.AC14 a page plays a part of a board to a person, says nothing of what was done, and its picks are marks the score reads', () => {
    const [{ key, parts }] = judgeBoards(passages.map((p) => ({ ...p, cut: true })), { book: 13 }, SPOIL_KINDS, 'ear');
    expect(parts.map((p) => p.length)).toEqual([READ_AT_ONCE]);
    const page = judgePage(parts[0]!, `${key.board}1`);
    const data = JSON.parse(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/.exec(page)![1]!) as { pairs: { id: string; label: string; abc: string; notes: { t: number; midi: number }[] }[]; maxRefused: number | null; store: string };
    expect(data.pairs.map((p) => p.id)).toEqual(key.tunes.map((t) => t.id));
    expect(data.pairs.every((p) => p.notes.length > 0 && p.label.includes('stops'))).toBe(true);
    expect(data.maxRefused).toBeNull();
    // a changed copy's notes stand in another order in its chart: the page must not show it
    for (const { notes: n } of data.pairs) expect(n).toEqual([...n].sort((a, b) => a.t - b.t || a.midi - b.midi));
    // printed as played, with no whole-bar rest of another width
    parts[0]!.forEach((t, i) => expect(data.pairs[i]!.abc).toContain(`Q:1/4=${Math.round(t.chart.tempoMap[0]!.bpm)}\n`));
    expect(data.pairs.some((p) => /\bZ\b/.test(p.abc))).toBe(false);
    expect(data.store).not.toBe((JSON.parse(/id="data">([\s\S]*?)<\/script>/.exec(judgePage(parts[0]!.slice(1), `${key.board}1`))![1]!) as { store: string }).store);
    for (const t of key.tunes) expect(page).not.toContain(t.from.split(' ')[0]!);
    const picks = JSON.stringify({ board: `${key.board}1`, picks: key.tunes.map((t) => ({ id: t.id, pick: t.done === 'real' ? 'fine' : 'refuse', note: 'bar 3' })) });
    const marked = scoreJudge([{ key, marks: parseMarks(picks) }]);
    expect(marked).toMatchObject({ unmarked: 0, caught: marked.spoiled, refused: marked.spoiled });
  });

  it('core_25.AC14 the page writes a whole-bar rest out in the meter of its own bar (Bartók, For Children, book 1 No. 19)', () => {
    const piece = bookPassages(listCorpus('content/corpus').filter((p) => p.folder === 'bartok-for-children-1-19'), loadLevelsFile('content/curriculum/levels.json').levels)[0]!;
    const [{ parts }] = judgeBoards(passages, { book: 13 }, SPOIL_KINDS, 'ear');
    const page = judgePage([{ ...parts[0]![0]!, chart: piece.chart, abc: boardAbc(piece.chart)! }], 'x');
    const [{ abc }] = (JSON.parse(/<script type="application\/json" id="data">([\s\S]*?)<\/script>/.exec(page)![1]!) as { pairs: [{ abc: string }] }).pairs;
    expect(abc).toMatch(/^M:2\/8$/m);
    expect(abc).toMatch(/V:LH\nz2 \|\nM:4\/8/);
    expect(abc).not.toMatch(/\bZ\b/);
  });

  it('core_25.AC5 calls out only what lies in the bars asked for', () => {
    const { chart } = looseAbc('X:1\nT:t\nM:4/4\nL:1/4\nQ:1/4=80\nK:C\nV:RH clef=treble\nV:RH\nc e g e | f d B d | c e g e | d f a2 |]');
    expect(factsText(chart!)).toContain('open-end');
    expect(factsText(chart!, undefined, undefined, [0, 1])).toContain('LOOK AGAIN: nothing found');
  });

  it('core_25.AC8 says so when too few passages can be spoiled', () => {
    expect(() => judgeBoards(passages.slice(0, 5), { book: 16 }, SPOIL_KINDS, 'test')).toThrow(/only \d+ of 16 book passages/);
  });

  it('core_25.AC9 counts good tunes passed and spoiled ones caught, and leaves an unmarked tune out', () => {
    const tune = (id: string, done: 'real' | 'key' | 'clash' | 'late') => ({ id, from: id, style: 'book', done });
    const key = { schemaVersion: 1 as const, board: 'b', tunes: [tune('p01', 'real'), tune('p02', 'key'), tune('p03', 'clash'), tune('p04', 'late'), tune('p05', 'late')] };
    const marks = new Map<string, Mark>([['p01', 'fine'], ['p02', 'weak'], ['p03', 'refuse'], ['p04', 'fine']]);
    expect(scoreJudge([{ key, marks }])).toMatchObject({ good: 2, passed: 1, kept: 2, spoiled: 2, caught: 1, refused: 1, unmarked: 1 });
  });
});

describe('the facts against real music (core_25 rules 5 and 6)', () => {
  it('core_25.AC6 a book the limits were not tuned on seldom rubs, hangs or leaves its key', () => {
    const { share } = ratesOf(passages);
    for (const kind of ['grind', 'hanging', 'foreign'] as const) expect(share[kind], kind).toBeLessThan(2 * RARE);
  });

  it('the kept rates parse, and a loose ABC tune gets its facts', () => {
    const rates = parseRates(JSON.parse(readFileSync(RATES_FILE, 'utf8')));
    const abc = boardAbc(passages[0]!.chart)!;
    const { chart, errors } = looseAbc(abc);
    expect(errors).toEqual([]);
    expect(factsText(chart!, rates)).toMatch(/^FACTS: \d+ bars/);
    expect(looseAbc('K:C\nc d')).toMatchObject({ chart: null });
  });
});
