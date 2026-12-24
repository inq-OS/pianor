import type { Chart } from '../core/chart';
import type { CurriculumPiece } from '../core/curriculum/curriculum';
import { t } from '../core/text/strings';
import { guardPowerUser, guardTeacher } from './adminGuard';
import { contextOf } from './context';
import { PieceMapScene } from './PieceMapScene';
import { gatesFrom, questsFrom, type PieceRecords } from './pieceMap/pieceInHand';
import { startScene } from './scenes';
import { C } from './ui/pixel/palette';

/** Whose map is read, and from where: a piece on the teacher's piece page, or every player's piece from a power user's errand manager. */
export type PieceMapReadData =
  | { readonly from: 'teacherPiece'; readonly player: string; readonly draft: CurriculumPiece }
  | { readonly from: 'teacherHome'; readonly room: boolean };

/** The players' names over the map: their row's top and height, the room between two and the room beside a name, in layout cells. */
const NAMES = { top: 12, h: 14, gap: 4, pad: 6 } as const;

/**
 * A player's piece map, only looked at (ft_1_62 rule 9): the same sheet with the same stages and numbers, from the player's
 * save, lying on the desk of the grown-ups' screens. Nothing on it is pressed and nothing is saved. The teacher opens it for
 * the piece on her page; a power user turns through the players, each with the piece they have in hand or are learning.
 */
export class PieceMapReadScene extends PieceMapScene {
  /** An administrative screen: the toolbar, without a player's name, rank, XP or settings (d088). */
  protected override keepsToolbar = true;
  protected override toolbarPlayer = false;
  private opened: PieceMapReadData = { from: 'teacherHome', room: false };
  private player = '';
  /** The player's piece with their records, null when they have none in hand, 'failed' when the save cannot be read; undefined while it is read. */
  private records: { readonly chart: Chart; readonly of: PieceRecords } | null | 'failed' | undefined = undefined;

  constructor() {
    super('pieceMapRead');
  }

  override init(data?: object): void {
    super.init();
    this.opened = data as PieceMapReadData;
    this.player = this.opened.from === 'teacherPiece' ? this.opened.player : '';
    this.records = undefined;
  }

  override create(): void {
    super.create();
    if (this.opened.from === 'teacherPiece') guardTeacher(this);
    else guardPowerUser(this, { room: this.opened.room });
  }

  protected override readMap(): void {
    const { profiles } = contextOf(this);
    this.show(this.opened.from === 'teacherPiece' ? this.opened.player : profiles.profile.id);
  }

  /** Reads `player`'s records and draws their map; a look asked for meanwhile wins. */
  private show(player: string): void {
    const { profiles, pieces } = contextOf(this);
    this.player = player;
    this.records = undefined;
    this.redraw();
    void profiles.pieceRecordsOf(player, this.opened.from === 'teacherPiece' ? this.opened.draft.piece : undefined).then((found) => {
      if (!this.scene.isActive() || this.player !== player) return;
      const chart = found?.piece === undefined ? undefined : pieces.find(found.piece)?.chart;
      this.records = found === null ? 'failed' : chart ? { chart, of: found } : null;
      this.redraw();
    });
  }

  protected override back(): void {
    const { opened } = this;
    if (opened.from === 'teacherPiece') startScene(this, 'teacherPiece', { player: opened.player, piece: opened.draft.piece, draft: opened.draft });
    else startScene(this, 'teacherHome', { back: opened.room ? 'profile' : 'profiles' });
  }

  protected override draw(): void {
    this.sky();
    this.gatesShown = [];
    this.questsShown = [];
    if (this.opened.from === 'teacherHome') this.names();
    else this.label(NAMES.pad, NAMES.top + 3, contextOf(this).profiles.profiles.find((p) => p.id === this.player)?.name ?? '', C.cream);
    const { records } = this;
    if (records === undefined) return;
    if (records === null || records === 'failed') {
      this.label(NAMES.pad, NAMES.top + 2 * NAMES.h, t(records === null ? 'pieceMap.none' : 'admin.failed'), C.cream);
      return;
    }
    this.drawMap(records.chart, gatesFrom(records.of, records.chart), questsFrom(records.of, records.chart), false);
  }

  /** Every player's name in a row, the one shown lit; a second row when they do not fit. */
  private names(): void {
    let x: number = NAMES.pad, y: number = NAMES.top;
    for (const { id, name } of contextOf(this).profiles.profiles) {
      const w = this.textWidth(name) + 2 * NAMES.pad;
      if (x + w > this.px.width - NAMES.pad) {
        x = NAMES.pad;
        y += NAMES.h + NAMES.gap;
      }
      this.button({ x: x + w / 2, y: y + NAMES.h / 2, width: w, height: NAMES.h, label: name, onClick: () => this.show(id) }).setActive(id === this.player);
      x += w + NAMES.gap;
    }
  }
}
