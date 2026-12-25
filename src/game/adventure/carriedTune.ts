/** A tune one character sends another by the student (ft_1_95), as a scene of Keri asks for it and shows it: whose, to whom, where, under its title. */
import type Phaser from 'phaser';
import { characterKnown } from '../../core/character/character';
import type { CharacterId, DayString, PieceId } from '../../core/contracts';
import type { Curriculum } from '../../core/curriculum/curriculum';
import { lastPlayDay } from '../../core/curriculum/fromLog';
import { TITLE_FITS } from '../../core/dialogue/recall';
import type { TalkFacts } from '../../core/dialogue/talk';
import { phraseBook } from '../../core/exchange/phraseBook';
import { carryToAsk, tuneUnderWay, type CarryMoment } from '../../core/island/carriedTunes';
import { castSettingOf } from '../../core/island/cast';
import { DEFAULT_PRESENCE_RULES } from '../../core/island/presenceRules';
import type { CarriedTune, WorldState } from '../../core/island/worldState';
import { pieceTitle } from '../../core/text/pieceTitle';
import { dayString } from '../../io/teacher/teacherDesk';
import { contextOf } from '../context';
import { CHARACTERS } from './scenesData';
import { lineText } from './sceneScript';
import { cleanDaysOf } from './studentPhrases';

const dayOf = (iso: string): DayString => dayString(new Date(iso));

/** What a character is called once the student knows its name. */
export function characterName(id: CharacterId): string {
  const name = CHARACTERS.get(id)?.name;
  return name === undefined || name.kind === 'generated' ? id : lineText(name.name);
}

/** The title of a piece that is on and whose name fits in what a character says. */
function titleOf(scene: Phaser.Scene, piece: PieceId): string | null {
  const { pieces, profiles } = contextOf(scene), chart = profiles.hiddenPieces.includes(piece) ? undefined : pieces.find(piece)?.chart;
  const title = chart && pieceTitle(chart);
  return title !== undefined && title.length <= TITLE_FITS ? title : null;
}

/** The tune on its way, while its piece is on and the one who waits for it comes to the island. */
export function tuneOnItsWay(scene: Phaser.Scene, world: WorldState | null, curriculum: Curriculum | null): CarriedTune | null {
  return world && tuneUnderWay(world, ({ piece, to }) => titleOf(scene, piece) !== null && CHARACTERS.has(to) && (curriculum === null || castSettingOf(curriculum, to, DEFAULT_PRESENCE_RULES).on));
}

/** The tunes of `id`'s that others have heard from the student, for what it remembers (ft_1_22.AC14). */
export function carriedFrom(scene: Phaser.Scene, world: WorldState, id: CharacterId): { name: string; title: string; at: string }[] {
  return (world.carried ?? []).flatMap(({ from, to, piece, heardAt }) => {
    const title = from === id && heardAt !== undefined ? titleOf(scene, piece) : null;
    return title === null ? [] : [{ name: characterName(to), title, at: heardAt! }];
  });
}

export interface CarryNow {
  readonly world: WorldState;
  readonly curriculum: Curriculum | null;
  readonly today: DayString;
  /** Who stands on the island now, here or elsewhere, and the words for where. */
  readonly standing: readonly { readonly id: CharacterId; readonly place: string }[];
  /** Whether it may ask now, and whether it may wait for its tune now: each is said once. */
  readonly may: (moment: CarryMoment) => boolean;
  /** The tune it has just heard whole. */
  readonly heard: CarriedTune | null;
}

/** Where `def` stands with a tune sent by the student, and the words of it. */
export function carryFacts(scene: Phaser.Scene, id: CharacterId, { world, curriculum, today, standing, may, heard }: CarryNow): Pick<TalkFacts, 'carry'> {
  const told = (moment: CarryMoment, tune: Pick<CarriedTune, 'piece' | 'from' | 'to'>, other: CharacterId, place = ''): Pick<TalkFacts, 'carry'> => (
    { carry: { moment, tune, words: { name: characterName(other), tune: titleOf(scene, tune.piece) ?? '', place } } });
  if (heard) return told('heard', heard, heard.from);
  const under = tuneOnItsWay(scene, world, curriculum);
  if (under) return under.to === id && may('arrives') ? told('arrives', under, under.from) : {};
  if (!may('asks') || !characterKnown(world.flags, id)) return {};
  const { profiles: { profile }, pieces } = contextOf(scene);
  const mine = phraseBook(world, cleanDaysOf(scene, profile.practice)).filter((p) => p.character === id && p.state === 'mine' && titleOf(scene, p.piece) !== null)
    .map(({ piece }) => ({ piece, playedOn: lastPlayDay(profile.practice, piece, pieces.find(piece)!.chart.bars.length, dayOf) }));
  const listeners = standing.flatMap((who) => {
    const def = CHARACTERS.get(who.id);
    return def ? [{ id: def.id, teaches: [...Object.values(def.phrases).flat(), ...(world.met[def.id]?.taught ?? [])] }] : [];
  });
  const next = carryToAsk({ world, from: id, mine, listeners, today, dayOf, seed: `${profile.id}#${today}#${id}` });
  return next === null ? {} : told('asks', { ...next, from: id }, next.to, standing.find((who) => who.id === next.to)?.place);
}
