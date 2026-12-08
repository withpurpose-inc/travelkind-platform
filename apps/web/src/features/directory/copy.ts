// The wording of Admin's views of the organisations and the messages. Bracketed
// text is a placeholder: TravelKind writes the words.
import type { NotificationStatus } from "@travelkind/core";
import { pagerWords } from "@/features/site/copy";

export const directoryCopy = {
  organisations: {
    title: "Organisations",
    link: "Organisations",
    none: "[No organisations yet.]",
    name: "Organisation",
    country: "Country / region",
    status: "Status",
    unnamed: "[Not named yet]",
    pager: { label: "[Pages of organisations]", ...pagerWords },
  },
  detail: {
    back: "Organisations",
    answers: "Answers",
    retired: "[Answers to questions that are no longer asked]",
    notSigned: "[Not signed yet.]",
  },
  notifications: {
    title: "Notification log",
    link: "Notification log",
    none: "[No messages yet.]",
    event: "Message",
    role: "For",
    status: "Status",
    created: "Saved",
    error: "Error",
    pager: { label: "[Pages of messages]", ...pagerWords },
    statuses: {
      queued: "[Waiting]",
      sent: "[Sent]",
      failed: "[Failed]",
      suppressed: "[Held back]",
    } satisfies Record<NotificationStatus, string>,
  },
} as const;
