import { backingOn, byEarOn, endingOn, joinedOn, modesOn, rhythmOn, slowOn, steadyOn, transposeOn, type LearnSettings } from '../../core/learn/progress';
import type { StringKey } from '../../core/text/strings';
import type { Bitmap } from '../ui/pixel/bitmap';
import { eyeOverStaff } from '../ui/pixel/sightArt';
import { bandPage, chordBoard, colourDots, evenBeats, guitar, heldTaps, joinedNotes, lessonKeys, listeningEar, noteInSight, notesByEar, scaleSteps, slowSwing, movedNote, openEnding, twoColours, touchSlur } from '../ui/pixel/standArt';

/**
 * What the stand in the room opens (ft_1_08.AC11; all non-piano trainers and minigames are reached
 * through the stand; clicking it gives a choice of all available options, as pictures, not text): one entry per
 * trainer the player can open, its picture and the name its bubble shows. A new trainer or minigame is one more entry
 * here with its picture, and no code in the room.
 */
export interface StandChoice {
  readonly id: string;
  /** The scene the picture opens. */
  readonly scene: 'noteTrainer' | 'earTrainer' | 'shapeTrainer' | 'touchTrainer' | 'colourShelf' | 'chordTrainer' | 'firstSight' | 'transpose' | 'ending' | 'modes' | 'steady' | 'slow' | 'joined' | 'byEar' | 'rhythm' | 'backing' | 'band' | 'lessonBook';
  /** The trainer's name, shown in the delayed bubble of its picture and never written under it. */
  readonly name: StringKey;
  /** Its picture on the fine grid, `STAND_ART` in size. */
  readonly picture: () => Bitmap;
}

const STAND_CHOICES: readonly StandChoice[] = [
  // the note-name trainer (ft_0_17): a note in a spyglass's cross hairs
  { id: 'notes', scene: 'noteTrainer', name: 'room.theory', picture: noteInSight },
  // the ear trainer (ft_1_10): an ear listening sharply
  { id: 'ear', scene: 'earTrainer', name: 'room.ear', picture: listeningEar },
  // the scales and chords trainer (ft_1_29): a note on each of three steps going up
  { id: 'shapes', scene: 'shapeTrainer', name: 'room.shapes', picture: scaleSteps },
  // chord from its name (ft_1_29 slice B): three notes stacked on one stem, on a board
  { id: 'chords', scene: 'chordTrainer', name: 'room.chords', picture: chordBoard },
  // touch (ft_1_60): three notes with a dot under each and one slur, portato
  { id: 'touch', scene: 'touchTrainer', name: 'room.touch', picture: touchSlur },
  // the songs of the colour row for the youngest (ft_1_61): three coloured dots on a line
  { id: 'colours', scene: 'colourShelf', name: 'room.colourRow', picture: colourDots },
  // First sight (ft_1_49 rule 13): an eye over a staff
  { id: 'sight', scene: 'firstSight', name: 'room.sight', picture: eyeOverStaff },
  // transposing (ft_1_72 rule 7): a grey note on a staff, an arrow up, and the same note in ink higher
  { id: 'transpose', scene: 'transpose', name: 'room.transpose', picture: movedNote },
  // endings (ft_1_75 rule 8): a note on a staff, an empty place after it, and the final bar line
  { id: 'ending', scene: 'ending', name: 'room.ending', picture: openEnding },
  // major and minor (ft_1_76 rule 7): one note on a card half light and half dark, plain and with a flat
  { id: 'modes', scene: 'modes', name: 'room.modes', picture: twoColours },
  // a steady beat (ft_1_77 rule 7): notes at even distances, each over its dot
  { id: 'steady', scene: 'steady', name: 'room.steady', picture: evenBeats },
  // a slow pace (ft_1_96 rule 7): a hanging weight that swings, and two notes far apart
  { id: 'slow', scene: 'slow', name: 'room.slow', picture: slowSwing },
  // joining notes (ft_1_91 rule 7): two notes under a slur, their hold bars end to end, and a short one with its dot
  { id: 'joined', scene: 'joined', name: 'room.joined', picture: joinedNotes },
  // notes by ear (ft_1_92 rule 7): an empty place between two notes, and sound coming out of it
  { id: 'byEar', scene: 'byEar', name: 'room.byEar', picture: notesByEar },
  // the rhythm trainer (ft_1_78 rule 11): a half note and two quarters on one line, each over its box
  { id: 'rhythm', scene: 'rhythm', name: 'room.rhythm', picture: heldTaps },
  // backing tracks (ft_1_81 rule 10): a guitar
  { id: 'backing', scene: 'backing', name: 'room.backing', picture: guitar },
  // the student's band (ft_1_83, slice 2): a page with a line of notes for each of its four jobs
  { id: 'band', scene: 'band', name: 'room.band', picture: bandPage },
  // the lesson book (ft_1_39): a page with two keys side by side and a bracket over them, a half step
  { id: 'lessons', scene: 'lessonBook', name: 'room.lessons', picture: lessonKeys },
];

/** The stand's pictures for a player: all of them, but for those on known tunes (transposing, endings, major and minor, a steady beat, a slow pace, joining notes, notes by ear), the rhythm trainer and the backing tracks the teacher switched off, and the band before anybody has joined it (ft_1_72 rule 7, ft_1_75 rule 8, ft_1_76 rule 7, ft_1_77 rule 7, ft_1_91 rule 7, ft_1_92 rule 7, ft_1_96 rule 7, ft_1_78 rule 11, ft_1_81 rule 17, ft_1_83). */
export const standChoicesFor = (settings: Pick<LearnSettings, 'transpose' | 'ending' | 'modes' | 'steady' | 'slow' | 'joined' | 'byEar' | 'rhythm' | 'backing'>, hasBand: boolean): readonly StandChoice[] =>
  STAND_CHOICES.filter((c) => (c.id !== 'transpose' || transposeOn(settings)) && (c.id !== 'ending' || endingOn(settings)) && (c.id !== 'modes' || modesOn(settings)) && (c.id !== 'steady' || steadyOn(settings)) && (c.id !== 'slow' || slowOn(settings)) && (c.id !== 'joined' || joinedOn(settings)) && (c.id !== 'byEar' || byEarOn(settings)) && (c.id !== 'rhythm' || rhythmOn(settings)) && (c.id !== 'backing' || backingOn(settings)) && (c.id !== 'band' || hasBand));

/** The stand choice of a trainer a plan asks rounds of (core_16 rule 1): its name and the screen it opens. */
export const trainerChoice = (trainer: string | undefined): StandChoice => STAND_CHOICES.find((c) => c.id === trainer) ?? STAND_CHOICES.find((c) => c.id === 'sight')!;

/**
 * The screen a skill axis opens (ft_1_47 rule 4, the `opens` of `content/curriculum/skills.json`): a stand choice by its
 * id, or `piano` for the piece list behind the piano; null for an id it does not know, so content never opens a blank screen.
 */
export function feederScene(opens: string | undefined): StandChoice['scene'] | 'menu' | null {
  if (opens === 'piano') return 'menu';
  return STAND_CHOICES.find((c) => c.id === opens)?.scene ?? null;
}
