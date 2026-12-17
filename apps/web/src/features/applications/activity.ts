// What has happened to a sent application, newest first: read from the moments the
// record keeps, so that it needs no history of its own.
import type { Application } from "@travelkind/core";
import type { TimelineEntry } from "@/ui/timeline";

export type ActivityWords = Readonly<{
  sent: string;
  // The Host's decision, and the Volunteer's answer, by where each left it.
  selected: string;
  notSelected: string;
  declined: string;
  withdrawn: string;
  committed: string;
}>;

export function applicationActivity(
  { status, submittedAt, hostDecidedAt, volunteerDecidedAt }: Application,
  words: ActivityWords,
): TimelineEntry[] {
  const answered =
    status === "declined"
      ? words.declined
      : status === "withdrawn"
        ? words.withdrawn
        : words.committed;
  const decided = status === "not_selected" ? words.notSelected : words.selected;
  return [
    ...(volunteerDecidedAt ? [{ title: answered, at: volunteerDecidedAt }] : []),
    ...(hostDecidedAt ? [{ title: decided, at: hostDecidedAt }] : []),
    ...(submittedAt ? [{ title: words.sent, at: submittedAt }] : []),
  ];
}
