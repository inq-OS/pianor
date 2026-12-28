import { dotInSong, phraseNotes, wholeSong, type YoungSong } from '../../core/young/songs';
import { goOn, heardPhrase, hearAgain, phrasePlayed, skipPhrase, SONG_RULES, startSong, type SongRun } from '../../core/young/songRun';
import { whiteKeyLetter } from '../../core/young/colours';
import type { PlaybackNote } from '../../core/chart/playback';
import { rowNotes, type RowTune } from '../../core/young/rowTunes';
import type { ChartPlayer } from '../preview/ChartPlayer';

/** The dot the game sounds now, and how much of its length has passed (0 to 1). */
export interface SoundingDot { readonly phrase: number; readonly dot: number; readonly share: number }

/** What a key does in a song: nothing, the student's turn begins, or it is played (the turn begun with it where it was the game's). */
export type SongKey = 'none' | 'turn' | 'play';

/**
 * The turns of one song on the colour row (ft_1_61 rule 12): it plays the game's turns and the whole song through the piano
 * and keeps the pauses, over the rules of `core/young/songRun.ts`. The screen gives the time (ms) and draws; `rate`, how many
 * times as fast as written the game plays.
 */
export class SongTurns {
  run: SongRun;
  private sinceMs = 0;
  private lastKeyMs = 0;
  /** The game's notes are over since then; null while they sound. */
  private endedMs: number | null = null;
  private notes: readonly PlaybackNote[] = [];

  constructor(readonly song: YoungSong, hear: boolean, private readonly player: Pick<ChartPlayer, 'start' | 'stop' | 'elapsedMs'>, private readonly rate: () => number = () => 1) {
    this.run = startSong(song, hear);
  }

  get tune(): RowTune {
    return this.song.phrases[this.run.phrase]!;
  }

  /** The game plays: the phrase to listen to, or the whole song. */
  get gamePlays(): boolean {
    return this.run.phase === 'listen' || this.run.phase === 'whole';
  }

  start(nowMs: number): void {
    this.lastKeyMs = nowMs;
    this.enter(this.run, nowMs);
  }

  /** Stopped on the way until `resume`: nobody left it alone. */
  private held = false;

  stop(): void {
    this.held = true;
    this.player.stop();
  }

  /** Back after a stop on the way (Kiur at the door): the game's turn starts over, the student's goes on, and no time has passed. */
  resume(nowMs: number): void {
    this.held = false;
    this.lastKeyMs = nowMs;
    if (this.gamePlays) this.enter(this.run, nowMs);
    else this.sinceMs = nowMs;
  }

  private enter(run: SongRun, nowMs: number): void {
    this.run = run;
    this.sinceMs = nowMs;
    this.endedMs = null;
    if (!this.gamePlays) { this.player.stop(); return; }
    const song = { ...this.song, bpm: this.song.bpm * this.rate() };
    const { notes, lengthMs } = run.phase === 'whole' ? wholeSong(song) : phraseNotes(song, this.tune);
    this.notes = notes.filter((n) => n.noteIndexes.length > 0);
    this.player.start(notes, lengthMs, () => { this.endedMs = -1; });
  }

  /** Another speed of examples was chosen: what the game plays now begins again with it (ft_1_20.AC34). */
  playAnew(nowMs: number): void {
    if (this.gamePlays && !this.held) this.enter(this.run, nowMs);
  }

  /** What time brings: true when the turn changed. `untouched`: no key of the phrase was tried yet. */
  update(nowMs: number, untouched: boolean): boolean {
    if (this.held) return false;
    const { phase } = this.run;
    if (this.endedMs === -1) this.endedMs = nowMs;
    const quiet = this.endedMs === null ? -1 : nowMs - this.endedMs;
    if (phase === 'listen' && quiet >= SONG_RULES.turnMs) this.enter(heardPhrase(this.run), nowMs);
    else if ((phase === 'over' && nowMs - this.sinceMs >= SONG_RULES.phraseOnMs) || (phase === 'whole' && quiet >= SONG_RULES.phraseOnMs)) this.enter(goOn(this.run), nowMs);
    else if (phase === 'play' && untouched && this.run.hear && nowMs - Math.max(this.sinceMs, this.lastKeyMs) >= SONG_RULES.againAfterMs) this.enter(hearAgain(this.run), nowMs);
    else return false;
    return true;
  }

  /** The song was left alone: nobody pressed a key for long, and the whole song is not playing. */
  alone(nowMs: number): boolean {
    return !this.held && this.run.phase !== 'whole' && nowMs - this.lastKeyMs >= SONG_RULES.leaveAfterMs;
  }

  /**
   * A key pressed. In the game's turn the note it sounds just now, or the next one, plays along (and a piano that sends the game's notes back
   * takes no turn); any other key, after the first moment, gives the student the turn, and counts only when it is the
   * phrase's first note, so nobody starts with a slip.
   */
  key(midi: number, nowMs: number): SongKey {
    this.lastKeyMs = nowMs;
    if (this.run.phase === 'play') return 'play';
    if (this.run.phase !== 'listen' || nowMs - this.sinceMs < SONG_RULES.listenHoldMs) return 'none';
    const letter = whiteKeyLetter(midi);
    const at = this.sounding();
    if (at !== null && rowNotes(this.tune.dots.slice(at.dot, at.dot + 2)).some((note) => note.letter === letter)) return 'none';
    // the key that takes the turn sounds on
    this.player.stop(midi);
    this.enter(heardPhrase(this.run), nowMs);
    return rowNotes(this.tune.dots.slice(0, 1)).some((note) => note.letter === letter) ? 'play' : 'turn';
  }

  /** The student played the phrase to its end, `clean` with no slip and `steady` in time too. */
  played(clean: boolean, steady: boolean, nowMs: number): void {
    this.run = phrasePlayed(this.run, clean, steady);
    this.sinceMs = nowMs;
  }

  hearAgain(nowMs: number): void {
    this.lastKeyMs = nowMs;
    this.enter(hearAgain(this.run), nowMs);
  }

  skip(nowMs: number): void {
    this.lastKeyMs = nowMs;
    this.enter(skipPhrase(this.run), nowMs);
  }

  /** The dot sounding in the game's turn (the last one once its notes are over); null before the first and in the student's turn. */
  sounding(): SoundingDot | null {
    if (!this.gamePlays) return null;
    const elapsed = this.player.elapsedMs();
    const note = elapsed === null ? this.notes.at(-1) : this.notes.filter((n) => n.startMs <= elapsed).at(-1);
    if (!note) return null;
    const index = note.noteIndexes[0]!;
    const share = elapsed === null ? 1 : Math.min(1, (elapsed - note.startMs) / (note.endMs - note.startMs));
    return { ...(this.run.phase === 'whole' ? dotInSong(this.song, index) : { phrase: this.run.phrase, dot: index }), share };
  }
}
