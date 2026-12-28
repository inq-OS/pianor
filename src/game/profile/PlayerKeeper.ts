import { emptyKnowledge, type Knowledge } from '../../core/knowledge/knowledge';
import type { Curriculum } from '../../core/curriculum/curriculum';
import type { WorldState } from '../../core/island/worldState';
import type { BarPlay, PracticeLog, ProfileData, ProfileRepository } from '../../core/progression';
import type { PlayerDocuments, PlayerLock } from '../../core/progression/repository';

/** What opening a player did: opened, held by another window, or its save could not be read. */
export type SwitchResult = 'ok' | 'busy' | 'unreadable';

/** Whether what is in memory may be written: `newer` when another window had the player until now and saved more, which is then in memory; `busy` while another window has them, or their save is gone or cannot be read. */
type Hold = 'mine' | 'busy' | 'newer';

export interface PlayerKeeperOptions {
  repository: ProfileRepository;
  lock?: PlayerLock | undefined;
  /** Another player, or another state of this one, is in memory now (`profile`); what it returns is waited for before the next write. */
  onOpened: (profile: ProfileData) => Promise<void>;
  /** The player as they stand in memory from now on: at the start, at every change and at every switch. */
  onChanged?: ((profile: ProfileData) => void) | undefined;
}

/** The outcome of a change to a player's knowledge: the knowledge as it stands in memory, and whether it is saved. */
export interface KnowledgeOutcome { saved: boolean; knowledge: Knowledge }

/**
 * The open player, and the one place any player's save is written from (core_11.AC9). Everything that writes, or puts another
 * player in memory, takes its turn here, and a turn does all of its work, the lock (d159), reading the save again and writing
 * it, before the next one begins. A change of the open player is made in memory at once (`profile`); its turn writes the player
 * as they stand by then, so an older state never lands on a newer one.
 */
export class PlayerKeeper {
  private inMemory!: ProfileData;
  /** The state of the open player that the store holds, or null. */
  private stored: ProfileData | null;
  /** The save as this window opened it: what a newer save is told by when the player is claimed late. */
  private opened: ProfileData;
  /** The player this window has held since it read the save in memory; null while another window may have written a newer one. */
  private held: string | null = null;
  /** Bars played since the log `from` was stored; with them it is the log `to`. */
  private plays: { from: PracticeLog; to: PracticeLog; bars: readonly BarPlay[] } | null = null;
  /** The open player's knowledge document (core_14), read once. */
  private knowledgeCache: Promise<Knowledge> | null = null;
  /** The text of each player's world as this window last read or wrote it: another text in the store is another window's. */
  private readonly worlds = new Map<string, string | null>();
  /** Each player's world as it was last read or saved here. */
  private readonly seen = new Map<string, WorldState>();
  /** Each player's curriculum as it was last read or saved here. */
  private readonly plans = new Map<string, Curriculum>();
  /** Each player's curriculum as this window last read or wrote it. */
  private readonly curricula = new Map<string, string | null>();
  private turns: Promise<unknown> = Promise.resolve();
  /** For each time another state was put in memory: whether every change of the one before it was saved. */
  private readonly endings: boolean[] = [];

  /** `standIn`: the open player is the unsaved one of a new install (ft_1_07.AC1), of which nothing is ever written. */
  constructor(private readonly options: PlayerKeeperOptions, profile: ProfileData, private standInNow: boolean) {
    this.current = profile;
    this.opened = profile;
    this.stored = standInNow ? null : profile;
  }

  get profile(): ProfileData {
    return this.current;
  }

  private get current(): ProfileData {
    return this.inMemory;
  }

  private set current(profile: ProfileData) {
    this.inMemory = profile;
    this.options.onChanged?.(profile);
  }

  /** Changes the open player in memory; `write` saves it. */
  set profile(profile: ProfileData) {
    this.current = profile;
  }

  get standIn(): boolean {
    return this.standInNow;
  }

  /** Claims the player this window starts on, so that a second window started later cannot take them (d159). */
  async claimFirst(): Promise<void> {
    if (await this.claim(this.current.id)) this.foldLog();
  }

