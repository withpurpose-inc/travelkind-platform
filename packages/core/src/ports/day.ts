// A day as a date box sends it, YYYY-MM-DD, taken as the whole day in UTC.
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// Its first moment: nothing when it is no real day.
export function startOfDay(typed: string): Date | undefined {
  const found = DAY.exec(typed);
  if (!found) return undefined;
  const [year, month, day] = [Number(found[1]), Number(found[2]), Number(found[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date : undefined;
}

// The first moment after the day that starts then.
export const dayAfter = (start: Date): Date => new Date(start.getTime() + ONE_DAY_MS);
