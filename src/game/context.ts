import type { EndKeys } from '../core/navigation/pianoNavigation';
import type { LessonPreview } from './LessonScene';
import type { PlayTimingLog } from '../core/timing/midiLog';
import type { AdminSettings } from '../core/admin/adminSettings';
import type { GameAudio } from '../io/audio';
import type { PlaceSounds } from './placeSounds';
import type { SoundEffects } from './soundEffects';
import type { AdminAccess } from '../io/admin/adminAccess';
import type { PowerUsers } from '../io/admin/powerUsers';
import type { PieceApprovals } from '../io/admin/pieceApprovals';
import type { VersionsRecord } from '../io/admin/versionsByHand';
import type { CastDefaultsAccess } from '../io/admin/castDefaults';
import type { GeneratorMarksAccess } from '../io/admin/generatorMarks';
import type { PasswordLock } from '../io/admin/passwordLock';
import type { TeacherDesk } from '../io/teacher/teacherDesk';
import type { ProfileLockAccess } from '../io/admin/profileLocks';
import type { TextFiles } from '../io/files';
import type { KeyWatch } from '../io/KeyGate';
import type { AutoPlayControl, AwaitedStep, KeyboardInput, KeyLightOutput, MicrophoneInput, PianoSetupDesk } from '../io/keyboard';
import type { OwnPieces } from './editor/OwnPieces';
import type { OwnSongs } from './OwnSongs';
import type { PieceCatalogue } from './pieceCatalogue';
import type { SongCatalogue } from './songCatalogue';
import type { ProfileService } from './profile/ProfileService';
import type { SkyPhase } from '../core/sky/skyPhase';
import type { Weather } from '../core/sky/weather';
import type { Wind } from '../core/sky/wind';
import type { Help } from './help/Help';
import type { Reports } from './report/reports';
import type { SaveSign } from './saveSign';

/** How the dev staff demo (`?demo=staff`) lays out: a number left out is null and the scene uses its own. */
export interface StaffDemoView {
  /** 1-based sample to open first. */
  piece: number | null;
  /** Hints to show: `n` note names, `f` fingers. */
  hints: string;
  /** The virtual screen to lay out for, the zoom and the point to look at. */
  vw: number | null;
  vh: number | null;
  zoom: number | null;
  cx: number | null;
  cy: number | null;
}

/** The page settings scenes act on, read once from the URL by `src/config.ts`: scenes never read the URL themselves. */
export interface GameFlags {
  /** Dev only: the demo cast stands in the adventure scenes (`?actors=1`, ft_1_24). */
  actors: boolean;
  /** Offer the piece editor (a Make mode in the menu). */
  editor: boolean;
  /** A new piece is learned bar by bar before it is practised (ft_1_32); `?learn=0` turns it off. */
  learn: boolean;
  /** A new piece opened in Learn is played once first (ft_1_32 rule 25); off with `?hear=0` (dev). Absent reads as on. */
  hearFirst?: boolean;
  /** Dev-only demo scene to open instead of the menu, e.g. "staff"; null in a production build. */
  demo: string | null;
  /** The staff demo's view settings. */
  staffDemo: StaffDemoView;
  /** Dev-only sky switches (ft_1_14 AC6): a forced phase and an instant; both null in a production build. */
  sky: { phase: SkyPhase | null; now: number | null; wind: Wind | null; weather: Weather | null };
  /** True in a dev server: the admin screen lists the dev pages and the draft switch. False in a production build. */
  devTools: boolean;
  /** Dev-only autoplay (`?autoplay=1`): the game starts on the piece list, where the director expects it. False in a production build. */
  autoplay: boolean;
  /** Draft pieces show here without the admin switch (a plain dev server). False in `npm run start`, where the switch decides. */
  draftsShown: boolean;
  /** The address of this page (`index.html`), so a page link can be made from it (the admin screen). */
  pageBase: string;
  /** The first-run intro (`?intro=`, ft_1_31): `auto` for a new player, `force` always, `off` never. */
  intro: 'auto' | 'force' | 'off';
  /** A new piece in the piece maker may open with its new piece card (ft_1_02f.AC8); off with `?newcard=0` (dev). Absent reads as on. */
  newPieceCard?: boolean;
  /** The book's first open fills workset 1 from what was played (ft_1_65 rule 3); off with `?fill=0` (dev). Absent reads as on. */
  worksetFill?: boolean;
  /** Kiur keeps to his bed in the living room (`?kiur=abed`, dev). */
  kiurAbed?: boolean;
  /** The teacher's landing is shown on the map on the day she comes (ft_1_27.AC2); off with `?landing=0` (dev). Absent reads as on. */
  landing?: boolean;
  /** Evenings of music by the fire, in a style and alone bring characters out (ft_1_82 rules 22 to 24); off with `?evenings=0` (dev). Absent reads as on. */
  evenings?: boolean;
}

