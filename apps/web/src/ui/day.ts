// A day as the pages write it, in UTC so that it reads the same everywhere.
const DAY = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const MOMENT = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export const formatDay = (date: Date): string => DAY.format(date);
export const formatMoment = (date: Date): string => MOMENT.format(date);
