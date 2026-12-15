import { pageNumberOf, type LoggedNotification, type NotificationStatus } from "@travelkind/core";
import type { Metadata } from "next";
import { directoryCopy } from "@/features/directory/copy";
import { ListPage } from "@/features/directory/list-page";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { formatMoment } from "@/ui/day";
import type { Column } from "@/ui/workspace/data-table";
import { StatusBadge } from "@/ui/workspace/status-badge";
import type { Tone } from "@/ui/workspace/tones";

const { notifications: words } = directoryCopy;

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: words.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

const TONES: Readonly<Record<NotificationStatus, Tone>> = {
  queued: "progress",
  sent: "positive",
  failed: "negative",
  suppressed: "neutral",
};

const COLUMNS: ReadonlyArray<Column<LoggedNotification>> = [
  { heading: words.event, cell: ({ eventType }) => eventType },
  { heading: words.role, cell: ({ role }) => role },
  {
    heading: words.status,
    cell: ({ status }) => <StatusBadge tone={TONES[status]}>{words.statuses[status]}</StatusBadge>,
  },
  { heading: words.created, cell: ({ createdAt }) => formatMoment(createdAt) },
  { heading: words.error, long: true, cell: ({ error }) => error ?? "—" },
];

export default async function Notifications({ searchParams }: PageProps<"/admin/notifications">) {
  const actor = await requireRole("admin", routes.adminNotifications);
  const { page: asked } = await searchParams;
  const page = pageNumberOf(typeof asked === "string" ? asked : undefined);
  const found = await getServices().directory.notifications(actor, page);
  return (
    <ListPage
      title={words.title}
      none={words.none}
      found={found}
      address={routes.adminNotifications}
      pager={words.pager}
      columns={COLUMNS}
    />
  );
}
