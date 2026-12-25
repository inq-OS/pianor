/**
 * How strong the reading helps stand on the staff (ft_1_02d.AC61): the note names, the finger numbers and the bar numbers. A
 * student who reads more leans on them less, so they fade in steps before they are switched off: a glance still finds a faint
 * one, and the note is read first. Pure; the view mixes its ink with the paper by this share.
 */
import { z } from 'zod';

export const HELPER_INKS = ['full', 'soft', 'faint'] as const;
export type HelperInk = (typeof HELPER_INKS)[number];
export const helperInkSchema = z.enum(HELPER_INKS);
export const DEFAULT_HELPER_INK: HelperInk = 'full';

/** The share of the ink left at each step. `AX-3 provisional.` */
export const HELPER_INK_SHARE: Readonly<Record<HelperInk, number>> = { full: 1, soft: 0.6, faint: 0.4 };
