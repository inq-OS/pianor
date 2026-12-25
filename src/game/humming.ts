/** What the characters hum and play with (ft_1_82), as the game ships it: every voice of `content/voices/` with its lines and its nature. */
import tunesJson from '../../content/music/tunes.json';
import voicesJson from '../../content/music/voices.json';
import jazzCellsJson from '../../content/solo/jazz-cells.json';
import { dialsOf, type Dials, type Nature } from '../core/character/nature';
import { BAND_TUNE } from '../core/band/meeting';
import { tunesKnownTo } from '../core/island/carriedTunes';
import type { WorldState } from '../core/island/worldState';
import { loadCells } from '../core/solo/cells';
import { AUDITION, soundsAlike } from '../core/sound/audition';
import { tunesFileSchema } from '../core/sound/music';
import { voicesFileSchema, type Hum, type PlaceNow } from '../core/sound/sceneVoices';
import { pieceTitle } from '../core/text/pieceTitle';
import { TITLE_FITS, type Hummed } from '../core/dialogue/recall';
import { humFrom, linesHeard, mannerNow, movesIn, parseManner, parseSayings, playsAs, playsPlainly, type HeardLine, type Plays, type Repertoire } from '../core/voices';
import { STYLE_TUNES } from './band/styleTunes';
import { piecesThatAreOn, tunePieces, type Piece } from './pieceList';

const sayingsFiles = import.meta.glob<unknown>('../../content/voices/*/sayings.json', { eager: true, import: 'default' });
const mannerFiles = import.meta.glob<unknown>('../../content/voices/*/manner.json', { eager: true, import: 'default' });

const repertoires: ReadonlyMap<string, Repertoire> = new Map(Object.entries(sayingsFiles).map(([path, lines]) => {
  const sayings = parseSayings(lines);
  return [sayings.id, { sayings, manner: parseManner(mannerFiles[path.replace('sayings.json', 'manner.json')]) }];
}));

/** What a tune the student has learned is known by among the characters', before its piece's id. */
const YOURS = 'yours:';
/** So many of the tunes learned last go round the island. `AX-3 provisional.` */
const NEWEST = 5;

/** The piece the student is to learn, among the characters' tunes, before its id. */
const NEXT = 'next:';

/** A tune another character sent by the student (ft_1_95), before that one's id and the piece's. */
export const FROM = 'from:';
/** What `piece` of `from`'s is known by among the tunes heard. */
export const sentTune = (from: string, piece: string): string => `${FROM}${from}:${piece}`;

/** A piece's lines, cut once: they are asked for at every phrase. */
const cut = new Map<string, WeakMap<Piece['chart'], readonly HeardLine[]>>();
function linesIn(chart: Piece['chart'], as: typeof YOURS | typeof NEXT | `${typeof FROM}${string}:`): readonly HeardLine[] {
  const known = cut.get(as) ?? new WeakMap<Piece['chart'], readonly HeardLine[]>();
  cut.set(as, known);
  const lines = known.get(chart) ?? linesHeard(`${as}${chart.id}`, chart, as === NEXT);
  known.set(chart, lines);
  return lines;
}

const OWN_TITLES = new Set([...repertoires.values()].flatMap(({ sayings }) => Object.values(sayings.titles ?? {})));
/** A tune whose name fits in what a character says, and that none has of its own. */
const canBeTold = (chart: Piece['chart']): boolean => pieceTitle(chart).length <= TITLE_FITS && !OWN_TITLES.has(chart.title);

/**
 * The lines of the first of the pieces `coming`, those the student is still to learn, that can be hummed (rule 16), so that it is known
 * by ear when its page opens; never a study or one turned off.
 */
export function comingLines(coming: readonly Piece['chart'][], pieces: readonly Piece[], hidden: readonly string[]): readonly HeardLine[] {
  const tunes = new Set(tunePieces(piecesThatAreOn(pieces, hidden)).map(({ chart }) => chart.id));
  const next = coming.find((chart) => tunes.has(chart.id) && canBeTold(chart));
  return next ? linesIn(next, NEXT) : [];
}

type Learning = Readonly<Record<string, { readonly learnedAt?: string }>>;

/** The lines of the tunes the student learned last: no studies, none turned off, none of `but`, none a character knows anyway or whose name does not fit in what it says. */
export function yourLines(pieces: readonly Piece[], hidden: readonly string[], learning: Learning, but: ReadonlySet<string> = new Set()): readonly HeardLine[] {
  return tunePieces(piecesThatAreOn(pieces, hidden).filter(({ chart }) => !but.has(chart.id)))
    .flatMap(({ chart }) => { const at = learning[chart.id]?.learnedAt; return at === undefined || !canBeTold(chart) ? [] : [{ chart, at }]; })
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, NEWEST)
    .flatMap(({ chart }) => linesIn(chart, YOURS));
}

/** The lines of the tunes `character` has heard from the student (ft_1_95.AC5), the latest as many as of the student's own; none it has of its own anyway. */
export function carriedLines(character: string, world: Pick<WorldState, 'carried'> | null, pieces: readonly Piece[], hidden: readonly string[]): readonly HeardLine[] {
  const known = world ? tunesKnownTo(world, character).slice(-NEWEST) : [];
  if (known.length === 0) return [];
  const own = new Set(shippedTitles(character)), on = piecesThatAreOn(pieces, hidden);
  return known.flatMap(({ piece, from }) => {
    const chart = on.find((p) => p.chart.id === piece)?.chart;
    return chart && !own.has(chart.title) && pieceTitle(chart).length <= TITLE_FITS ? linesIn(chart, `${FROM}${from}:`) : [];
  });
}