  /**
   * Saves the open player as they stand when the turn comes. False when the storage refused (full or blocked), or another window
   * has the player: the change still holds for this session. False too when that window has just let them go with a newer save:
   * that save is in memory from then on, and this change is not kept (d159).
   */
  write(): Promise<boolean> {
    const visit = this.endings.length;
    return this.inTurn(async () => {
      const ended = this.endings[visit];
      if (ended !== undefined) return ended; // the player was left meanwhile, and saved then
      if (this.standInNow || (await this.hold()) !== 'mine') return false;
      return this.attempt();
    });
  }

  /** Puts the open player with `bars` just finished in memory and saves them, those bars alone when the store holds the rest (core_11.AC8). */
  writePlays(played: ProfileData, bars: readonly BarPlay[]): Promise<boolean> {
    const before = this.current.practice;
    const more = this.plays?.to === before ? this.plays : { from: before, bars: [] };
    this.plays = { from: more.from, to: played.practice, bars: [...more.bars, ...bars] };
    this.current = played;
    return this.write();
  }

  /** Changes a player other than the open one in their save, read anew; false, with nothing written, while another window has them (its next save would undo the change), or when the save failed. */
  changeOther(id: string, change: (profile: ProfileData) => ProfileData): Promise<boolean> {
    return this.inTurn(async () => {
      if (id === this.current.id) {
        // opened since it was asked; changed after the claim, which may put a newer save in memory
        if (this.standInNow || (await this.hold()) === 'busy') return false;
        this.current = change(this.current);
        return this.attempt();
      }
      const done = await this.whileFree(id, async () => {
        const base = await this.load(id).catch(() => null);
        return base !== null && this.options.repository.save(change(base)).then(() => true).catch(() => false);
      });
      return done ?? false;
    });
  }

  /** Renames a player: the open one from memory, so progress not yet saved is kept, another in their save. Throws when the save failed. */
  rename(id: string, name: string): Promise<'ok' | 'missing' | 'busy'> {
    return this.inTurn(async () => {
      if (id === this.current.id) {
        if (this.standInNow || (await this.hold()) === 'busy') return 'busy';
        this.current = { ...this.current, name };
        await this.writeCurrent();
        await this.tellOpened();
        return 'ok';
      }
      const done = await this.whileFree(id, async () => {
        const base = await this.load(id);
        if (!base) return 'missing' as const;
        await this.options.repository.save({ ...base, name });
        return 'ok' as const;
      });
      return done ?? 'busy';
    });
  }

  /** Opens a player. The one open already stays as they are in memory while a change of them is not saved yet, else their save is read again. */
  open(id: string): Promise<SwitchResult> {
    return this.inTurn(() => this.openNow(id));
  }

  private async openNow(id: string): Promise<SwitchResult> {
    const { repository, lock } = this.options;
    // loaded before the claim: a claim frees the player held before, which must stay held when this player cannot be read
    const loaded = await repository.load(id);
    if (!loaded.ok) return 'unreadable';
    let gone = false;
    const granted = await this.claim(id, async () => {
      // read again under the claim: the window that had the player may have saved in between, or deleted them
      const again = lock ? await repository.load(id).catch(() => loaded) : loaded;
      gone = !again.ok;
      if (!again.ok) throw new Error('the player is gone'); // this window keeps the player it has
      await this.become(again.profile);
    }).catch((error: unknown) => {
      if (gone) return null;
      throw error;
    });
    if (granted === null) return 'unreadable';
    if (!granted) return 'busy';
    this.foldLog();
    return 'ok';
  }

  /** Makes a new player and opens them. */
  create(name: string): Promise<void> {
    return this.inTurn(async () => {
      const created = await this.options.repository.createProfile(name);
      await this.claim(created.id, () => this.become(created));
    });
  }

