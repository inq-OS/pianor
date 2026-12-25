/** What the rounds a musician asks before it shows its part (ft_1_83 rule 1) have in common: three of them, counted in the student's world. */
import { PERSUADE_RULES } from '../../core/band/persuade';
import type { StepRow } from '../../core/learn/rowQuest';
import type { VoiceInstrument } from '../../core/sound/sceneVoices';
import { MUSICIANS } from '../adventure/scenesData';
import type { AskData, TrainerKind } from './TuneRoundsScene';

const STEPS = [{ id: 'first' }, { id: 'second' }, { id: 'third' }] as const;
export type AskingStep = (typeof STEPS)[number];
export type AskingStepId = AskingStep['id'];

export const askingKind = (pay: string, asked: TrainerKind<AskingStep>['asked'], whole: TrainerKind<AskingStep>['whole']): TrainerKind<AskingStep> => ({ pay, steps: STEPS, row: () => 1, asked, whole });

/** Where the student stands is the asking's own count. */
export function askingProgress(asked: { readonly rounds: number } | null): StepRow<AskingStepId> {
  const counted = Math.min(asked?.rounds ?? 0, PERSUADE_RULES.rounds);
  return { cleared: STEPS.slice(0, counted).map((s) => s.id), row: 0, rounds: counted };
}

/** The instrument of the musician who asks. */
export const askingVoice = (data?: Partial<AskData>): VoiceInstrument | null => MUSICIANS.get(data?.ask?.character ?? '')?.instrument ?? null;
