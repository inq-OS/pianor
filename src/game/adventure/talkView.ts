import type Phaser from 'phaser';
import type { CharacterDef } from '../../core/character/character';
import type { StringKey } from '../../core/contracts';
import type { Conversation, Effect } from '../../core/dialogue/conversation';
import type { Outcome, TalkFacts, TalkStep } from '../../core/dialogue/talk';
import { chooseInTalk, openTalk, pressInTalk, type TalkFlow } from '../../core/dialogue/talkFlow';
import type { Rect } from '../../core/layout/rect';
import { choiceLayout, lineSpot, studentHead, TALK, type LineArea, type Point } from '../../core/layout/talk';
import { choiceNote, choiceRows, choiceWords, spokenLine, spokenPages, talkBoard, talkColour } from '../ui/pixel/talkArt';
import { PixelImage } from '../ui/pixel/PixelObjects';
import { NAV_TAG_SMALL } from '../ui/sharp/pianoNavShapes';
import type { PianoTarget } from '../ui/piano/PianoNavigator';
import { lineText } from './sceneScript';
import { LINE_HEIGHT } from '../ui/pixel/font';
import { ART_DETAIL, BOARD_ROWS } from '../../core/layout/frame';
import type { Bitmap } from '../ui/pixel/bitmap';

/** From the plate to the edge of the screen: inside the picture, past its frame. */
const PLATE_EDGE = 48;
/** Between the card and the line beside it, or the edge of the picture. */
const CARD_GAP = 6;

/** Where the conversation is drawn: the main area's size (the choices' board along its foot) and the speaker's head. */
export interface TalkPlace {
  readonly area: LineArea;
  /** The character's head, in art pixels of the main area. */
  readonly head: Point;
  /** What it speaks of as a picture, in fine pixels, shown while the talk is open. */
  readonly card?: Bitmap;
  /** What is learned with the character (`learnPlate`), in the picture's upper corner while the talk is open. */
  readonly plate?: Bitmap;
}

export interface TalkHandlers {
  /** A node was shown: apply its flag and item effects to the world and save. */
  effects(effects: readonly Effect[]): void;
  /** The character has told what it remembers of the student (ft_1_22.AC14). */
  remembered(line: StringKey): void;
  /** The character speaks (true) or listens (false): its figure shows its state. */
  speaking(on: boolean): void;
  /** The talk is over; the outcome of its last node, if it had one (`teach`, `exchange`, `checkup` start playing); `heardOut`: its last line was heard and no choice was made on the way. */
  ended(outcome: Outcome | undefined, heardOut: boolean): void;
}

/** The words of a line, a page at a time (the game's font), for `talkFlow`. */
const pagesOf = (key: StringKey, words?: TalkStep['words']): number => spokenPages(lineText(key, words)).length;

/**
 * A conversation drawn over a scene (ft_1_22.AC1; the painter's look `talkArt.ts`, its places `core/layout/talk.ts`):
 * the speaker's line over their head, a page at a time; the student's choices on the board over the band, each lit under
 * the pointer or the keys. A press anywhere, Space or Enter turns the page; the arrows and Enter, a number key or a click
 * pick a choice; Esc leaves. What is said and what follows is `core/dialogue/talkFlow.ts`: this only draws it.
 */
export class TalkView {
  private flow: TalkFlow | null;
  private lit = 0;
  private chose = false;
  private readonly objects: Phaser.GameObjects.GameObject[] = [];
  /** While choosing: for each choice, show it lit (true) or dim. */
  private lights: ((on: boolean) => void)[] = [];
  /** Where the line, or each choice, stands now, in art pixels of the main area. */
  private places: PianoTarget['rect'][] = [];
  /** The board of the choices while it is up: its top, and where the note of each choice for the piano's keys stands. */
  private board: { readonly top: number; readonly tagX: readonly number[] } | null = null;

  private constructor(
    private readonly scene: Phaser.Scene,
    private layer: Phaser.GameObjects.Container,
    private readonly conversation: Conversation,
    private readonly character: CharacterDef,
    private place: TalkPlace,
    private readonly handlers: TalkHandlers,
    flow: TalkFlow,
  ) {
    this.flow = flow;
  }

