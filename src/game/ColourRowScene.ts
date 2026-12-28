import type { Hand } from '../core/contracts';
import { keyLightAfterEvent, keyLightAwaited, keyLitNow, startKeyLightPlay, type KeyLightPlay } from '../core/judge/keyLightHint';
import { showKeyStickers } from './young/keyStickers';
import { BEADS_SHARE, colourRowLayout, keyPointer, sceneXOfPage, stripesOf, type ColourRowLayout } from '../core/layout/colourRow';
import { octavesTo } from '../core/piano/standIn';
import { bigStaffLayout, staffNeeds } from '../core/layout/bigStaff';
import { countMark } from '../core/text/marks';
import { displayText } from '../core/text/language';
import { t } from '../core/text/strings';
import { lightWaitOf, lightWaitSeconds, youngWaitNote, type LightWait } from '../core/young/lightWait';
import { pointedKey, RowPlay, rowKeys, staffKeys, tuneClean, type RowSummary } from '../core/young/rowPlay';
import { mixForHand } from '../core/young/songs';
import { rowGoesOn, rowNotes, rowTunesFor, type RowDot, type RowTune } from '../core/young/rowTunes';
import { playedSteady } from '../core/young/steady';
import { songKey, songMark } from '../core/young/songRun';
import { CLEAN_TUNE, SHIMMER, shinePhase, sweepPhase, youngFeedbackOf, type YoungFeedback } from '../core/young/shine';
import { lightSettingsFor, rowColoursOf, songHand, songsOnStaff, songWay, staffTintOf, youngHelpOn, type YoungPlayer } from '../core/young/youngPlayer';
import { EFFECTS } from '../core/sound/effects';
import { noteColour } from '../core/young/colours';
import { contextOf } from './context';
import { exampleRate, exampleSpeedItem } from './exampleSpeed';
import { tunePieces } from './pieceList';
import { keyLightsOnDevice } from './keyLightsOnDevice';
import { watchKeyBash } from './practice/bashDoor';
import { ChartPlayer } from './preview/ChartPlayer';
import { startScene } from './scenes';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { ICONS } from './ui/pixel/iconArt';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { ColourRowView, type DotMark } from './ui/young/ColourRowView';
import { giveLightKeepsake } from './young/lightKeepsake';
import { youngSong } from './young/songs';
import { SongTurns, type SoundingDot } from './young/SongTurns';
import { leftHandSign } from './ui/young/handSign';
import { KiurHopper } from './ui/young/KiurHopper';
import { YOUNG_INK } from './ui/young/colourDraw';
import { areaOf } from './help/areas';

export interface ColourRowData {
  /** The song to learn; absent, the endless mix of short tunes. */
  readonly song?: string;
}

/** The row's sheet starts this many layout cells under the main area's top, and leaves as many at its foot. */
const SHEET_TOP = 6;
const SHEET_FOOT = 4;
/** After a tune ends a key starts the next one, but not the key that ended it (ms of wall time). */
const AGAIN_PAUSE_MS = 1000;
/** The clean tune's end starts this long after the last dot's sparkle (s), so the two are heard apart. */
const SPARKLE_AFTER_S = 0.3;

/**
 * The colour row (ft_1_61 slice 3): the very youngest student's first stage, before the staff. A short passage of a real piece
 * is a row of coloured dots (a colour per letter, letters and shapes as the teacher sets them), played left to right in Wait
 * mode at the student's own pace. Notes first (rule 11): a right key fills its bubble at once; once the teacher asks for
 * holding, the bubble fills while the key is held, full once held for the note's length. A dot right at first try (and full)
 * shines and sounds the game's sparkle (ft_1_42); a wrong key shows its colour faintly and is waited past (no lives, d312: no words); a clean
 * tune shines once more from end to end and ends with a step up that comes to rest. With the teacher's marks on, ticks, rings and counts too.
 * A tune over goes on after a few seconds by itself (the next if clean, else the same again), or at once with a key. The awaited key lights as for every young player, after the wait (rule 2), and the wait grows the same way
 * (rule 4). A tune played clean moves on to the next; otherwise the same again; the toolbar always offers both. The rules are
 * `core/young/rowTunes.ts`, `rowPlay.ts` and `hold.ts`.
 *
 * With a song (rule 12) the tunes are its phrases, taken in turns (`SongTurns`): the game plays one with the sheet dim and Kiur
 * hopping along, the student plays it, and after the last the whole song sounds; then the shelf comes back (`ColourShelfScene`).
 */
