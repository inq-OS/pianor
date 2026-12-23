/** The numbers set on the System config page (ft_1_63), for a report on real play (core_24): which of the files given holds the newest. Pure. */
import { importSystemConfig, type SystemConfig } from '../../src/core/system/systemConfig';

export interface GivenFile {
  readonly file: string;
  readonly text: string;
  /** When the file was last written, ms. */
  readonly writtenMs: number;
}

/** When a record was saved: by the name the game's server gives it (the time with dashes for its colons and dot, `.json`), else when the file was written. */
function savedMs({ file, writtenMs }: GivenFile): number {
  const named = /(\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d)-(\d{3})Z\.json$/.exec(file);
  return named ? Date.parse(`${named[1]}:${named[2]}:${named[3]}.${named[4]}Z`) : writtenMs;
}

/** The newest System config record among the files, and the files that are none. */
export function newestConfig(files: readonly GivenFile[]): { config: { file: string; values: SystemConfig['values'] } | null; others: GivenFile[] } {
  const others: GivenFile[] = [], found: { file: string; at: number; values: SystemConfig['values'] }[] = [];
  for (const given of files) {
    const read = importSystemConfig(given.text);
    if (read.ok) found.push({ file: given.file, at: savedMs(given), values: read.config.values });
    else others.push(given);
  }
  const newest = found.sort((a, b) => a.at - b.at).at(-1);
  return { config: newest ? { file: newest.file, values: newest.values } : null, others };
}
