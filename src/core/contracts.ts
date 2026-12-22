/**
 * The shared names of the characters and teacher programme's contracts (docs/architect/program-characters-teacher.md,
 * appendix A.1). The appendix is the source: a change here goes through the appendix first. Pure: no Phaser, DOM, MIDI or audio.
 */
import { z } from 'zod';
import type { Rect } from './layout/rect.ts';

/**
 * A key in the strings tables (write-ui-text). In content it is any non-empty key; the content's linter checks that the key
 * exists (A.1). Not the same type as `StringKey` in `text/strings.ts`, which is the closed set the game ships today.
 */
export type StringKey = string;
/** The player's local calendar day, 'YYYY-MM-DD'; the seeded daily random keys on it. */
export type DayString = string;

const DAY_SHAPE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Whether `day` is a 'YYYY-MM-DD' that exists on the calendar (no 31st in a 30-day month, no leap day outside a leap year). */
export function isCalendarDay(day: string): boolean {
  const m = DAY_SHAPE.exec(day);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(y, mo);
}

/**
 * A 'YYYY-MM-DD' moved onto the calendar: the month into 1 to 12, the day into the month (the 31st of a 30-day month is
 * its 30th). A stored day written by hand is read this way, so the save still opens (ft_1_27); the game writes real days.
 */
export function nearestCalendarDay(day: string): DayString {
  const m = DAY_SHAPE.exec(day);
  if (!m) return day;
  const y = Number(m[1]);
  const mo = Math.min(12, Math.max(1, Number(m[2])));
  const d = Math.min(daysInMonth(y, mo), Math.max(1, Number(m[3])));
  return `${m[1]}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** A stored day: 'YYYY-MM-DD', read onto the calendar (`nearestCalendarDay`). */
export const storedDaySchema = z.string().regex(DAY_SHAPE, 'a day is YYYY-MM-DD').transform(nearestCalendarDay);

/** A tempo percent as a save keeps it: a whole number, at least 1. A ramp in BPM plays at a fraction (95 of 120 BPM is 79.17%). */
export const wholePercent = (percent: number): number => Math.max(1, Math.round(percent));
/** A stored tempo percent, read onto a whole number: a save that kept a fraction still opens (core_11 rule 8). */
export const storedPercentSchema = z.number().positive().transform(wholePercent);
export type SceneId = string;
export type PlaceId = string;
export type ActorId = string;
export type CharacterId = string;
export type ConversationId = string;
export type NodeId = string;
export type ScriptId = string;
export type ItemId = string;
/** A piece's id as today (`content/pieces/<id>`, own pieces too). */
export type PieceId = string;
/** Grows by decision only. */
export type StyleTag = 'classical' | 'jazz' | 'folk';
export type Facing = 'left' | 'right' | 'front' | 'back';
export type Hand = 'left' | 'right';
export type { Rect };

/** Ids are lowercase kebab strings, unique in their kind (A.1). */
export const idSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'an id is lowercase kebab: a-z, 0-9 and single dashes');
/** A string key: never words in data (A.1). Dots, letters, digits, dashes and underscores. */
export const stringKeySchema = z.string().regex(/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*$/, 'a string key, not words');
/** A piece's id as today: own pieces' ids are not kebab, so only non-empty. */
export const pieceIdSchema = z.string().min(1);
export const styleTagSchema = z.enum(['classical', 'jazz', 'folk']);
export const facingSchema = z.enum(['left', 'right', 'front', 'back']);
/** A box in fine-grid pixels of the 640 x 360 canvas (d110), origin top left. */
export const rectSchema = z.strictObject({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().positive(),
  h: z.number().int().positive(),
});