  /** Opens the talk; null (and nothing drawn) when the conversation has nothing to say with these facts. */
  static open(scene: Phaser.Scene, layer: Phaser.GameObjects.Container, conversation: Conversation, character: CharacterDef, facts: TalkFacts, place: TalkPlace, handlers: TalkHandlers): TalkView | null {
    const flow = openTalk(conversation, facts, pagesOf);
    if (!flow) return null;
    const view = new TalkView(scene, layer, conversation, character, place, handlers, flow);
    view.shown();
    return view;
  }

  /** What the talk shows now; null once it is over. For the tests and the self-playing demo. */
  get state(): { showing: TalkFlow['showing']; node: string; line: StringKey; words?: TalkStep['words']; page: number; choices: StringKey[]; lit: number } | null {
    const f = this.flow;
    return f ? { showing: f.showing, node: f.step.node, line: f.said ?? f.step.line, ...(f.step.words && !f.said ? { words: f.step.words } : {}), page: f.page, choices: f.step.choices.map((c) => c.text), lit: this.lit } : null;
  }

  /** The index of the shown choice that leads to a node starting `outcome` by the fewest further choices (the self-playing demo); -1 when none does. */
  choiceTo(outcome: 'teach' | 'exchange' | 'lastWord' | 'boatRound' | 'ember' | 'halves' | 'trade'): number {
    const f = this.flow;
    if (!f || f.showing !== 'choices') return -1;
    // a node with a condition may pass on to its `next`, so both are looked at
    const leads = (id: string) => [this.conversation.nodes[id], this.conversation.nodes[this.conversation.nodes[id]?.next ?? '']];
    const starts = (id: string) => leads(id).some((node) => (node?.effects ?? []).some((e) => outcome in e));
    const seen = new Set<string>();
    let open = f.step.choices.map((c, at) => ({ at, id: c.next }));
    while (open.length > 0) {
      const found = open.find(({ id }) => starts(id));
      if (found) return found.at;
      for (const { id } of open) seen.add(id);
      open = open.flatMap(({ at, id }) => leads(id).flatMap((node) => node?.choices ?? []).map((c) => ({ at, id: c.next }))).filter(({ id }) => !seen.has(id));
    }
    return -1;
  }

  /** A press anywhere (a click, Space, Enter): the next page or the next node; while choosing, Enter picks the lit choice. */
  press(): void {
    const f = this.flow;
    if (!f) return;
    if (f.showing === 'choices') return this.choose(this.lit);
    this.advance(pressInTalk(this.conversation, f, pagesOf), f.step.outcome);
  }

  /** Pick choice `index` of the ones shown (a click, a number key, or Enter on the lit one). */
  choose(index: number): void {
    const f = this.flow;
    if (!f || f.showing !== 'choices' || index < 0 || index >= f.step.choices.length) return;
    this.chose = true;
    this.flow = chooseInTalk(f, index, pagesOf);
    this.draw();
  }

  /** Light the choice above (-1) or below (1), wrapping round. */
  moveLit(by: -1 | 1): void {
    const f = this.flow;
    if (!f || f.showing !== 'choices') return;
    const n = f.step.choices.length;
    this.light((this.lit + by + n) % n);
  }

  /** Esc: the talk ends here, nothing more is said or played. */
  leave(): void {
    if (!this.flow) return;
    this.flow = null;
    this.clear();
    this.handlers.speaking(false);
    this.handlers.ended(undefined, false);
  }

  /**
   * Keys while talking: true when the key was the talk's (the scene then stops it). A held Space or Enter and Tab are
   * the talk's too, doing nothing, so they never reach the buttons under the talk.
   */
  key(e: KeyboardEvent): boolean {
    if (!this.flow) return false;
    if (e.key === 'Escape') this.leave();
    else if (e.key === ' ' || e.key === 'Enter') { if (!e.repeat) this.press(); }
    else if (e.key === 'ArrowUp') this.moveLit(-1);
    else if (e.key === 'ArrowDown') this.moveLit(1);
    else if (/^[1-9]$/.test(e.key)) this.choose(Number(e.key) - 1);
    else if (e.key !== 'Tab') return false;
    return true;
  }

