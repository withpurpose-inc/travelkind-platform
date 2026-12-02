import type { Metadata } from "next";
import { conditionsCopy } from "@/features/conditions/copy";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { Eyebrow } from "@/ui/eyebrow";
import { SectionHeading } from "@/ui/section-heading";
import { makeVersionCurrent } from "./actions";
import { VersionForm } from "./_components/version-form";

const { admin } = conditionsCopy;
const DAY = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: admin.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function Conditions() {
  const actor = await requireRole("admin", routes.adminConditions);
  const answer = await getServices().organisations.conditions.list(actor);
  const versions = answer.outcome === "listed" ? answer.versions : [];
  return (
    <section className="page-column py-12 wrap-anywhere wide:py-16">
      <Eyebrow>{AREAS.admin.eyebrow}</Eyebrow>
      <SectionHeading level={1}>{admin.title}</SectionHeading>
      <div className="mb-10 max-w-152.5">
        <h2 className="mb-3 text-small font-semibold">{admin.make.title}</h2>
        <VersionForm />
      </div>
      <h2 className="mb-3 text-small font-semibold">{admin.list.title}</h2>
      {versions.length === 0 ? (
        <p className="text-small">{admin.list.none}</p>
      ) : (
        <table className="w-full text-small">
          <thead>
            <tr className="text-left text-note">
              <th scope="col" className="pb-2 pr-4 font-semibold">
                {admin.list.label}
              </th>
              <th scope="col" className="pb-2 pr-4 font-semibold">
                {admin.list.published}
              </th>
              <th scope="col" className="pb-2 pr-4 font-semibold">
                {admin.list.status}
              </th>
              <th scope="col" className="pb-2">
                <span className="sr-only">{admin.list.choose}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {versions.map(({ id, label, publishedAt, isCurrent }) => (
              <tr key={id} className="border-t border-line align-top">
                <th scope="row" className="py-3 pr-4 text-left font-normal">
                  {label}
                </th>
                <td className="py-3 pr-4">{DAY.format(publishedAt)}</td>
                <td className="py-3 pr-4">{isCurrent ? admin.list.current : admin.list.other}</td>
                <td className="py-3">
                  {!isCurrent && (
                    <form action={makeVersionCurrent}>
                      <input type="hidden" name="id" value={id} />
                      <button
                        type="submit"
                        aria-label={admin.list.choosing(label)}
                        className="tap-target text-small text-link underline"
                      >
                        {admin.list.choose}
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
