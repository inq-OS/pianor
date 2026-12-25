/**
 * How the others of a game of rounds in time play their notes (ft_1_87 rule 2): who has an instrument plays them on it as in
 * the band (ft_1_83), by their nature; everybody else's are the piano's. Pure.
 */
import { breathsOf, moveOf, type Breath, type Touch } from '../band/playing.ts';
import type { BoatNote } from '../boatround/index.ts';
import type { VoiceInstrument } from '../sound/sceneVoices.ts';
import { stepOf } from '../lastword/index.ts';
import { chartOf, LETS_GO, soundOf, TURN_BAR, type TurnGame, type TurnRound } from './index.ts';

export interface Player { readonly instrument: VoiceInstrument; readonly touch: Touch | undefined }

/** The student plays everything on the page too: the others stay under them. */
const under = ({ notes, whose }: TurnRound): boolean => notes.every((_, i) => whose(i) === null);
const barOf = (note: BoatNote): number => Math.floor(note.tick / TURN_BAR);
/** What the others sound of a round by who of them it is, whatever they play it on. */
const theirs = (round: TurnRound, is: (who: number) => boolean): BoatNote[] => round.others.filter((note) => { const who = round.whoSounds(barOf(note)); return who !== null && is(who); });

/** The notes of a round that sound on the piano: of those of the `players` who have no instrument (null). */
export const pianoNotes = (round: TurnRound, players: readonly (Player | null)[]): BoatNote[] => theirs(round, (who) => !players[who]);

/** What each of the `players` with an instrument plays in a round at `bpm`, breath by breath in their order. */
export function breathsIn(game: TurnGame, at: number, players: readonly (Player | null)[], bpm: number): Breath[] {
  const round = game.rounds[at]!, page = soundOf(round.notes), all = under(round);
  const chart = (notes: readonly BoatNote[]) => chartOf(game.kind, { notes: notes.map((n) => ({ tick: n.tick, dur: n.end + LETS_GO - n.tick, step: stepOf(n.midi)!, bar: barOf(n) })), bars: round.bars }, bpm);
  return players.flatMap((player, who) => {
    const notes = player ? theirs(round, (w) => w === who) : [];
    // in the octave the whole page asks for, or they would jump from round to round
    return player && notes.length > 0 ? breathsOf(chart(notes), player.instrument, 100, moveOf(chart(all ? round.others : page), player.instrument), player.touch, all ? 'second' : 'tune') : [];
  }).sort((a, b) => a.tick - b.tick);
}
