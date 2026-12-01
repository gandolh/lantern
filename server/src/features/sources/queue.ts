export interface Clock {
  now(): number;
  sleep(ms: number): Promise<void>;
}

export const realClock: Clock = {
  now: () => performance.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

export const OMDB_SPACING_MS = 1000;

export interface Queue {
  run<T>(task: () => Promise<T>): Promise<T>;
}

export function createQueue(spacingMs: number, clock: Clock = realClock): Queue {
  let tail: Promise<unknown> = Promise.resolve();
  let lastStart = Number.NEGATIVE_INFINITY;
  return {
    run<T>(task: () => Promise<T>): Promise<T> {
      const turn = tail.then(async () => {
        for (let wait = lastStart + spacingMs - clock.now(); wait > 0; wait = lastStart + spacingMs - clock.now()) {
          await clock.sleep(wait);
        }
        lastStart = clock.now();
        return task();
      });
      tail = turn.catch(() => undefined);
      return turn;
    },
  };
}

export function singleFlight<T>(): (key: string, task: () => Promise<T>) => Promise<T> {
  const inFlight = new Map<string, Promise<T>>();
  return (key, task) => {
    const running = inFlight.get(key);
    if (running) return running;
    const started = task().finally(() => inFlight.delete(key));
    inFlight.set(key, started);
    return started;
  };
}