/** The on-screen keyboard switch (ft_Y_12, d088, d099): the page owns the keyboard, the settings screen's toolbar shows it. */
export interface KeyboardSwitch {
  /** True while the on-screen keyboard is shown. */
  shown(): boolean;
  /** What a press on the switch does (this visit only, with a piano connected). */
  toggle(): void;
  /** False with no MIDI input: the on-screen keys are then the only piano, so the switch is locked. */
  enabled(): boolean;
  /** Called after every change of `shown`; returns the unsubscribe. */
  onChange(listener: () => void): () => void;
  /** Coloured stickers on the on-screen keys (a young player's note colours, ft_1_61), CSS colours by MIDI number, with a big name on each key given one; null takes them off. */
  setKeyColours(colours: ReadonlyMap<number, string> | null, names?: ReadonlyMap<number, string> | null): void;
  /** The on-screen keys pale while the game plays and the student listens (ft_1_61 rule 12). Absent in a stub. */
  setPale?(pale: boolean): void;
  /** Only the keys from `low` to `high` shown (the youngest student's one octave, ft_1_61), or all with null. Absent in a stub. */
  setRange?(range: { low: number; high: number } | null): void;
  /** An arrowhead at the top of each on-screen key given, in its colour: "press here" (ft_1_61 rule 9); null takes them off. Absent in a stub. */
  setPointed?(keys: ReadonlyMap<number, string> | null): void;
  /** Where an on-screen key is on the page, or null while it is not shown. Absent in a stub. */
  keyRect?(midi: number): DOMRect | null;
}

