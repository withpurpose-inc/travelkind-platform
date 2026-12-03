// How often something may be done (docs/02 §4). Counted where every instance of
// the app sees it.

export type RateLimit = Readonly<{
  // The most attempts admitted in one window.
  max: number;
  // A window starts with the first attempt after the last one ended.
  windowSeconds: number;
}>;

// What keeps the counts from growing for ever: the count of a key whose window is
// over is of no use, since the next attempt under it starts a new window.
export interface RateLimitCleanup {
  // Removes every count whose window started that many seconds ago or more, and
  // says how many. A window still open is not touched, if `seconds` is at least
  // the longest window there is.
  removeOlderThan(seconds: number): Promise<number>;
}

export interface RateLimiter {
  // Counts one attempt under the key, and says whether it is within the limit.
  admit(key: string, limit: RateLimit): Promise<boolean>;
}
