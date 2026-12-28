// Covers ft_1_61.AC15 (the game's turn and the student's, with their pauses).
import { describe, expect, it } from 'vitest';
import type { PlaybackNote } from '../../core/chart/playback';
import { SONG_RULES } from '../../core/young/songRun';
import { youngSong } from './songs';
import { SongTurns } from './SongTurns';

/** A player whose time the test sets. */
class FakePlayer {
  at: number | null = null;
  notes: readonly PlaybackNote[] = [];
  end: (() => void) | undefined;
  start(notes: readonly PlaybackNote[], _length: number, onEnd?: () => void): void { this.notes = notes; this.at = 0; this.end = onEnd; }
  kept: number | undefined;
  /** As the real player: a stop while nothing plays does nothing. */
  stop(keep?: number): void { if (this.at === null) return; this.at = null; this.end = undefined; this.kept = keep; }
  elapsedMs(): number | null { return this.at; }
  finish(): void { this.at = null; this.end?.(); }
}
const setUp = (hear = true) => {
  const player = new FakePlayer();
  const turns = new SongTurns(youngSong('hot-cross-buns', { hand: 'right', pairs: false })!, hear, player);
  turns.start(0);
  return { player, turns };
};

describe('the turns of a song on the colour row (ft_1_61)', () => {
  it('ft_1_61.AC15 the game plays the phrase, a short quiet, then the student\'s turn', () => {
    const { player, turns } = setUp();
    expect(player.notes.map((n) => n.midi)).toEqual([64, 62, 60, 64, 62, 60]);
    expect(turns.sounding()).toEqual({ phrase: 0, dot: 0, share: 0 });
    player.at = 1000;
    expect(turns.sounding()).toMatchObject({ dot: 1 });
    player.finish();
    expect(turns.update(5000, true)).toBe(false);
    expect(turns.update(5000 + SONG_RULES.turnMs, true)).toBe(true);
    expect(turns.run.phase).toBe('play');
    expect(turns.sounding()).toBeNull();
  });

  it('ft_1_61.AC15 a key in the game\'s turn: none at first nor along with it, then it takes the turn and counts only if it is the first note', () => {
    const { player, turns } = setUp();
    expect(turns.key(64, SONG_RULES.listenHoldMs - 1)).toBe('none');
    player.at = 1000; // the D sounds
    expect(turns.key(62, 2000)).toBe('none');
    expect(turns.key(74, 2000)).toBe('none');
    expect(turns.run.phase).toBe('listen');
    // a little early is along too
    expect(turns.key(60, 2050)).toBe('none');
    expect(turns.key(65, 2100)).toBe('turn');
    expect(player.at).toBeNull();
    // and the key that took the turn is not silenced with the game's notes
    expect(player.kept).toBe(65);
    const again = setUp();
    again.player.at = 700; // the D, a C next
    expect(again.turns.key(64, 2000)).toBe('play');
  });

  it('ft_1_61.AC15 left alone the phrase is played again, and later the song ends; a phrase already begun is not played over', () => {
    const { turns } = setUp(false);
    expect(turns.run.phase).toBe('play');
    // the teacher switched the game's turns off
    expect(turns.update(SONG_RULES.againAfterMs, true)).toBe(false);
    const { player, turns: heard } = setUp();
    player.finish();
    heard.update(0, true);
    heard.update(SONG_RULES.turnMs, true);
    const due = SONG_RULES.turnMs + SONG_RULES.againAfterMs;
    expect(heard.update(due, false)).toBe(false);
    expect(heard.update(due, true)).toBe(true);
    expect(heard.run.phase).toBe('listen');
    expect(heard.alone(SONG_RULES.leaveAfterMs - 1)).toBe(false);
    expect(heard.alone(SONG_RULES.leaveAfterMs)).toBe(true);
  });

  it('ft_1_20.AC34 the game plays its turn at the speed of examples, and begins it again when another is chosen, but not the student\'s', () => {
    const player = new FakePlayer();
    let rate = 1;
    const turns = new SongTurns(youngSong('hot-cross-buns', { hand: 'right', pairs: false })!, true, player, () => rate);
    turns.start(0);
    const usual = player.notes.at(-1)!.endMs;
    player.at = 1000;
    rate = 2;
    turns.playAnew(1000);
    expect(player.at).toBe(0);
    expect(player.notes.at(-1)!.endMs).toBeCloseTo(usual / 2);
    player.finish();
    turns.update(5000, true);
    turns.update(5000 + SONG_RULES.turnMs, true);
    turns.playAnew(9000);
    expect(turns.run.phase).toBe('play');
    expect(player.at).toBeNull();
  });

  it('ft_1_61.AC15 after the last phrase the whole song sounds, dot by dot through its phrases, and the song is done', () => {
    const { player, turns } = setUp(false);
    turns.run = { ...turns.run, hear: true, phrase: 2, phase: 'play', beads: ['clean', 'clean', 'todo'] };
    turns.played(true, false, 0);
    expect(turns.update(SONG_RULES.phraseOnMs, false)).toBe(true);
    expect(turns.run.phase).toBe('whole');
    expect(turns.alone(1e9)).toBe(false);
    player.at = (60_000 / 92) * 8 + 1; // the first note of the second phrase
    expect(turns.sounding()).toMatchObject({ phrase: 1, dot: 0 });
    player.finish();
    turns.update(20_000, false);
    turns.update(20_000 + SONG_RULES.phraseOnMs, false);
    expect(turns.run.phase).toBe('done');
  });

  it('ft_1_61.AC15 after a stop on the way (Kiur at the door) the game\'s turn starts over and no time has passed', () => {
    const { player, turns } = setUp();
    player.at = 1000;
    turns.stop();
    expect(turns.alone(90_000)).toBe(false);
    expect(turns.update(90_000, true)).toBe(false);
    turns.resume(100_000);
    expect(turns.sounding()).toMatchObject({ dot: 0 });
    expect(turns.alone(100_000)).toBe(false);
    player.finish();
    turns.update(100_000, true);
    turns.update(100_000 + SONG_RULES.turnMs, true);
    turns.resume(200_000);
    expect(turns.run.phase).toBe('play');
    expect(turns.update(200_001, true)).toBe(false);
  });
});
