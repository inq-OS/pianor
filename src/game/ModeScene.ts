import type { Chart } from '../core/chart';
import { gapSlots } from '../core/layout/gapSlots';
import type { StepRow } from '../core/learn/rowQuest';
import { colourName, MODE_OPEN, MODE_RULES, modeCounts, modeMiss, modePage, nextModeRound, type ChosenMode, type ModeStep, type ModeStepId } from '../core/mode';
import { Random } from '../core/random';
import type { RoundFor, TransposeTune } from '../core/transpose';
import { MODE_ARGS } from '../core/variation';
import { contextOf } from './context';
import { STAFF_TOP } from './quests/FourBarsScene';
import type { TrainerKind } from './quests/TuneRoundsScene';
import { TwoLineRoundsScene, type LinesPage } from './quests/TwoLineRoundsScene';
import type { SharpIcon } from './ui/sharp/shapes';
import { keyMark, signMark, type MissMark } from './ui/sharp/transposeShapes';

/** The key's name over the clef of its line, and its gap over the clef, in art pixels; and how far the clef reaches over its staff, in staff spaces. */
const NAME = 11;
const NAME_GAP = 2;
const CLEF_TOP = 1.7;
/** A changed note's sign in its empty place, in art pixels, and the share of the place it takes at most. */
const SIGN = 14;
const SIGN_SHARE = 0.9;

/**
 * Major and minor (ft_1_76): four bars of a tune the student knows in the one, over the same bars on the same home note in the
 * other, with notes missing there. The student plays them, and at the end the changed line sounds whole. From the stand either way
 * round may come; a character asks for the one it wants that day. The rules are in `core/mode/`.
 */
export class ModeScene extends TwoLineRoundsScene<ModeStepId, ModeStep, ChosenMode> {
  protected readonly kind: TrainerKind<ModeStep> = { pay: 'modes', steps: MODE_OPEN, row: () => MODE_RULES.row, asked: 'modes.listen', whole: 'modes.whole' };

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
    const colours = wish === undefined ? new Random(`colour#${seed}`).shuffle(MODE_ARGS) : [wish];
    for (const to of colours) {
      const round = nextModeRound(tunes, who, step, to, seed);
      if (round) return round;
    }
    return null;
  }

  protected showRound(): void {
    this.returned = new Set();
    this.showStaff();
  }

  protected makePage(): LinesPage {
    return modePage(this.round, this.step);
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

  /** Each line's key over its clef, and in the empty places of the changed notes their signs, where the step tells them. */
  protected override drawUnder(_layer: Phaser.GameObjects.Container, image: (x: number, y: number, icon: SharpIcon, name: string) => void): void {
    const { layout } = this.session!, { scale } = this.px, { round, step, missing } = this;
    if (!layout) return;
    const { noteNaming } = contextOf(this).profiles, left = Math.min(...layout.staffLines.map((l) => l.x1)) / scale;
    const name = (line: number, which: 'written' | 'turned') => {
      const system = layout.systems[line];
      if (system) image(left, STAFF_TOP + (system.topLineY - CLEF_TOP * layout.staffSpace) / scale - NAME - NAME_GAP, keyMark(colourName(round, which, noteNaming), NAME), `key:${which}`);
    };
    if (step.answer === 'turned') {
      name(0, 'written');
      name(1, 'turned');
    } else if (this.phase === 'over') name(0, 'turned');
    if (step.told !== 'sign') return;
    const changed = new Set(round.changed);
    for (const slot of gapSlots(layout, missing.filter((i) => changed.has(round.asked[i]!)))) {
      const size = Math.min(SIGN, (slot.w / scale) * SIGN_SHARE);
      image((slot.x + slot.w / 2) / scale - size / 2, STAFF_TOP + (slot.y + slot.h / 2) / scale - size / 2, signMark(round.turned.notes[round.asked[slot.note]!]!.spelling.alter, size), 'sign');
    }
  }
}