  /** Imports a backup and opens the player in it; readable errors when it cannot be read. */
  importPlayer(text: string, mode: 'new' | 'replace'): Promise<{ ok: true } | { ok: false; errors: string[] }> {
    return this.inTurn(async () => {
      const result = await this.options.repository.importProfile(text, mode);
      if (!result.ok) return result;
      if (!(await this.claim(result.profile.id, () => this.become(result.profile, true)))) {
        // not guarded: an import that replaces a player open in another window (d159)
        await this.become(result.profile, true);
        this.held = null;
      }
      return { ok: true as const };
    });
  }

  /** Deletes a player's save; when they are open, the first of `others` this window can open is opened first. False, with nothing deleted, when it can have none, or another window has the player: its next save would bring them back. */
  delete(id: string, others: () => Promise<readonly string[]>): Promise<boolean> {
    return this.inTurn(async () => {
      if (id === this.current.id && !(await this.openFirst(await others()))) return false;
      const done = await this.whileFree(id, () => this.options.repository.deleteProfile(id).then(() => true));
      if (done === null) return false;
      await this.tellOpened();
      return true;
    });
  }

  private async openFirst(ids: readonly string[]): Promise<boolean> {
    for (const id of ids) if ((await this.openNow(id)) === 'ok') return true;
    return false;
  }

  /** A player's save as a file's text, with every change asked for before it. */
  export(id: string): Promise<string> {
    return this.inTurn(() => this.options.repository.exportProfile(id));
  }

  /** A player's save, as every change asked for before leaves it; null when it cannot be read. */
  read(id: string): Promise<ProfileData | null> {
    return this.inTurn(() => this.load(id));
  }

  /** A player's world, as every change asked for before leaves it; null when it cannot be read. */
  readWorld(id: string): Promise<WorldState | null> {
    return this.inTurn(async () => {
      const text = await this.options.repository.documentText(id, 'world').catch(() => undefined);
      if (text === undefined) return null; // a world whose text is not known could later be written over a newer one
      const world = await this.loadDocument(id, 'world');
      if (world !== null) {
        this.worlds.set(id, text);
        this.seen.set(id, world);
      }
      return world;
    });
  }

  /** A player's world as last read or saved here, for what cannot wait for the store; null before. */
  worldSeen(id: string): WorldState | null {
    return this.seen.get(id) ?? null;
  }

  /** A player's curriculum, as every change asked for before leaves it; null when it cannot be read. */
  readCurriculum(id: string): Promise<Curriculum | null> {
    return this.inTurn(async () => {
      const text = await this.options.repository.documentText(id, 'curriculum').catch(() => undefined);
      const curriculum = text === undefined ? null : await this.loadDocument(id, 'curriculum');
      if (text !== undefined && curriculum !== null) {
        this.curricula.set(id, text);
        this.plans.set(id, curriculum);
      }
      return curriculum;
    });
  }

  /**
   * Reads a player's world and curriculum for `worldSeen` and `curriculumSeen` alone. No caller gets them, so a world somebody read
   * before is still refused where a newer one was written since (`writeWorld`).
   */
  look(id: string): Promise<void> {
    return this.inTurn(async () => {
      const [world, curriculum] = await Promise.all([this.loadDocument(id, 'world'), this.loadDocument(id, 'curriculum')]);
      if (world !== null) this.seen.set(id, world);
      if (curriculum !== null) this.plans.set(id, curriculum);
    });
  }

  /** A player's curriculum as last read or saved here, as `worldSeen`. */
  curriculumSeen(id: string): Curriculum | null {
    return this.plans.get(id) ?? null;
  }

  private async loadDocument<N extends 'world' | 'curriculum'>(id: string, name: N): Promise<PlayerDocuments[N] | null> {
    const loaded = await this.options.repository.loadDocument(id, name).catch(() => null);
    return loaded?.ok ? loaded.value : null;
  }