/** The tunes `character` has from the student: those brought to it, which it hums as their sender's alone, and the student's newest of the others. */
export function linesFromStudent(character: string, world: Pick<WorldState, 'carried'> | null, pieces: readonly Piece[], hidden: readonly string[], learning: Learning): readonly HeardLine[] {
  const brought = new Set((world ? tunesKnownTo(world, character) : []).map(({ piece }) => piece));
  return [...yourLines(pieces, hidden, learning, brought), ...carriedLines(character, world, pieces, hidden)];
}

/** The scene's voices as the game ships them (ft_1_41). */
export const SCENE_VOICES = voicesFileSchema.parse(voicesJson).voices;

/** `natureOf`: the dials the admin turned for a character (ft_1_50), over its own; `yours`: the lines a character has from the student now, the student's own tunes that every one of them picks up (rule 13) and those brought to it alone. */
export function shippedHum(natureOf?: (character: string) => Nature | undefined, yours?: (character: string) => readonly HeardLine[]): Hum {
  return humFrom(repertoires, natureOf, yours, loadCells(jazzCellsJson));
}

function ownRepertoire(character: string): Repertoire | undefined {
  const tunes = SCENE_VOICES.find((v) => v.character === character)?.tunes;
  return tunes === undefined ? undefined : repertoires.get(tunes);
}

/** The titles of the tunes a character has of its own. */
export const shippedTitles = (character: string): readonly string[] => Object.values(ownRepertoire(character)?.sayings.titles ?? {});

/** The dials a character has of its own (`manner.json`); none for one who makes no music of its own. */
export function shippedDials(character: string): Dials | undefined {
  const own = ownRepertoire(character)?.manner;
  return own && dialsOf(own, undefined);
}

/** The dials a character has now: its own with those the admin turned over them, moved by the hour and the wind as its music is (ft_1_24.AC13). */
export function dialsNow(character: string, nature: Nature | undefined, now: PlaceNow): Dials | undefined {
  const own = ownRepertoire(character)?.manner;
  return own && dialsOf(mannerNow({ ...own, ...nature }, now), undefined);
}

/** Whether a character's audition (ft_1_82.AC14) is the same by two settings of its dials: the change is not heard there. */
export function auditionAlike(character: string, a: Dials, b: Dials): boolean {
  const voice = SCENE_VOICES.find((v) => v.character === character);
  const tune = tunesFileSchema.parse(tunesJson).tunes.find((t) => t.id === AUDITION.tune);
  return voice === undefined || tune === undefined || soundsAlike(tune, voice, a, b, shippedHum());
}

/** How a character with this voice plays written music here and now (rule 11), `nature` the dials the admin turned for it; one without a voice plays it plainly. */
export function playsLike(voice: string | undefined, now: PlaceNow, { nature, keepsTime = false }: { nature?: Nature | undefined; keepsTime?: boolean } = {}): Plays {
  const own = voice === undefined ? undefined : repertoires.get(voice);
  return own ? playsAs(mannerNow({ ...own.manner, ...nature }, now), { keepsTime }) : playsPlainly;
}

/** How the tunes of a character's voice move (`movesIn`); null for one without a voice. */
export function movesOf(voice: string): number[][] | null {
  const own = repertoires.get(voice);
  return own ? movesIn(own.sayings) : null;
}

/** The title of a tune in a style, by its id (ft_1_94 rule 9). */
const styleTitle = (tune: string) => STYLE_TUNES.find(({ id }) => id === tune)?.title;

/** The title of a tune a character hums, by its id. */
function tuneTitle(tune: string): string | null {
  for (const { sayings } of repertoires.values()) {
    const title = sayings.titles?.[tune];
    if (title !== undefined) return title;
  }
  return styleTitle(tune) ?? null;
}

/** What a character says of a tune it hummed, by its id: one it has from the student, one another sent it by them (`nameOf` that one) or it sent itself (`by`, who says it), one the student's book shows too (none of `hidden`), by the title written there, one it played with others of the band (`bandTitleOf` its id), or one of its own. */
export function toldOf(tune: string, pieces: readonly Piece[], hidden: readonly string[], { bandTitleOf, nameOf, by }: { by?: string; bandTitleOf?: (tune: string) => string | undefined; nameOf?: (character: string) => string } = {}): Hummed | null {
  if (tune.startsWith(BAND_TUNE)) {
    const id = tune.slice(BAND_TUNE.length), title = bandTitleOf?.(id) ?? styleTitle(id);
    return title === undefined || title.length > TITLE_FITS ? null : { title, as: 'hummed' };
  }
  const yours = tune.startsWith(YOURS) ? pieces.find(({ chart }) => chart.id === tune.slice(YOURS.length)) : undefined;
  if (yours) return { title: pieceTitle(yours.chart), as: 'hummedYours' };
  if (tune.startsWith(FROM)) {
    const whose = tune.slice(FROM.length), cut = whose.indexOf(':'), from = whose.slice(0, cut), sent = pieces.find(({ chart }) => chart.id === whose.slice(cut + 1));
    if (sent && from === by) return { title: pieceTitle(sent.chart), as: 'hummedBook' };
    return sent && nameOf ? { title: pieceTitle(sent.chart), as: 'hummedFrom', name: nameOf(from) } : null;
  }
  const next = tune.startsWith(NEXT) ? piecesThatAreOn(pieces, hidden).find(({ chart }) => chart.id === tune.slice(NEXT.length)) : undefined;
  if (next) return { title: pieceTitle(next.chart), as: 'hummedBook' };
  const title = tuneTitle(tune);
  if (title === null) return null;
  const own = piecesThatAreOn(pieces, hidden).find(({ chart }) => chart.title === title)?.chart;
  return own ? { title: pieceTitle(own), as: 'hummedBook' } : { title, as: 'hummed' };
}
