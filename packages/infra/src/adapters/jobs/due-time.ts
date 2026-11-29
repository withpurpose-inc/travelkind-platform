// An unreadable date compares as neither before nor after any time, so a job or
// a run would wait on it for ever.
export function timeOf(date: Date, name: string): number {
  const time = date.getTime();
  if (Number.isNaN(time)) throw new RangeError(`${name} is not a date`);
  return time;
}
