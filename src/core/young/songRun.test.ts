// Covers ft_1_61.AC15 (a song learned phrase by phrase, the game's turn and the student's).
import { describe, expect, it } from 'vitest';
import { betterMark, goOn, heardPhrase, hearAgain, phrasePlayed, skipPhrase, songMark, SONG_RULES, startSong, type SongRun, songCounts } from './songRun';

const song = { phrases: [{}, {}] as never[] };
const played = (run: SongRun, clean: boolean) => goOn(phrasePlayed(heardPhrase(run), clean));

describe('a song of the colour row, phrase by phrase (ft_1_61)', () => {
  it('ft_1_61.AC15 the game plays a phrase first, then it is the student\'s turn; a clean one goes on, and after the last the whole song', () => {
    let run = startSong(song, true);
    expect(run).toMatchObject({ phase: 'listen', phrase: 0, beads: ['todo', 'todo'] });
    // nothing is judged in the game's turn
    expect(phrasePlayed(run, true)).toBe(run);
    run = phrasePlayed(heardPhrase(run), true);
    expect(run).toMatchObject({ phase: 'over', beads: ['clean', 'todo'] });
    run = goOn(run);
    expect(run).toMatchObject({ phase: 'listen', phrase: 1, tries: 0 });
    run = played(run, true);
    expect(run.phase).toBe('whole');
    expect(songMark(run)).toBe('clean');
    expect(goOn(run).phase).toBe('done');
  });

  it('ft_1_61.AC15 a phrase with a slip comes again, heard again before the last try, and then the song goes on with a plain bead', () => {
    let run = played(startSong(song, true), false);
    expect(run).toMatchObject({ phase: 'play', phrase: 0, tries: 1, beads: ['todo', 'todo'] });
    run = played(run, false);
    expect(run).toMatchObject({ phase: 'listen', phrase: 0, tries: SONG_RULES.tries - 1 });
    run = played(run, false);
    expect(run).toMatchObject({ phase: 'listen', phrase: 1, tries: 0, beads: ['played', 'todo'] });
    expect(songMark(played(run, true))).toBe('played');
  });

  it('ft_1_61.AC15 a slip made good is clean', () => {
    expect(played(played(startSong(song, true), false), true).beads).toEqual(['clean', 'todo']);
  });

  it('ft_1_61.AC15 with the teacher\'s switch off nothing is played first, but the student can still ask', () => {
    const run = startSong(song, false);
    expect(run.phase).toBe('play');
    expect(hearAgain(run).phase).toBe('listen');
    expect(played(played(run, true), true).phase).toBe('done');
  });

  it('ft_1_61.AC15 the toolbar goes on to the next phrase at any time; a phrase skipped keeps its empty bead, and the song then ends with no whole song and no mark', () => {
    const run = skipPhrase(startSong(song, true));
    expect(run).toMatchObject({ phase: 'listen', phrase: 1, beads: ['todo', 'todo'] });
    expect(skipPhrase(run).phase).toBe('done');
    const end = played(run, true);
    expect(end).toMatchObject({ phase: 'done', beads: ['todo', 'clean'] });
    expect(songMark(end)).toBeNull();
    // the whole song itself can be left
    expect(skipPhrase(played(played(startSong(song, true), true), true)).phase).toBe('done');
  });

  it('ft_1_61.AC20 a clean phrase in time earns a star, and time holds nobody back: a clean one out of time goes on too', () => {
    let run = startSong({ phrases: [1, 2] as never }, false);
    run = phrasePlayed(run, true, true);
    expect(run.beads).toEqual(['steady', 'todo']);
    run = goOn(run);
    expect(run.phrase).toBe(1);
    run = goOn(phrasePlayed(run, true, false));
    expect(run).toMatchObject({ phase: 'done', beads: ['steady', 'clean'] });
    // the song's mark is its lowest bead; in time alone earns nothing
    expect(songMark(run)).toBe('clean');
    expect(songMark({ beads: ['steady', 'steady'] })).toBe('steady');
    expect(songMark({ beads: ['steady', 'played'] })).toBe('played');
    expect(phrasePlayed(startSong({ phrases: [1] as never }, false), false, true).beads).toEqual(['todo']);
    expect(betterMark('steady', 'clean')).toBe('steady');
    expect(betterMark('clean', 'steady')).toBe('steady');
  });

  it('ft_1_61.AC16 a card keeps its best: once clean it stays so', () => {
    expect(betterMark(undefined, 'played')).toBe('played');
    expect(betterMark('played', 'clean')).toBe('clean');
    expect(betterMark('clean', 'played')).toBe('clean');
  });

  it('ft_1_61.AC18 and AC23 counts the songs played and the clean ones, the row and the big staff apart, and each hand', () => {
    const ids = ['a', 'b', 'c'];
    const marks = { a: 'clean', b: 'played', 'a/staff': 'played', 'b/staff/left': 'clean', 'c/left': 'played', gone: 'clean' } as const;
    expect(songCounts(ids, marks, { onStaff: false, hand: 'right', pairs: false })).toEqual({ played: 2, clean: 1, of: 3 });
    expect(songCounts(ids, marks, { onStaff: true, hand: 'right', pairs: false })).toEqual({ played: 1, clean: 0, of: 3 });
    expect(songCounts(ids, marks, { onStaff: false, hand: 'left', pairs: false })).toEqual({ played: 1, clean: 0, of: 3 });
    expect(songCounts(ids, marks, { onStaff: true, hand: 'left', pairs: false })).toEqual({ played: 1, clean: 1, of: 3 });
  });
});