export class ColourRowScene extends PixelScene {
  /** A screen of the application layer (d338). */
  protected override sharpText = true;
  protected override keyboardNavigation = false;
  protected override autoPlayHere = true;

  private young: YoungPlayer | undefined = undefined;
  private lightWait: LightWait | undefined = undefined;
  private tunes: RowTune[] = [];
  private tuneAt = 0;
  /** The song to learn, by id; undefined for the endless mix. */
  private songId: string | undefined = undefined;
  /** Its turns, once the teacher's settings are read; null for the mix. */
  private turns: SongTurns | null = null;
  /** The phrase and dot shown in the game's turn as last drawn, to draw again only when it moves on. */
  private drawnDot = '';
  private play: RowPlay | null = null;
  private keyLight: KeyLightPlay = startKeyLightPlay();
  /** The light was offered on the awaited dot (on, seen): its time to the key counts for the growing wait. */
  private offered = false;
  private overAtMs: number | null = null;
  /** The tune's result, taken once when it ends. */
  private result: RowSummary | null = null;
  private rowLayout: ColourRowLayout | null = null;
  private rowView: ColourRowView | null = null;
  private handSign: Phaser.GameObjects.Image | null = null;
  private playerRead = 0;
  private leaving = false;
  private unsubscribe: (() => void) | null = null;
  private waitCounted = false;
  /** Kiur on the row (ft_1_61 rule 9), kept through redraws so a hop runs on; none until the row is first drawn. */
  private kiur: KiurHopper | null = null;
  /** Where the awaited bubble is drawn, and the canvas's foot over the on-screen keys, for Kiur's pointer to its key. */
  private awaitedAt: { x: number; y: number; r: number; foot: number } | null = null;
  private feedback: YoungFeedback = youngFeedbackOf(undefined);
  /** The dots of this tune that have shone, so each shimmers once. */
  private shimmered = new Set<number>();
  /** When a clean tune ended with its sweep of light; null for none. */
  private sweepAtMs: number | null = null;
  /** The dot of each sparkle played and the clean tune's end, for the tests. */
  readonly sounded: (number | 'clean')[] = [];

  constructor() {
    super('colourRow');
  }

  init(data: ColourRowData = {}): void {
    this.songId = data.song;
  }

  /** The song's turn now, for the tests; null for the mix. */
  get turn(): { phase: string; phrase: number; beads: readonly string[] } | null {
    return this.turns && { phase: this.turns.run.phase, phrase: this.turns.run.phrase, beads: this.turns.run.beads };
  }

  /** The tune played now, for the tests. */
  get tune(): RowTune | null {
    return this.play?.tune ?? null;
  }

  /** What the row shows now (the marks under the page's dots and how full each is), for the tests. */
  get shown(): { marks: DotMark[]; fills: number[]; texts: string[]; shining: boolean[]; half: string | null } {
    return { marks: this.rowView?.marks ?? [], fills: this.rowView?.fillsShown ?? [], texts: this.rowView?.textsShown ?? [], shining: this.rowView?.shining ?? [], half: this.rowView?.halfShown ?? null };
  }

  /** The dot Kiur stands on and whether he is hopping, for the tests; null while he is not shown. */
  get kiurShown(): { dot: number; hopping: boolean; pointsAt: number | null; points: readonly number[]; wing: 'left' | 'right' | null } | null {
    const dot = this.kiur?.dot ?? null;
    return dot === null ? null : { dot, hopping: this.kiur!.hopping, pointsAt: this.kiur!.pointsAt[0] ?? null, points: this.kiur!.pointsAt, wing: this.kiur!.wing };
  }

