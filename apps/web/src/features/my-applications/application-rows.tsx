// A Volunteer's applications in rows: what each is to, where it stands, and the
// way to it.
import { applicationReference, type MyListed } from "@travelkind/core";
import { ApplicationStatusBadge } from "@/features/applications/status-badge";
import { titleOf } from "@/features/placements/names";
import { volunteerApplicationAt } from "@/features/site/routes";
import { ACTION_STYLE, SECONDARY_STYLE } from "@/ui/action-style";
import { PageLink } from "@/ui/page-link";
import { PADDED_PANEL } from "@/ui/surface";
import { myApplicationsCopy } from "./copy";

const { view, reference, status } = myApplicationsCopy;

export function ApplicationRows({
  applications,
  level = 2,
}: Readonly<{ applications: ReadonlyArray<MyListed>; level?: 2 | 3 }>) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <ul className="grid gap-4">
      {applications.map(({ application, placement }) => {
        const title = titleOf(placement.answers);
        // The one that waits on them is set apart.
        const waiting = application.status === "selected";
        return (
          <li
            key={application.id}
            className={`flex flex-wrap items-center justify-between gap-4 ${PADDED_PANEL}`}
          >
            <div className="min-w-0 flex-1 basis-64">
              <Heading className="text-small font-semibold">{title}</Heading>
              <p className="mt-1 mb-2 text-caption">
                {reference} · {applicationReference(application.number)}
              </p>
              <ApplicationStatusBadge status={application.status} words={status} />
            </div>
            <PageLink
              href={volunteerApplicationAt(application.id)}
              prefetch={false}
              className={waiting ? ACTION_STYLE : SECONDARY_STYLE}
            >
              {view}
              {/* Told apart from the same words on the other rows. */}
              <span className="sr-only">: {title}</span>
              <span aria-hidden="true">→</span>
            </PageLink>
          </li>
        );
      })}
    </ul>
  );
}
