import chordsJson from '../../content/trainer/chords.json';
import { CHORD_LIVES, ChordRound, chordLabel, loadChordContent, wrongKeySpelling } from '../core/trainer/chordTrainer';
import { levelReached, roundResultLine } from '../core/trainer/trainerResult';
import { stepDifficulty } from '../core/progression/trainerReward';
import { displayText } from '../core/text/language';
import { noteLabel } from '../core/text/noteName';
import { notInMark } from '../core/text/marks';
import { t } from '../core/text/strings';
import { rankBadge } from './ui/pixel/rankArt';
import { contextOf } from './context';
import { RoundEvidence } from './trainerEvidence';
import { SessionKeeper } from './trainerSessionKeeper';
import { C } from './ui/pixel/palette';
import { heartRow } from './ui/pixel/hearts';
import { PixelScene, type ToolbarItem } from './ui/pixel/PixelScene';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { openOverlay, startScene } from './scenes';
import { watchKeyBash } from './practice/bashDoor';
import { StaffView } from './ui/staff/StaffView';
import { noteTrainerLayout } from '../core/trainer/staffFrame';
import { staffSpaceLimits } from '../core/layout/canvasSize';

/** The chord's name: big, in the middle of the main area (art pixels: its top, and how many times the font size). */
const NAME_Y = 40;
const NAME_ZOOM = 5;
/** The words under the hearts: the wrong note named, or how many chords were played. */
const WORDS_Y = 26;
/** After the round, its result under the chord's name, and a new level under that (art pixels). */
const RESULT_Y = NAME_Y + 7 * NAME_ZOOM + 8;
const LEVEL_Y = RESULT_Y + 12;
/** After the last life a key starts a new round, but not the key that lost it (ms of wall time). */
const AGAIN_PAUSE_MS = 1000;

/** The staff note's range (ft_1_29.AC6): middle C up to the B above, on the treble staff. */
const STAFF_RANGE = { low: 60, high: 71 };
/** The staff under the chord's name, to the main area's foot less this (art pixels). */
const STAFF_FOOT = 4;

const content = loadChordContent(chordsJson);

/**
 * Chord from its name (ft_1_29 slice B): the name stands large, and the student plays the chord, any inversion, any octave,
 * all its notes held together. A key outside the chord costs one of three lives and is named; every right chord's XP is saved
 * at once. The rules are `core/trainer/chordTrainer.ts`, the chords and steps `content/trainer/chords.json`; this scene draws
 * the name and the hearts and hands each key to the round.
 */
export class ChordTrainerScene extends PixelScene {
  /** A screen of the application layer (d338): its words and icons sharp, Kiur, the frame and the prizes pixel. */
  protected override sharpText = true;
  protected override keyboardNavigation = false;

  private stepIndex = 0;
  private round!: ChordRound;
  private roundCount = 0;
  /** The round's answers, kept as evidence when it ends or is left (core_14.AC2). */
  private evidence: RoundEvidence | null = null;
  /** The visit as a session: kept when the student leaves, summed up for the summary screen (ft_0_10 reward signals). */
  private keeper!: SessionKeeper;
  private leaving = false;
  /** The last key outside the chord, named under the hearts; null after a right chord. */
  private wrong: number | null = null;
  /** The key not in the chord as its chip shows it ("C#✗"), for tests; null with none. */
  notInShown: string | null = null;
  private overAtMs: number | null = null;
  /** The level this round's XP took the player up to, shown until the next round; null when it stayed. */
  private level: number | null = null;
  private unsubscribe: (() => void) | null = null;
  private staff: StaffView | null = null;

  constructor() {
    super('chordTrainer');
  }

