import { pageNumberOf } from "@travelkind/core";
import type { Metadata } from "next";
import { directoryCopy } from "@/features/directory/copy";
import { ListPage } from "@/features/directory/list-page";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { formatMoment } from "@/ui/day";

const { notifications: words } = directoryCopy;

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: words.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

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
    >
      {(items) => (
        <div className="overflow-x-auto">
          <table className="w-full text-small">
            <thead>
              <tr className="text-left text-note">
                <th scope="col" className="pb-2 pr-4 font-semibold">
                  {words.event}
                </th>
                <th scope="col" className="pb-2 pr-4 font-semibold">
                  {words.role}
                </th>
                <th scope="col" className="pb-2 pr-4 font-semibold">
                  {words.status}
                </th>
                <th scope="col" className="pb-2 pr-4 font-semibold">
                  {words.created}
                </th>
                <th scope="col" className="pb-2 font-semibold">
                  {words.error}
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map(({ id, eventType, role, status, createdAt, error }) => (
                <tr key={id} className="border-t border-line align-top">
                  <th scope="row" className="py-3 pr-4 text-left font-normal break-all">
                    {eventType}
                  </th>
                  <td className="py-3 pr-4">{role}</td>
                  <td className="py-3 pr-4">{words.statuses[status]}</td>
                  <td className="py-3 pr-4">{formatMoment(createdAt)}</td>
                  <td className="py-3 break-words">{error ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </ListPage>
  );
}