  /**
   * Saves a player's world alone (core_11.AC4); false when the save failed or another window has the player. False too, until the
   * world is read again, when another window wrote one since this window read it: the caller's was made from the older.
   */
  writeWorld(id: string, world: WorldState): Promise<boolean> {
    return this.inTurn(async () => {
      const save = async () => {
        const { repository } = this.options;
        const now = () => repository.documentText(id, 'world').catch(() => undefined);
        const read = this.worlds.get(id);
        if (read !== undefined && read !== (await now())) return false;
        const saved = await this.saveDocument(id, 'world', world);
        if (saved) this.seen.set(id, world);
        const text = saved ? await now() : undefined;
        if (text !== undefined) this.worlds.set(id, text);
        return saved;
      };
      if (id !== this.current.id) return (await this.whileFree(id, save)) ?? false;
      return !this.standInNow && (await this.hold()) !== 'busy' && save();
    });
  }

  /**
   * Saves a player's curriculum alone; not guarded by the lock: the teacher's page may be another window (d159). False, with
   * nothing written, when another window (the studio's students desk) wrote one since this window read it, until it is read again.
   */
  writeCurriculum(id: string, curriculum: Curriculum): Promise<boolean> {
    return this.inTurn(async () => {
      const now = () => this.options.repository.documentText(id, 'curriculum').catch(() => undefined);
      const read = this.curricula.get(id);
      if (read !== undefined && read !== (await now())) return false;
      const saved = await this.saveDocument(id, 'curriculum', curriculum);
      if (saved) this.plans.set(id, curriculum);
      const text = saved ? await now() : undefined;
      if (text !== undefined) this.curricula.set(id, text);
      return saved;
    });
  }

  /** Writes one document alone; false when the save failed, or the player has none: deleted meanwhile, or the stand-in. */
  private async saveDocument<N extends 'world' | 'curriculum' | 'knowledge'>(id: string, name: N, value: PlayerDocuments[N]): Promise<boolean> {
    const { repository } = this.options;
    try {
      if (id === this.current.id ? this.standInNow : !(await repository.exists(id))) return false;
      await repository.saveDocument(id, name, value);
      return true;
    } catch {
      return false;
    }
  }

  /** A player's knowledge: the open one's read once and kept, another's from their save. A read the store refused is not kept, so the next call reads again. */
  knowledge(id: string): Promise<Knowledge> {
    if (id !== this.current.id) return this.options.repository.loadKnowledge(id);
    if (this.knowledgeCache) return this.knowledgeCache;
    const value = this.options.repository.loadKnowledge(id);
    this.knowledgeCache = value;
    value.catch(() => {
      if (this.knowledgeCache === value) this.knowledgeCache = null;
    });
    return value;
  }

  /** Changes a player's knowledge and saves it. A document the store cannot read is never written over: what the change adds is then not kept. */
  changeKnowledge(id: string, change: (knowledge: Knowledge) => Knowledge): Promise<KnowledgeOutcome> {
    return this.inTurn(async () => {
      const lost = (): KnowledgeOutcome => ({ saved: false, knowledge: change(emptyKnowledge()) });
      const save = (knowledge: Knowledge) => this.saveDocument(id, 'knowledge', knowledge);
      if (id !== this.current.id) {
        const done = await this.whileFree(id, async () => {
          const before = await this.options.repository.loadKnowledge(id).catch(() => null);
          if (before === null) return null;
          const knowledge = change(before);
          return { saved: await save(knowledge), knowledge };
        });
        return done ?? lost();
      }
      // claimed before it is read: another window may have written it since
      const mayWrite = !this.standInNow && (await this.hold()) !== 'busy';
      const before = await this.knowledge(id).catch(() => null);
      if (before === null) return lost();
      const knowledge = change(before);
      this.knowledgeCache = Promise.resolve(knowledge);
      return { saved: mayWrite && (await save(knowledge)), knowledge };
    });
  }

