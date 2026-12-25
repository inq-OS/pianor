/**
 * A concept character's made questions, made ahead (ft_1_52 rule 2): asked of the phrase generator's worker when the
 * character's scene or its talk opens, never on the exchange's button, and kept for the page's life by request, so a day's
 * exchange asks the same pairs again. What is not made yet when the exchange opens leaves its turn to the student's book
 * (rule 3), so the student never waits for the generator.
 */
import { referenceWindows } from '../../core/generate/similarity';
import type { Chart } from '../../core/chart';
import type { MadeQuestion, MadeRequest, MadeSource } from '../../core/templates';
import { BenchClient } from '../bench/benchClient';

/** The same request in any order of its levels, in the same voice and mood. */
const keyOf = (r: MadeRequest): string => JSON.stringify([r.ladder, r.level, r.count, r.seed, Object.entries(r.levels ?? {}).sort(([a], [b]) => (a < b ? -1 : 1)), r.voice?.id, r.voice?.share, r.voice?.colour]);

export class MadeQuestions {
  private readonly kept = new Map<string, readonly MadeQuestion[]>();
  private readonly asked = new Set<string>();

  /** `make` asks the generator; `idle` is told when nothing is being made any more. */
  constructor(private readonly make: (request: MadeRequest) => Promise<readonly MadeQuestion[]>, private readonly idle: () => void = () => undefined) {}

  /** Starts making what these requests ask, each once; one that fails is asked again the next time. */
  prepare(requests: readonly MadeRequest[]): void {
    for (const request of requests) {
      const key = keyOf(request);
      if (this.kept.has(key) || this.asked.has(key)) continue;
      this.asked.add(key);
      void this.make(request).then((made) => { this.kept.set(key, made); }).catch(() => undefined).finally(() => {
        this.asked.delete(key);
        if (this.asked.size === 0) this.idle();
      });
    }
  }

  /** Whether something is still being made. */
  get making(): boolean {
    return this.asked.size > 0;
  }

  /** What was made for this request; undefined while it is not answered. */
  made(request: MadeRequest): readonly MadeQuestion[] | undefined {
    return this.kept.get(keyOf(request));
  }

  /** What is made so far: none for a request not answered yet. */
  readonly source: MadeSource = (request) => this.made(request) ?? [];
}

let page: MadeQuestions | null = null;

/** The page's made questions; the generator's worker runs only while something is being made. */
export function madeQuestionsHere(handWritten: () => readonly Chart[]): MadeQuestions {
  if (page) return page;
  let client: BenchClient | null = null;
  let avoid: ReadonlySet<string> | null = null;
  page = new MadeQuestions(
    (request) => (client ??= new BenchClient(() => (avoid ??= referenceWindows(handWritten())), false)).questions(request),
    () => {
      client?.close();
      client = null;
    },
  );
  return page;
}
