import { t, type StringKey } from '../../core/text/strings';

/** A day (`YYYY-MM-DD`) as the teacher reads it, the day and the month's name: numbers alone read as day and month to one, month and day to another. */
export const dayAndMonth = (day: string): string => t('stats.date', { day: Number(day.slice(8)), month: t(`month.${Number(day.slice(5, 7))}` as StringKey) });