  /** Runs `work` after everything asked for before it. Never called from inside a turn: it would wait for itself. */
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const next = this.turns.then(work);
    this.turns = next.catch(() => undefined);
    return next;
  }

  /**
   * The open player held by this window, claimed now when another had them until now. A window that claims late must never write
   * the copy it read at its start over what was played since.
   */
  private async hold(): Promise<Hold> {
    const { id } = this.current;
    if (this.held === id) return 'mine';
    // read before the claim too: a player whose save is gone or cannot be read is not kept from the other windows
    if ((await this.load(id).catch(() => null)) === null) return 'busy';
    if (this.options.lock && !(await this.options.lock.claim(id))) return 'busy';
    const saved = await this.load(id).catch(() => null);
    if (saved === null) return 'busy';
    this.held = id;
    this.knowledgeCache = null;
    if (JSON.stringify(saved) === JSON.stringify(this.opened)) return 'mine';
    this.replace(saved);
    await this.tellOpened();
    return 'newer';
  }

  /** Claims player `id` for this window and runs `whileBoth` while the player held before is still held (`PlayerLock.claim`); granted when there is no lock. Refused, the player held before stays held. */
  private async claim(id: string, whileBoth = () => Promise.resolve()): Promise<boolean> {
    const { lock } = this.options;
    const granted = lock ? await lock.claim(id, whileBoth) : await whileBoth().then(() => true);
    if (granted) this.held = id;
    return granted;
  }

  /** Runs `work` while no other window can open the player; null, with nothing run, while one has them. */
  private whileFree<T>(id: string, work: () => Promise<T>): Promise<T | null> {
    return this.options.lock ? this.options.lock.during(id, work) : work();
  }

  private async load(id: string): Promise<ProfileData | null> {
    const loaded = await this.options.repository.load(id);
    return loaded.ok ? loaded.profile : null;
  }

  /**
   * Puts `profile`, whose claim is being granted, in memory as the open player. What changed of the player it leaves is saved
   * first, still under their own claim. The same player read again takes the place of the one in memory only when that has no
   * change left to save; an import (`over`) always does.
   */
  private async become(profile: ProfileData, over = false): Promise<void> {
    // it only says who is open at the next start: a full store must not leave this window between two players
    await this.options.repository.setActiveId(profile.id).catch((error: unknown) => console.error('the open player was not noted', error));
    const same = profile.id === this.current.id;
    let mine = !this.standInNow && this.held === this.current.id;
    if (same && mine && !over && this.current !== this.stored) return this.tellOpened();
    // again while changes come in as it is written: nothing is waited for between the last look and the change of player
    while (mine && !same && this.current !== this.stored) mine = await this.attempt();
    this.held = profile.id;
    this.replace(profile);
    await this.tellOpened();
  }

  /** Its failure never undoes the opening: the lock and the player in memory go together. */
  private async tellOpened(): Promise<void> {
    try {
      await this.options.onOpened(this.current);
    } catch (error) {
      console.error('the screens were not told who is open', error);
    }
  }

  private replace(profile: ProfileData): void {
    this.endings.push(this.current === this.stored);
    this.current = profile;
    this.opened = profile;
    this.stored = profile;
    this.plays = null;
    this.standInNow = false;
    this.knowledgeCache = null;
  }

  /** `writeCurrent`, false when it failed. */
  private attempt(): Promise<boolean> {
    return this.writeCurrent().then(() => true).catch((error: unknown) => {
      console.error('the save failed', error);
      return false;
    });
  }

  /** Writes the open player as they stand, unless the store holds just that. */
  private async writeCurrent(): Promise<void> {
    const { current, plays } = this;
    if (current === this.stored) return;
    if (plays !== null && plays.to === current.practice) await this.options.repository.savePlays(current, plays.from, plays.bars);
    else await this.options.repository.save(current);
    this.stored = current;
    // the bars finished while it was written are still to be saved
    if (plays !== null && this.plays !== null) this.plays = this.plays === plays ? null : { ...this.plays, from: plays.to, bars: this.plays.bars.slice(plays.bars.length) };
  }

  /** The bars saved one by one join the player's log on the disk now that the player is just opened and nobody plays yet; nothing waits for it. */
  private foldLog(): void {
    if (this.standInNow || this.held !== this.current.id) return;
    this.options.repository.foldLog(this.current).catch((error: unknown) => console.error('the practice log was not written whole; its parts stand', error));
  }
}
