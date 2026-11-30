// How often something may be done (docs/02 §4). Counted where every instance of
// the app sees it.

export type RateLimit = Readonly<{
  // The most attempts admitted in one window.
  max: number;
  // A window starts with the first attempt after the last one ended.
  windowSeconds: number;
}>;

export interface RateLimiter {
  // Counts one attempt under the key, and says whether it is within the limit.
  admit(key: string, limit: RateLimit): Promise<boolean>;
}