  /** The top of the choices' board while it is up, else null: the signs of the piano's end keys stand over it (ft_1_90). */
  get boardTop(): number | null {
    return this.board?.top ?? null;
  }

  /** What the piano's keys press (ft_1_90): each choice shown, or the line, which goes on. */
  pianoTargets(): PianoTarget[] {
    const f = this.flow;
    if (!f) return [];
    return this.places.map((rect, i) => f.showing === 'choices'
      ? { name: `${f.step.node}:${i}`, rect, smallTagAt: { x: this.board?.tagX[i] ?? 0, y: rect.y + rect.height / 2 }, press: () => this.choose(i), point: (on) => { if (on) this.light(i); } }
      : { name: `${f.step.node}:${f.showing}:${f.page}`, rect, press: () => this.press(), point: () => undefined });
  }

  /** Remove what the talk drew (the scene is drawn again, or the talk ended). */
  clear(): void {
    this.lights = [];
    this.places = [];
    this.board = null;
    this.objects.forEach((o) => o.destroy());
    this.objects.length = 0;
  }

  /** Draw again where the screen now is (after the scene was drawn again on a resize). */
  redrawIn(layer: Phaser.GameObjects.Container): void {
    this.layer = layer;
    this.draw();
  }

  /** What the character teaches, from the line on that says so; drawn with that line. */
  showPlate(plate: Bitmap | undefined): void {
    if (plate) this.place = { ...this.place, plate };
  }

  private advance(next: TalkFlow | null, outcome: Outcome | undefined): void {
    this.flow = next;
    if (!next) {
      this.clear();
      this.handlers.speaking(false);
      this.handlers.ended(outcome, !this.chose);
      return;
    }
    this.shown();
  }

  /** A step was reached: hand its effects over once, then draw it. */
  private shown(): void {
    const f = this.flow!;
    if (f.newEffects.length > 0) this.handlers.effects(f.newEffects);
    if (f.step.recalled) this.handlers.remembered(f.step.line);
    this.lit = 0;
    this.draw();
  }

