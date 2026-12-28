import { parseReport, type PlayReport } from '../../core/report/playReport';

/** The game's own server (dev server, `start:local`) keeps the bug reports in `logs/reports/<id>/` (`tools/vite-reports.ts`, ft_1_16). */
export const REPORT_API = '/__pianor/report';

/** What is sent with a report: `page` is its text to read; the log and the pictures (PNG, as data URLs) only when they changed. */
export interface ReportFiles {
  readonly page: string;
  readonly log?: string;
  readonly picture?: string;
  readonly marked?: string;
}

/** The bug reports kept on this computer's disk. No call rejects. */
export interface ReportDesk {
  /** Writes the report; what could not be written is kept while the page lives and goes along with the next call. True once all is on the disk. */
  save(report: PlayReport, files: ReportFiles): Promise<boolean>;
  /** The names of the reports kept, the newest first; null when the server does not answer. */
  list(): Promise<readonly string[] | null>;
  read(id: string): Promise<PlayReport | null>;
  /** Where a report's picture is read from. */
  pictureUrl(id: string): string;
  remove(id: string): Promise<boolean>;
}

const KEEPALIVE_MAX = 20_000;

export function createReportDesk(send: typeof fetch = (...args) => fetch(...args)): ReportDesk {
  const waiting = new Map<string, { report: PlayReport; files: ReportFiles }>();
  const at = (id: string): string => `${REPORT_API}?id=${encodeURIComponent(id)}`;
  const post = async (id: string): Promise<boolean> => {
    const entry = waiting.get(id);
    if (!entry) return true;
    const body = JSON.stringify({ report: entry.report, ...entry.files });
    // the last words of a page being closed still arrive; browsers allow that up to 64 KB
    const ok = await send(REPORT_API, { method: 'POST', body, keepalive: body.length < KEEPALIVE_MAX }).then((r) => r.ok).catch(() => false);
    // changed again while it was on its way: the later call sends that
    if (ok && waiting.get(id) === entry) waiting.delete(id);
    return ok;
  };
  // one after another, so an older state never lands on a newer one
  let line: Promise<unknown> = Promise.resolve();
  const inTurn = <T>(step: () => Promise<T>): Promise<T> => {
    const next = line.then(step);
    line = next.catch(() => undefined);
    return next;
  };
  return {
    save(report, files) {
      waiting.set(report.id, { report, files: { ...waiting.get(report.id)?.files, ...files } });
      return inTurn(async () => {
        let all = true;
        for (const id of [...waiting.keys()]) all = (await post(id)) && all;
        return all;
      });
    },
    list: () => inTurn(() => send(REPORT_API).then(async (r) => (r.ok ? (await r.json()) as string[] : null)).catch(() => null)),
    read: (id) => inTurn(() => send(at(id)).then(async (r) => (r.ok ? parseReport(await r.text()) : null)).catch(() => null)),
    pictureUrl: (id) => `${at(id)}&picture=1`,
    remove(id) {
      waiting.delete(id);
      return inTurn(() => send(at(id), { method: 'DELETE' }).then((r) => r.ok).catch(() => false));
    },
  };
}