/** What scenes get from the composition root (`src/main.ts`): interfaces only, never implementations. */
export interface GameContext {
  /** Every way to play, merged. */
  /** The player's keys, less those that navigate (`KeyGate`, ft_1_90). */
  keyboard: KeyboardInput & Partial<KeyWatch>;
  /** Where "show the next key" goes. */
  lights: KeyLightOutput;
  /** The microphone that hears an acoustic piano (ft_Y_25): on while the admin page's keyboard is `acoustic` and while the piano setup tries it (ft_1_89); absent without one. */
  microphone?: MicrophoneInput | null;
  /**
   * What the game awaits now (null: nothing), told by every screen that waits for keys: the microphone's ear and the
   * auto-player hear it (ft_Y_25, ft_1_57). Absent in a stub context.
   */
  awaited?: (step: AwaitedStep | null) => void;
  /** The power user's auto-player (ft_1_57). Absent in a stub context. */
  autoPlay?: AutoPlayControl;
  /** The real piano's connection, once MIDI is open; null before that or when there is none. */
  midi: KeyboardInput | null;
  /** Sound and the song clock. */
  audio: GameAudio;
  /** The place sounds (ft_1_40): set by the composition root once the game exists; absent on a dev page without them. */
  placeSounds?: PlaceSounds;
  /** The sound effects of the room (ft_1_42); none in a test that builds no sound. */
  soundEffects?: SoundEffects;
  /** The main menu's door: stops the local server and closes the window; resolves only if the window stayed open (`io/leave.ts`). */
  leave: () => Promise<'stayed'>;
  /** Players, XP and levels. */
  profiles: ProfileService;
  /** The page settings scenes act on. */
  flags: GameFlags;
  /** The pieces the game offers (with the player's own), built once for the page. */
  pieces: PieceCatalogue;
  /** The songs made of pieces (ft_1_36), with each player's parts on and off. */
  songs: SongCatalogue;
  /** Pieces written in the editor on this device. */
  ownPieces: OwnPieces;
  /** Songs made on this device (ft_1_36 rule 12). */
  ownSongs: OwnSongs;
  /** Checks the admin password; scenes never read the stored record. */
  admin: AdminAccess;
  /** Each player's own password or PIN (ft_1_07, d316); the admin resets one, the power user role counts only with one. */
  profileLocks: ProfileLockAccess;
  /** The admin's power-user marks and the rule on them (ft_Y_20, d317): marked and protected by the player's own password. */
  powerUsers: PowerUsers;
  /** The device's decisions on draft pieces, made by a superuser under the book's Drafts bookmark (ft_0_11 rule 5). */
  pieceApprovals: PieceApprovals;
  /** The versions of songs joined and separated by hand (ft_1_80 rule 8). */
  versionsByHand: VersionsRecord;
  /** The lock in front of a power user's tools (the errand manager): the active power user's own password, 30 minutes (ft_Y_20). */
  powerLock: PasswordLock;
  /** The cast's defaults for every player of this device, set on the admin's character dashboard (ft_1_50, d342). */
  castDefaults: CastDefaultsAccess;
  /** The generator workbench's marks (ft_1_69): kept on this device and sent to the game's own server. Absent on a dev page. */
  generatorMarks?: GeneratorMarksAccess;
  /** The teacher's desk behind the academic hat (ft_1_26, d140): her own password, the curricula and their statuses. */
  teacher: TeacherDesk;
  /** Play this step (ft_1_43): the studio's lesson and step this tab was opened to play, saving nothing; null as usual. */
  lessonPreview?: LessonPreview | null;
  /** The MIDI timing log (ft_Y_27): told when a piece starts and ends and what the judge made of each key; absent on dev pages. */
  timingLog?: PlayTimingLog;
  /** The device's admin settings, read once at start; the admin hub updates it when it saves a change. */
  adminSettings: AdminSettings;
  /** Whether the connected keyboard is known to light keys (true), known not to (false), or unknown or none (undefined; ft_Y_06 rule 8). */
  connectedLights?: () => boolean | undefined;
  /** The lowest and highest key of the piano being played, for getting about with them (ft_1_90); null when nobody told the game. */
  pianoEnds?: () => EndKeys | null;
  /** The two end keys of the piano being played, whoever plays; null while they are not known. */
  pianoRange?: () => EndKeys | null;
  /** The attached MIDI piano's setup (ft_1_89). Absent on a dev page. */
  pianos?: PianoSetupDesk;
  /** Text files to and from the player's device (piece files in the editor). */
  files: TextFiles;
  /** False when the browser blocks storage, so progress is lost when the page closes. */
  savesPersist: boolean;
  /** The lost-save sign left of the gear: a save whose result a screen does not show itself goes through it. */
  saveSign: SaveSign;
  /** Help on every screen (ft_1_97): the "?" and F1. Absent on dev pages. */
  help?: Help;
  /** Bug reports (ft_1_16): every screen has a beetle for one while this is there. Absent in a release build and on dev pages. */
  reports?: Reports;
  /** The on-screen keyboard switch on the settings screen's toolbar (d099). */
  keyboardSwitch: KeyboardSwitch;
}

/** Key of the context in the Phaser registry. */
export const CONTEXT_KEY = 'context';
/** Game event emitted when `context.midi` changed. */
export const MIDI_CHANGED = 'midi-changed';

/** The context a scene (or the game) was given by the composition root: the one place that reads it from the registry. */
export function contextOf(holder: { registry: { get(key: string): unknown } }): GameContext {
  return holder.registry.get(CONTEXT_KEY) as GameContext;
}