  private add<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.layer.add(object);
    this.objects.push(object);
    return object;
  }

  private draw(): void {
    this.clear();
    const f = this.flow;
    if (!f) return;
    const { area } = this.place;
    // a press anywhere on the screen is the talk's: the scene and the band under it take none while it is open
    const catcher = this.add(this.scene.add.zone(0, -area.h, area.w, area.h * 3).setOrigin(0).setInteractive());
    // while choosing, a click beside the choices does nothing: only a click on one picks it (no stray pick by a student's tap)
    catcher.on('pointerup', () => { if (this.flow?.showing !== 'choices') this.press(); });
    const characterSpeaks = f.showing === 'line' && f.step.speaker === 'character';
    this.handlers.speaking(characterSpeaks);
    if (f.showing === 'choices') {
      this.drawPlate();
      return this.drawChoices(f);
    }
    const student = f.showing === 'student' || f.step.speaker === 'student';
    const text = f.said ? lineText(f.said) : lineText(f.step.line, f.step.words);
    const pages = spokenPages(text);
    const rows = pages[f.page] ?? [];
    const colour = student ? talkColour('student') : talkColour(f.step.speaker, this.character.id);
    // a page with more after it ends in a small arrow: a press turns to the next
    const words = spokenLine(rows, colour, f.page + 1 < pages.length);
    const head = student ? studentHead(area) : this.place.head;
    const spot = lineSpot({ head, size: { w: words.width, h: words.height }, area });
    this.drawPlate({ ...spot, w: words.width, h: words.height });
    this.add(new PixelImage(this.scene, spot.x, spot.y, words).setName('talkLine'));
    this.places = [{ x: spot.x, y: spot.y, width: words.width, height: words.height }];
    if (!student) this.drawCard({ ...spot, w: words.width, h: words.height });
  }

  /** The plate stands in the upper corner on the side the character does not stand on, under the corner buttons; where `line` needs that room, lower, just over where the choices come. A talk that speaks of a picture shows that alone. */
  private drawPlate(line?: Rect): void {
    const { area, head, plate } = this.place;
    if (!plate || this.place.card) return;
    const x = head.x > area.w / 2 ? PLATE_EDGE : area.w - plate.width - PLATE_EDGE, top = (area.corners?.rows ?? 0) + CARD_GAP;
    const meets = line && line.x < x + plate.width && line.x + line.w > x && line.y < top + plate.height && line.y + line.h > top;
    this.add(new PixelImage(this.scene, x, meets ? area.h - BOARD_ROWS - plate.height - CARD_GAP : top, plate).setName('talkPlate'));
  }

  /** The card stands beside the line that speaks of it, on the side with more room; without a line, or with no room there, over the choices, on the side the character does not stand on. */
  private drawCard(line?: Rect): void {
    const { area, head, card } = this.place;
    if (!card) return;
    const w = card.width / ART_DETAIL, h = card.height / ART_DETAIL, after = line ? area.w - line.x - line.w : 0;
    const beside = line && Math.max(line.x, after) >= w + 2 * CARD_GAP
      ? { x: line.x > after ? line.x - w - CARD_GAP : line.x + line.w + CARD_GAP, y: Math.max((area.corners?.rows ?? 0) + 1, Math.round(line.y + (line.h - h) / 2)) } : null;
    const { x, y } = beside ?? { x: head.x > area.w / 2 ? CARD_GAP : area.w - w - CARD_GAP, y: area.h - BOARD_ROWS - h - CARD_GAP };
    this.add(new PixelImage(this.scene, x, y, card).setScale(1 / ART_DETAIL).setName('talkCard'));
  }

  private drawChoices(f: TalkFlow): void {
    const { area } = this.place;
    const top = area.h - BOARD_ROWS;
    const width = area.w;
    this.add(new PixelImage(this.scene, 0, top, talkBoard(width)).setName('talkBoard'));
    this.drawCard();
    const texts = f.step.choices.map((c) => lineText(c.text));
    const { textWidth } = choiceLayout({ rows: texts.map(() => 1), lineHeight: LINE_HEIGHT, width });
    const { choices } = choiceLayout({ rows: texts.map((s) => choiceRows(s, textWidth)), lineHeight: LINE_HEIGHT, width });
    this.places = choices.map(({ hit }) => ({ x: hit.x, y: top + hit.y, width: hit.w, height: hit.h }));
    // the note of the piano's keys stands right after the words (ft_1_90), over their end when they fill the line
    const tagAt = (i: number) => Math.min(choices[i]!.text.x + choiceWords(texts[i]!, textWidth, false).width + 4 + NAV_TAG_SMALL.w / 2, width - TALK.choiceLeft / 2 - NAV_TAG_SMALL.w / 2);
    this.board = { top, tagX: choices.map((_, i) => tagAt(i)) };
    // each choice is drawn dim and lit once; lighting one only shows the other picture, so the pointer's zones stay put
    this.lights = choices.map((spot, i) => {
      const looks = [false, true].map((lit) => [
        this.add(new PixelImage(this.scene, spot.bullet.x, top + spot.bullet.y, choiceNote(lit))),
        this.add(new PixelImage(this.scene, spot.text.x, top + spot.text.y, choiceWords(texts[i]!, textWidth, lit)).setName(lit ? `talkChoiceLit:${i}` : `talkChoice:${i}`)),
      ]);
      const hit = this.add(this.scene.add.zone(spot.hit.x, top + spot.hit.y, spot.hit.w, spot.hit.h).setOrigin(0).setInteractive({ useHandCursor: true }));
      hit.on('pointerover', () => this.light(i));
      hit.on('pointerup', () => this.choose(i));
      return (on: boolean) => {
        looks[0]!.forEach((o) => o.setVisible(!on));
        looks[1]!.forEach((o) => o.setVisible(on));
      };
    });
    this.light(this.lit);
  }

  /** Light choice `index` and dim the others. */
  private light(index: number): void {
    this.lit = index;
    this.lights.forEach((show, i) => show(i === index));
  }
}
