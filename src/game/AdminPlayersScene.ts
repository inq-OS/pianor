import { t } from '../core/text/strings';
import { MAX_PLAYERS } from '../core/progression/playerNames';
import { askFor } from '../core/admin/adminUsers';
import { contextOf } from './context';
import { startScene } from './scenes';
import { LOCK, STAR_FULL } from './ui/pixel/sprites';
import { TOOL_ICONS } from './ui/pixel/toolArt';
import { AdminAskScene } from './AdminAskScene';

/** What the player list shows on arrival: what last happened (deleted, why an import failed). */
export interface AdminPlayersData {
  status?: string;
}

const MARGIN = 12;
const FIRST_Y = 28;
const ROW_HEIGHT = 18;
const ROW_GAP = 4;
const COLUMN_GAP = 8;
const SYMBOL_GAP = 3;
/** Room for a power user's star and a password's lock beside a name. */
const SYMBOLS_ROOM = 2 * (SYMBOL_GAP + 9);
/** Two columns of five: all ten players (MAX_PLAYERS) fit above Import. */
const ROWS_PER_COLUMN = 5;
const IMPORT_Y = FIRST_Y + ROWS_PER_COLUMN * (ROW_HEIGHT + ROW_GAP) + 4;

/**
 * The admin's player list (ft_1_07.AC12): one button per player, a star beside a power user's and a lock beside one with a
 * password; a press opens that player's
 * own page (`AdminPlayerScene`), where every action on them is, so no action sits next to another player's name. Import
 * (it adds a player) is under the list, locked while the device is full, and asks first.
 */
export class AdminPlayersScene extends AdminAskScene {
  private marks = new Set<string>();
  private locks = new Set<string>();

  constructor() {
    super('adminPlayers');
  }

  init(data?: AdminPlayersData): void {
    this.reset(data?.status ?? '');
  }

  /** Reads who is a power user and who has a password; their symbols then stand beside their names. */
  override create(): void {
    super.create();
    const { profiles, powerUsers, profileLocks } = contextOf(this);
    const ids = profiles.profiles.map((p) => p.id);
    void Promise.all([
      powerUsers ? Promise.all(ids.map((id) => powerUsers.isMarked(id).catch(() => false))) : [],
      profileLocks ? Promise.all(ids.map((id) => profileLocks.hasActivePassword(id).catch(() => false))) : [],
    ]).then(([marked, locked]) => {
      this.marks = new Set(ids.filter((_, i) => marked[i]));
      this.locks = new Set(ids.filter((_, i) => locked[i]));
      if (this.scene.isActive()) this.redraw();
    });
  }

  protected title(): string {
    return t('admin.players');
  }

  protected leave(): void {
    startScene(this, 'admin');
  }

  protected drawPage(): void {
    const { profiles } = contextOf(this);
    const row = (i: number) => FIRST_Y + (i % ROWS_PER_COLUMN) * (ROW_HEIGHT + ROW_GAP);
    // each button as wide as its name, left-aligned in its column, its symbols (power user, password) beside it, not on it;
    // the second column starts past the first's widest name and its symbols
    const widths = profiles.profiles.map((p) => this.fit(p.name));
    const firstColumn = Math.max(0, ...widths.slice(0, ROWS_PER_COLUMN)) + SYMBOLS_ROOM;
    profiles.profiles.forEach((player, i) => {
      const left = MARGIN + (i < ROWS_PER_COLUMN ? 0 : firstColumn + COLUMN_GAP);
      const width = widths[i]!;
      this.button({
        x: left + width / 2, y: row(i) + ROW_HEIGHT / 2, width, height: ROW_HEIGHT, label: player.name,
        onClick: () => startScene(this, 'adminPlayer', { id: player.id }),
      });
      let x = left + width + SYMBOL_GAP;
      for (const [on, bitmap] of [[this.marks.has(player.id), STAR_FULL], [this.locks.has(player.id), LOCK]] as const) {
        if (!on) continue;
        this.symbol(x, row(i) + Math.floor((ROW_HEIGHT - bitmap.height) / 2), bitmap);
        x += bitmap.width + SYMBOL_GAP;
      }
    });
    const { key } = askFor('import', null);
    this.flow([{ label: t('admin.import'), icon: TOOL_ICONS.importFile, disabled: !profiles.canAddPlayer, onClick: () => this.ask(t(key), () => this.importPlayer()) }],
      { left: MARGIN, right: this.px.width - MARGIN, top: IMPORT_Y }, ROW_HEIGHT, ROW_GAP);
  }

  /** The picker opens straight from the Yes click, so nothing is awaited before it. */
  private importPlayer(): void {
    const { profiles, files } = contextOf(this);
    void files.pick({ accept: '.json,application/json', id: 'admin-import-file' }).then(async (text) => {
      if (text === null) {
        this.redraw();
        return;
      }
      const result = await profiles.importPlayer(text, 'new');
      if (result.ok) startScene(this, 'profile');
      else this.scene.restart({ status: result.full ? t('admin.full', { n: MAX_PLAYERS }) : t('admin.importFailed') });
    }).catch(() => this.scene.restart({ status: t('admin.failed') }));
  }
}