  /** A wrong key is shown crossed out over the awaited dot, for the tests. */
  get wrongShown(): boolean {
    return this.play?.wrong !== null && this.play?.wrong !== undefined;
  }

  override create(): void {
    this.leaving = false;
    this.play = null;
    this.tunes = [];
    this.tuneAt = 0;
    this.turns = null;
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    this.events.once('shutdown', () => {
      contextOf(this).awaited?.(null);
      contextOf(this).lights.setLitKeys([]);
      this.stopListening();
      this.turns?.stop();
      contextOf(this).keyboardSwitch.setPale?.(false);
      this.keepWait();
      showKeyStickers(contextOf(this), null);
      contextOf(this).keyboardSwitch.setRange?.(null);
      this.kiur?.destroy();
      this.kiur = null;
    });
    // the on-screen keys show one octave here, for simplicity (the maintainer's ask; ft_1_61 rule 9)
    contextOf(this).keyboardSwitch.setRange?.(rowKeys('right'));
    watchKeyBash(this, contextOf(this).keyboard, () => this.leave(), { held: () => this.turns?.stop(), back: () => this.turns?.resume(this.playNow()) });
    this.input.on('pointerdown', (_pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length === 0) this.nextIfOver();
    });
    super.create();
    this.readPlayer();
  }

  /** The teacher's young settings for this player, then the tunes they allow; a player not young plays at the defaults. */
  private readPlayer(): void {
    const { profiles } = contextOf(this);
    const player = profiles.profile.id;
    const visit = ++this.playerRead;
    void profiles.curriculumOf(player).catch(() => null).then((curriculum) => {
      if (visit !== this.playerRead || !this.scene.isActive()) return;
      this.young = curriculum?.young;
      this.feedback = youngFeedbackOf(this.young);
      // the on-screen keys wear the row's colours, whatever the teacher set for the staff (ft_1_61 rule 10)
      showKeyStickers(contextOf(this), this.young?.colours ?? 'classroom', this.letters);
      this.lightWait = !this.young ? undefined : youngHelpOn(this.young, 'grows') ? profiles.lightWaitOf(this.young) : lightWaitOf(undefined, this.young);
      if (!this.onStaff) contextOf(this).keyboardSwitch.setRange?.(rowKeys(this.hand));
      const song = youngSong(this.songId, songWay(this.young));
      if (song) {
        const { piano, clock } = contextOf(this).audio;
        this.turns = new SongTurns(song, !this.young || youngHelpOn(this.young, 'hear'), new ChartPlayer(piano, clock), () => exampleRate(this));
        this.turns.start(this.playNow());
        this.startTune();
        return;
      }
      const pieces = tunePieces(contextOf(this).pieces.all()).filter((p) => p.status === 'approved');
      this.tunes = mixForHand(rowTunesFor(pieces.map((p) => ({ level: p.level, chart: p.chart })), rowColoursOf(this.young)), this.hand);
      this.startTune();
    });
  }

  /** The hand the songs and tunes are for (rule 18). */
  private get hand(): Hand {
    return songHand(this.young);
  }

  /** The bubbles stand at their height on the big staff (rule 14). */
  private get onStaff(): boolean {
    return songsOnStaff(this.young);
  }

  /** Every note of the song, or of a tune of the mix: what the staff and its keys must hold. */
  private songDots(tune: RowTune): readonly RowDot[] {
    return this.turns ? this.turns.song.phrases.flatMap((p) => p.dots) : tune.dots;
  }

  /** Where a short piano plays the notes (ft_1_89 rule 7): the height on the big staff names a key the piano may lack. */
  private standIns(tune: RowTune): { of: (midi: number) => number; song: number } {
    const [first = 0, ...rest] = octavesTo(rowNotes(this.songDots(tune)).map((note) => note.midi));
    return { of: (midi) => octavesTo([midi])[0]!, song: rest.every((octaves) => octaves === first) ? first : 0 };
  }

  /** The song has two notes at once somewhere (rule 19), so its row keeps room for a second bubble. */
  private hasPairs(tune: RowTune): boolean {
    return this.songDots(tune).some((dot) => dot.under !== undefined);
  }

  /** Each note drags a stripe as long as it lasts (rule 16). */
  private get stripes(): boolean {
    return this.young !== undefined && youngHelpOn(this.young, 'stripes');
  }

  /** Whether the phrase just played was in time at the student's own pace (rule 16), where the teacher lets it be judged. */
  private steady(turns: SongTurns, play: RowPlay): boolean {
    return (!this.young || youngHelpOn(this.young, 'steady')) && playedSteady(play.tune, play.pressedMs, turns.song.bpm);
  }

  private get letters(): boolean {
    return !this.young || youngHelpOn(this.young, 'letters');
  }

  /** The dot the row stands on: the awaited one (the last once all are played), or the one sounding in the game's turn. */
  private onDot(): { tune: RowTune; dot: number; sounding: SoundingDot | null } | null {
    const play = this.play;
    if (!play) return null;
    if (!this.turns?.gamePlays) return { tune: play.tune, dot: play.awaiting ?? play.tune.dots.length - 1, sounding: null };
    const sounding = this.turns.sounding();
    const phrase = sounding?.phrase ?? (this.turns.run.phase === 'whole' ? 0 : this.turns.run.phrase);
    return { tune: this.turns.song.phrases[phrase]!, dot: sounding?.dot ?? 0, sounding: sounding ?? { phrase, dot: 0, share: 0 } };
  }

  protected override back(): void {
    this.leave();
  }

  protected override clear(): void {
    this.rowView?.destroy();
    this.rowView = null;
    this.handSign?.destroy();
    this.handSign = null;
  }

  override helpAreas(): ReturnType<PixelScene['helpAreas']> {
    const at = this.onDot(), place = at && this.rowLayout?.dots[at.dot - this.rowLayout.first], r = place?.r ?? this.rowLayout?.radius ?? 0;
    return { ...super.helpAreas(), dots: place ? areaOf({ x: place.x - r, y: place.y - r, w: 2 * r, h: 2 * r }) : null };
  }

  protected draw(): void {
    this.sky();
    const play = this.play;
    if (!play) return;
    const { scale } = this.px;
    const top = this.mainTop + SHEET_TOP * scale;
    const height = Math.max(1, (this.mainRows - SHEET_TOP - SHEET_FOOT) * scale);
    const sheet = { x: 0, y: top, width: this.scale.width, height };
    const now = this.playNow();
    const at = this.onDot()!;
    const beads = this.turns && { states: this.turns.run.beads, current: at.sounding?.phrase ?? this.turns.run.phrase };
    const under = beads ? height * BEADS_SHARE : 0;
    // the counts under the notes only where the teacher asked for them
    const room = { x: sheet.width * 0.04, y: top + under, width: sheet.width * 0.92, height: (height - under) * (this.onStaff && this.feedback.marks ? 0.84 : 1) };
    const layout = this.placeDots(at, room);
    this.rowLayout = layout;
    const kiur = !this.young || youngHelpOn(this.young, 'kiur');
    this.rowView = new ColourRowView(this, layout, at.tune.dots, { set: this.young?.colours ?? 'classroom', letters: this.letters, naming: contextOf(this).profiles.noteNaming, marks: this.feedback.marks, arrow: !kiur, dim: this.turns?.run.phase === 'listen', ...(beads ? { beads } : {}), ...(this.onStaff ? { standIns: this.standIns(at.tune) } : {}) }, sheet);
    if (this.hand === 'left') this.handSign = leftHandSign(this, { x: sheet.x, y: sheet.y, w: sheet.width, h: height }, this.onStaff ? 'staff' : 'row');
    this.showRow(now);
    this.standKiur(kiur, layout, at.dot, play.awaiting !== null || at.sounding !== null);
    // the counts only with the teacher's marks on (rule 11): a clean tune otherwise says so in light and sound
    if (this.result !== null && this.feedback.marks) {
      const { right, full, notes } = this.result;
      this.rowView.showResult(countMark(right, notes), full === null ? null : countMark(full, notes), top + height * (this.onStaff || this.hasPairs(at.tune) ? 0.95 : 0.82));
    }
    // the keys awaited, for the power user's auto-player (ft_1_57.AC5)
    const asked = at.sounding ? null : play.awaiting;
    contextOf(this).awaited?.(asked === null ? null : { keys: rowNotes([play.tune.dots[asked]!]).map((note) => note.midi), id: `${play.tune.id}:${this.tuneAt}:${asked}` });
  }

  /** Kiur on bubble `dot` in place of the arrow, hopping on as each is played (at the end he stays on the last), pointing at its key while it is `asked`. */
  private standKiur(shown: boolean, layout: ColourRowLayout, dot: number, asked: boolean): void {
    const place = layout.dots[dot - layout.first];
    const r = place?.r ?? layout.radius;
    if (shown && place) (this.kiur ??= new KiurHopper(this)).standOn(dot, layout.first, place.x, place.y + layout.radius - r, layout.radius);
    else this.kiur?.hide();
    this.awaitedAt = place && asked ? { x: place.x, y: place.under ?? place.y, r, foot: this.mainTop + this.mainRows * this.px.scale } : null;
    this.pointKey();
  }

  /** Where the page's bubbles stand in `room`: on the row, or at their height on the big staff of the hand that plays. */
  private placeDots({ tune, dot }: { tune: RowTune; dot: number }, room: { x: number; y: number; width: number; height: number }): ConstructorParameters<typeof ColourRowView>[1] {
    const stripes = this.stripes ? stripesOf(tune.dots, (this.turns ? this.turns.song.phrases : [tune]).map((p) => p.dots)) : undefined;
    if (!this.onStaff) return colourRowLayout(tune.dots.length, dot, room, stripes, this.hasPairs(tune) ? tune.dots.map((d) => d.under !== undefined) : undefined);
    const clef = this.hand === 'left' ? 'bass' : 'treble';
    return bigStaffLayout(tune.dots, dot, staffNeeds(this.songDots(tune), clef), room, staffTintOf(this.young!), clef, stripes);
  }

  /** The page's fills and marks now. */
  private showRow(now: number): void {
    const play = this.play;
    if (!play || !this.rowView) return;
    const heard = this.onDot()!;
    if (heard.sounding) { this.showHeard(heard.tune, heard.sounding); return; }
    const focus = play.awaiting ?? play.tune.dots.length - 1;
    const per = colourRowLayout(play.tune.dots.length, focus, { x: 0, y: 0, width: 1, height: 1 });
    const page = Array.from({ length: per.count }, (_, i) => per.first + i);
    const ticks = this.feedback.marks;
    const marks: DotMark[] = page.map((i) => (i === play.awaiting ? 'await' : !ticks ? null : play.rightAtFirst(i) === true ? 'tick' : play.rightAtFirst(i) === false ? 'ring' : null));
    this.rowView.show(page.map((i) => play.fill(i, now)), marks, play.wrong ?? undefined, page.map((i) => this.shineOf(i, now)), play.half(now));
  }

  /** The game's turn: the dots it has played are full, the one sounding fills as it sounds. */
  private showHeard(tune: RowTune, at: SoundingDot): void {
    const layout = colourRowLayout(tune.dots.length, at.dot, { x: 0, y: 0, width: 1, height: 1 });
    const page = Array.from({ length: layout.count }, (_, i) => layout.first + i);
    this.rowView!.show(page.map((i) => (i < at.dot ? 1 : i === at.dot ? Math.max(at.share, 0.02) : 0)), page.map((i) => (i === at.dot ? 'await' : null)), undefined);
  }

  /** How far dot `i`'s shine has gone (`shinePhase`), or the sweep of a clean tune where it is further back; null with the shine off. */
  private shineOf(i: number, now: number): number | null {
    const play = this.play;
    if (!play || !this.feedback.shine) return null;
    const at = play.shoneAtMs(i, now);
    const own = at === null ? null : shinePhase(now - at);
    const sweep = this.sweepAtMs === null ? null : sweepPhase(now - this.sweepAtMs, i);
    return sweep !== null && sweep < 1 ? sweep : own;
  }

  /** Each dot that has just shone sounds its shimmer once (rule 11), over the student's playing: it answers it. */
  private shimmerNew(now: number): void {
    const play = this.play;
    if (!play) return;
    play.tune.dots.forEach((dot, i) => {
      if (this.shimmered.has(i) || play.shoneAtMs(i, now) === null) return;
      this.shimmered.add(i);
      if (!this.feedback.shimmer) return;
      if (contextOf(this).soundEffects?.playNotes(EFFECTS[SHIMMER], 0, true)) this.sounded.push(dot.midi);
    });
  }

  override update(): void {
    const play = this.play;
    if (!play || this.leaving) return;
    const now = this.playNow();
    if (this.turns && this.stepTurns(this.turns, play, now)) return;
    this.shimmerNew(now);
    this.showRow(now);
    this.lightKey(now);
    this.pointKey();
    if (this.turns?.gamePlays) return;
    if (this.overAtMs === null && play.finished(now)) this.finish(now);
    // a tune over goes on by itself (ROW_RULES.goOnMs), or sooner with a key
    else if (!this.turns && rowGoesOn(this.overAtMs, now)) this.nextIfOver();
  }

  /** The song's turns move on; true when the row was drawn anew or left. */
  private stepTurns(turns: SongTurns, play: RowPlay, now: number): boolean {
    if (turns.alone(now)) { this.leave(); return true; }
    if (turns.update(now, play.untouched(now))) { this.newTurn(turns); return true; }
    const at = this.onDot()!;
    const dot = at.sounding ? `${at.sounding.phrase}:${at.sounding.dot}` : '';
    if (dot !== this.drawnDot) { this.drawnDot = dot; this.redraw(); return true; }
    return false;
  }

  /** The song went on to another turn: a new try, the game's turn, the whole song (its mark is kept then), or the shelf at its end. */
  private newTurn(turns: SongTurns): void {
    const { run } = turns;
    const mark = songMark(run);
    if (mark && (run.phase === 'whole' || (run.phase === 'done' && !run.hear))) void contextOf(this).profiles.keepYoungSong(songKey(turns.song.id, songWay(this.young)), mark);
    if (run.phase === 'done') { this.leave(); return; }
    this.startTune();
    if (run.phase === 'whole') this.kiur?.setMood('cheer', 3000);
  }

  /** The awaited key lit as the player's light settings say (a young player's after the wait alone, rule 2), where it can be seen. */
  private lightKey(now: number): void {
    const context = contextOf(this);
    const play = this.play;
    const at = this.turns?.gamePlays ? null : play?.awaiting ?? null;
    if (!play || at === null || !keyLightsOnDevice(context)) { context.lights.setLitKeys([]); this.offered = false; return; }
    const settings = lightSettingsFor(context.profiles.keyLights, this.young, this.lightWait ? lightWaitSeconds(this.lightWait) : undefined);
    const seen = context.keyboardSwitch.shown() || context.lights.onDevice?.() === true;
    this.offered = seen && settings.enabled;
    this.keyLight = keyLightAwaited(this.keyLight, at, play.awaitedSinceMs, play.heldBeforeMs);
    const lit = this.offered && keyLitNow(this.keyLight, settings, at, now);
    context.lights.setLitKeys(lit ? rowNotes([play.tune.dots[at]!]).map((note) => note.midi) : []);
  }

  /**
   * Kiur points from the awaited bubble down to its key (a pair's two) while the on-screen keys show (the maintainer's ask; ft_1_61 rule 9),
   * each frame, as the keys can be shown, hidden or moved at any time; the pointer redraws only when it changes.
   */
  private pointKey(): void {
    const kiur = this.kiur;
    const on = this.onDot();
    const place = this.awaitedAt;
    if (!kiur || kiur.dot === null || !on || !place) { kiur?.clearPoint(); return; }
    const context = contextOf(this);
    const { width } = this.scale;
    // of a pair both keys at once, and once the first is down only the other
    const down = this.play?.half(this.playNow()) ?? null;
    const targets = rowNotes([on.tune.dots[on.dot]!]).filter((note) => note.letter !== down).flatMap(({ letter, midi }) => {
      const key = pointedKey(midi, this.onStaff, this.hand);
      const rect = context.keyboardSwitch.keyRect?.(key);
      if (!rect) return [];
      const x = Math.max(0, Math.min(width, sceneXOfPage(rect.left + rect.width / 2, this.game.canvas.getBoundingClientRect(), width)));
      const pointer = keyPointer(place, place.r, { x, y: place.foot });
      return pointer ? [{ key, pointer, colour: noteColour(letter, this.young?.colours ?? 'classroom').fill }] : [];
    });
    if (targets.length === 0) kiur.clearPoint();
    else kiur.pointAt(targets, YOUNG_INK.ink);
  }

  /** A new tune (the current one again, or the next): the arrow on the first dot. */
  private startTune(): void {
    this.stopListening();
    this.overAtMs = null;
    this.result = null;
    const tune = this.turns ? this.turns.tune : this.tunes[this.tuneAt % Math.max(1, this.tunes.length)];
    contextOf(this).keyboardSwitch.setPale?.(this.turns?.run.phase === 'listen');
    if (this.onStaff && tune) contextOf(this).keyboardSwitch.setRange?.(staffKeys(rowNotes(this.songDots(tune)), this.hand));
    this.drawnDot = '';
    this.shimmered = new Set();
    this.sweepAtMs = null;
    // notes first (rule 11): holding comes once the teacher asks for it
    this.play = tune ? new RowPlay(tune, this.young !== undefined && youngHelpOn(this.young, 'holds'), this.playNow()) : null;
    this.keyLight = startKeyLightPlay();
    this.unsubscribe = contextOf(this).keyboard.onNote((event) => {
      if (!this.scene.isActive() || !this.play) return;
      const now = this.playNow();
      const on = event.kind === 'on' && event.velocity > 0;
      if (!on) { this.play.release(event.midi, now, event.source === 'on-screen'); return; }
      if (this.turns) {
        const listening = this.turns.run.phase === 'listen';
        const does = this.turns.key(event.midi, now);
        if (listening && does !== 'none') this.startTune();
        if (does !== 'play') return;
      }
      if (this.overAtMs !== null) { this.nextIfOver(); return; }
      const offered = this.offered;
      const heldMs = this.play.heldBeforeMs;
      const result = this.play.press(event.midi, now);
      if (result.verdict === 'wrong') {
        this.keyLight = keyLightAfterEvent(this.keyLight, { type: 'NoteJudged', verdict: 'wrong', stepIndex: result.dot });
        this.kiur?.setMood('hmm', 700);
      }
      // a pair's keys may come one by one, so like a chord of a piece it keeps no time (rule 3)
      if (result.verdict === 'right' && offered && !this.play.tune.dots[result.dot]!.under) this.countWait(result.reachMs, heldMs);
      if (result.verdict !== 'ignored') this.redraw();
    });
    this.redraw();
  }

  /** A young player's awaited dot that offered the light counts for the growing wait (rule 4), by the teacher's switches. */
  private countWait(reachMs: number | null, heldMs: number): void {
    if (!this.young || !this.lightWait) return;
    const step = youngWaitNote(this.young, this.lightWait, reachMs, heldMs);
    if (!youngHelpOn(this.young, 'grows')) return;
    this.lightWait = step.wait;
    this.waitCounted = true;
    if (step.keepsake) void giveLightKeepsake(contextOf(this));
  }

  private keepWait(): void {
    if (this.waitCounted && this.lightWait) void contextOf(this).profiles.keepLightWait(this.lightWait);
    this.waitCounted = false;
  }

  private finish(now: number): void {
    this.overAtMs = now;
    this.result = this.play?.summary(now) ?? null;
    if (this.result && tuneClean(this.result)) {
      this.kiur?.setMood('cheer', 1500);
      this.shimmerNew(now);
      // a clean tune shines once more from end to end, and comes to rest (ft_1_42)
      if (this.feedback.shine) this.sweepAtMs = now;
      if (this.feedback.shimmer && contextOf(this).soundEffects?.playNotes(EFFECTS[CLEAN_TUNE], -SPARKLE_AFTER_S, true)) this.sounded.push('clean');
    }
    const clean = this.result !== null && tuneClean(this.result);
    if (this.turns && this.play) this.turns.played(clean, clean && this.steady(this.turns, this.play), now);
    contextOf(this).lights.setLitKeys([]);
    this.keepWait();
    this.redraw();
  }

  protected override goesOnNow(): (() => void) | null {
    return this.overAtMs === null || this.turns ? null : () => this.nextIfOver();
  }

  /** After a tune: a clean one (every dot right at first try, every bubble full) moves on; otherwise the same again. */
  private nextIfOver(): void {
    const play = this.play;
    if (this.turns || !play || this.overAtMs === null || this.result === null || this.playNow() - this.overAtMs < AGAIN_PAUSE_MS) return;
    if (tuneClean(this.result)) this.tuneAt += 1;
    this.startTune();
  }

  /** The same tune again, or the next one, at any time: nothing locks (levels never lock). */
  protected override toolbarItems(): ToolbarItem[] {
    if (!this.play) return [];
    const { turns } = this;
    if (turns) {
      const { phase } = turns.run;
      return [
        { label: displayText(t('young.song.hear')), icon: TOOL_ICONS.repeat, iconOnly: true, tooltip: t('young.song.hear'), ...(phase === 'play' || phase === 'listen' ? {} : { disabled: true }), onClick: () => { turns.hearAgain(this.playNow()); this.newTurn(turns); } },
        exampleSpeedItem(this, () => { turns.playAnew(this.playNow()); this.redraw(); }),
        { label: displayText(t('young.song.next')), icon: TOOL_ICONS.skip, iconOnly: true, tooltip: t('young.song.next'), onClick: () => { turns.skip(this.playNow()); this.newTurn(turns); } },
      ];
    }
    return [
      { label: displayText(t('young.row.again')), icon: TOOL_ICONS.repeat, iconOnly: true, tooltip: t('young.row.again'), onClick: () => this.startTune() },
      { label: displayText(t('young.row.next')), icon: TOOL_ICONS.skip, iconOnly: true, tooltip: t('young.row.next'), main: this.overAtMs !== null, onClick: () => { this.tuneAt += 1; this.startTune(); } },
    ];
  }

  /**
   * The settings bar (ft_1_20.AC31): the on-screen keyboard shown or not, one press each way, lit while shown, so the youngest
   * sees the coloured keys beside the piano's own (the maintainer's ask; d099).
   */
  protected override settingsItems(): ToolbarItem[] {
    const keys = contextOf(this).keyboardSwitch;
    const label = t('settings.showKeyboard');
    return [{ label, icon: ICONS.freePlay, tooltip: label, active: keys.shown(), ...(keys.enabled() ? {} : { disabled: true }), onClick: () => { keys.toggle(); this.redraw(); } }];
  }

  protected override bandActions(): ToolbarItem[] {
    return this.toolbarItems();
  }

  private stopListening(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.stopListening();
    startScene(this, 'colourShelf', this.songId === undefined ? undefined : { from: this.songId });
  }
}