  override create(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.leave());
    this.keeper = new SessionKeeper(contextOf(this).profiles, 'chord');
    this.events.once('shutdown', () => {
      this.stopListening();
      this.evidence?.keep();
      this.keeper.finish();
    });
    // key bashing brings Kiur to the door here too (ft_1_15.AC8); the door is the way out
    watchKeyBash(this, contextOf(this).keyboard, () => this.leave());
    this.input.on('pointerdown', (_pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length === 0) this.againIfOver();
    });
    this.startRound(this.stepIndex);
    super.create();
  }

  protected override back(): void {
    this.leave();
  }

  protected override clear(): void {
    this.staff?.destroy();
    this.staff = null;
  }

  protected draw(): void {
    const { width } = this.px;
    const naming = contextOf(this).profiles.noteNaming;
    this.sky();
    const state = this.round.state();
    for (const heart of heartRow(this, width, state.lives, CHORD_LIVES)) this.root.add(heart);
    this.notInShown = null;
    if (this.wrong === null && state.solved > 0) this.markLine(width / 2, WORDS_Y, [TOOL_ICONS.triad, String(state.solved)]);
    const name = this.label(0, NAME_Y, chordLabel(this.round.target(), naming), state.over ? C.lock : C.white, { shadow: false });
    name.setScale(NAME_ZOOM);
    name.x = Math.floor(width / 2 - name.displayWidth / 2);
    if (this.wrong !== null) {
      // the wrong key spelled on the side of the chord's key: with flats for F or c
      const chord = this.round.target();
      const note = noteLabel(wrongKeySpelling(chord, this.wrong), naming).replace(/(?<=.)b/, '♭');
      // the key played, crossed, on a chip right beside the chord's name (d312)
      this.notInShown = notInMark(note);
      const chip = this.markChipSize(this.notInShown);
      const left = Math.min(width - chip.width - 2, name.x + name.displayWidth + 6);
      this.markChip(left + chip.width / 2, Math.round(NAME_Y + (7 * NAME_ZOOM - chip.height) / 2), this.notInShown);
    }
    if (!state.over) this.drawStaffNote();
    if (state.over) this.markLine(width / 2, RESULT_Y, [TOOL_ICONS.triad, roundResultLine({ unit: 'chords', right: state.solved, xp: state.xp })]);
    // a new level: its rank shield and number (d312)
    if (this.level !== null) this.markLine(width / 2, state.over ? LEVEL_Y : RESULT_Y, [{ fine: rankBadge(this.level) }, String(this.level)], C.gold);
  }

  /**
   * The chord's note on the staff (ft_1_29.AC6), under its name: a whole note on the treble staff, read as the note trainer's
   * is, whose key must be among the chord's. None on a step without one, and none once the round is over (its result stands there).
   */
  private drawStaffNote(): void {
    const note = this.round.staffNote();
    if (!note) return;
    const { profiles } = contextOf(this);
    const { scale } = this.px;
    const topRow = RESULT_Y - 4;
    const top = this.mainTop + topRow * scale;
    const height = Math.max(1, (this.mainRows - topRow - STAFF_FOOT) * scale);
    const options = { viewport: { width: this.scale.width, height }, ...staffSpaceLimits(this.scale.zoom), staffGap: profiles.staffGap, noteNaming: profiles.noteNaming };
    const layout = noteTrainerLayout(note.midi, [STAFF_RANGE], 0, options, { ...profiles.staffSettings, lines: 1 }, note.spelling);
    this.staff = new StaffView(this, layout, undefined, { noteNames: false, fingers: false }, { x: 0, y: top }, []);
  }

  /** A new round on step `index`: three lives, no XP and a fresh seed. */
  private startRound(index: number): void {
    this.stepIndex = index;
    this.roundCount += 1;
    this.wrong = null;
    this.overAtMs = null;
    this.level = null;
    this.stopListening();
    this.evidence?.keep();
    this.keeper.session.nextItem();
    // a right chord is paid by the step and how new the chord is, and saved at once (ft_0_10 reward signals)
    this.round = new ChordRound(content, index, `${Date.now()}-${this.roundCount}`, this.trainerPay(stepDifficulty(index, content.steps.length)));
    const evidence = new RoundEvidence(contextOf(this).profiles, { kind: 'chords', step: content.steps[index]!.id });
    this.evidence = evidence;
    this.unsubscribe = contextOf(this).keyboard.onNote((event) => {
      if (!this.scene.isActive()) return;
      if (this.round.state().over) {
        if (event.kind === 'on' && event.velocity > 0) this.againIfOver();
        return;
      }
      const levelBefore = contextOf(this).profiles.progress.level.level;
      const xpBefore = this.round.state().xp;
      const result = this.round.press(event);
      if (result.verdict === 'wrong') {
        this.wrong = result.midi;
        evidence.miss();
        this.keeper.session.miss();
        if (this.round.state().over) {
          this.overAtMs = performance.now();
          evidence.keep();
        }
      } else if (result.verdict === 'correct') {
        this.wrong = null;
        evidence.right();
        this.keeper.session.right(this.round.state().xp - xpBefore);
        // the round's pay saved the XP of a right chord at once, so a lost round cannot take it away
        this.level = levelReached(levelBefore, contextOf(this).profiles.progress.level.level) ?? this.level;
      } else {
        return;
      }
      this.redraw();
    });
    this.redraw();
  }

  private againIfOver(): void {
    if (this.overAtMs !== null && performance.now() - this.overAtMs >= AGAIN_PAUSE_MS) this.startRound(this.stepIndex);
  }

  /** The step, named (cycling through the content's steps, each press a new round) and, after the last life, the loop. */
  protected override toolbarItems(): ToolbarItem[] {
    const items: ToolbarItem[] = [
      // the stairs and the step's name, as every trainer's step reads (the note and ear trainers' stairs and number)
      { label: displayText(t(content.steps[this.stepIndex]!.nameKey)), value: displayText(t(content.steps[this.stepIndex]!.nameKey)), icon: TOOL_ICONS.steps, tooltip: t('chords.stepTip'), onClick: () => this.startRound((this.stepIndex + 1) % content.steps.length) },
    ];
    if (this.round.state().over) items.push({ label: displayText(t('theory.again')), icon: TOOL_ICONS.repeat, iconOnly: true, tooltip: t('theory.again'), main: true, onClick: () => this.startRound(this.stepIndex) });
    return items;
  }

  protected override bandActions(): ToolbarItem[] {
    return this.toolbarItems();
  }

  private stopListening(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  /** Leave for the room: the session is kept and, when it was one, its summary is read first (ft_0_10 reward signals). */
  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.stopListening();
    this.evidence?.keep();
    const summary = this.keeper.finish();
    if (summary) void openOverlay(this, 'trainerSummary', { summary }).then(() => startScene(this, 'profile'));
    else startScene(this, 'profile');
  }
}
