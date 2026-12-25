import type { Chart } from '../core/chart';
import type { StepRow } from '../core/learn/rowQuest';
import { colourFor, colourName, MODE_STEPS, MODE_RULES, modeCounts, modeMiss, modePage, nextModeRound, type ChosenMode, type ModeStep, type ModeStepId } from '../core/mode';
import { Random } from '../core/random';
import type { RoundFor, TransposeTune } from '../core/transpose';
import { MODE_COLOURS } from '../core/variation';
import { contextOf } from './context';
import { MARK, STAFF_TOP } from './quests/FourBarsScene';
import type { TrainerKind } from './quests/TuneRoundsScene';
import { TwoLineRoundsScene, type LinesPage } from './quests/TwoLineRoundsScene';
import type { SharpIcon } from './ui/sharp/shapes';
import { keyMark, signMark, type MissMark } from './ui/sharp/transposeShapes';

/** The key's name over the clef of its line, and its gap over the clef, in art pixels; and how far the clef reaches over its staff, in staff spaces. */
const NAME = 11;
const NAME_GAP = 2;
const CLEF_TOP = 1.7;
/** The torn edge of the paper, which no name covers, in art pixels. */
const PAPER_EDGE = 3;

/**
 * Major and minor (ft_1_76): four bars of a tune the student knows in the one, over the same bars on the same home note in the
 * other, with notes missing there. The student plays them, and at the end the changed line sounds whole. From the stand either way
 * round may come; a character asks for the one it wants that day. The rules are in `core/mode/`.
 */
export class ModeScene extends TwoLineRoundsScene<ModeStepId, ModeStep, ChosenMode> {
  protected readonly kind: TrainerKind<ModeStep> = { pay: 'modes', steps: MODE_STEPS, row: () => MODE_RULES.row, asked: 'modes.listen', whole: 'modes.whole' };

  constructor() {
    super('modes');
  }

  protected get progress(): StepRow<ModeStepId> {
    return contextOf(this).profiles.modeProgress;
  }

  protected keep(progress: StepRow<ModeStepId>): Promise<boolean> {
    return contextOf(this).profiles.saveModes(progress);
  }

  protected makeRound(tunes: readonly TransposeTune[], who: RoundFor, step: ModeStep, seed: string): ChosenMode | null {
    const { wish } = this;
    const colours = wish === undefined ? new Random(`colour#${seed}`).shuffle(step.pair.map((m) => MODE_COLOURS[m])) : [colourFor(step, wish)];
    for (const to of colours) {
      const round = nextModeRound(tunes, who, step, to, seed);
      if (round) return round;
    }
    return null;
  }

  protected showRound(): void {
    this.clearRound();
    this.showStaff();
  }

  protected makePage(): LinesPage {
    return modePage(this.round, this.step);
  }

  protected get written(): Chart {
    return this.round.written;
  }

  protected get played(): Chart {
    return this.round.turned;
  }

  protected counts(): boolean {
    return modeCounts(this.round, this.missedNotes);
  }

  /** The line above; where the student plays the same back, that line itself. */
  protected chartOf(sounds: 'asked' | 'whole'): Chart {
    return sounds === 'asked' && this.step.answer === 'turned' ? this.round.written : this.round.turned;
  }

  protected placeOf(sounds: 'asked' | 'whole', index: number): number {
    return this.place[(sounds === 'asked' ? 0 : this.page.movedFrom) + index]!;
  }

  protected isRight(midi: number): boolean {
    return this.askedNow.some((i) => this.keyOf(i) === midi);
  }

  protected missOf(played: number, note: number): MissMark | null {
    const missed = modeMiss(this.round, this.round.asked[note]!, played);
    if (missed === null || missed.miss === 'sign') return missed;
    return { miss: 'direction', up: missed.up, far: missed.letters > 1 };
  }

  /** A changed note's sign, where the step tells it. */
  protected override told(note: number): SharpIcon | null {
    const { round, step } = this, index = round.asked[note]!;
    return step.told === 'sign' && round.changed.includes(index) ? signMark(round.turned.notes[index]!.spelling.alter, MARK) : null;
  }

  /** Each line's key over its clef. */
  protected override drawUnder(_layer: Phaser.GameObjects.Container, image: (x: number, y: number, icon: SharpIcon, name: string) => void): void {
    const { layout } = this.session!, { scale } = this.px, { round, step } = this;
    if (!layout) return;
    this.session!.staffView?.setInks(this.lostInks);
    const { noteNaming } = contextOf(this).profiles, left = Math.min(...layout.staffLines.map((l) => l.x1)) / scale;
    const name = (line: number, which: 'written' | 'turned') => {
      const system = layout.systems[line];
      if (system) image(left, Math.max(STAFF_TOP + PAPER_EDGE, STAFF_TOP + (system.topLineY - CLEF_TOP * layout.staffSpace) / scale - NAME - NAME_GAP), keyMark(colourName(round, which, noteNaming), NAME), `key:${which}`);
    };
    if (this.offPage) {
      // the line read stands in the one key and is played in the other
      const [from, to] = [colourName(round, 'written', noteNaming), colourName(round, 'turned', noteNaming)];
      image(left, Math.max(STAFF_TOP + PAPER_EDGE, STAFF_TOP + (layout.systems[0]!.topLineY - CLEF_TOP * layout.staffSpace) / scale - NAME - NAME_GAP), keyMark(`${from} → ${to}`, NAME), 'key:turned');
    } else if (step.answer === 'turned') {
      name(0, 'written');
      name(1, 'turned');
    } else if (this.phase === 'over') name(0, 'turned');
  }
}
