// Candidates in rows: who, their reference and where each stands, with the way to
// read what they wrote.
import type { Application } from "@travelkind/core";
import { nameOf, referenceFor } from "@/features/applications/names";
import { ApplicationStatusBadge } from "@/features/applications/status-badge";
import { hostApplicationAt } from "@/features/site/routes";
import { ACTION_STYLE, SECONDARY_STYLE } from "@/ui/action-style";
import { PageLink } from "@/ui/page-link";
import { candidatesCopy } from "./copy";

export function CandidateRows({
  applications,
}: Readonly<{ applications: ReadonlyArray<Application> }>) {
  return (
    <ul className="divide-y divide-line border-t border-line">
      {applications.map((application) => {
        const waiting = application.status === "submitted";
        return (
          <li
            key={application.id}
            className="flex flex-wrap items-center justify-between gap-3 py-4 last:pb-0"
          >
            <div className="min-w-0">
              <p className="text-small font-semibold">{nameOf(application)}</p>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-caption">
                {referenceFor(application)}
                <ApplicationStatusBadge status={application.status} words={candidatesCopy.status} />
              </p>
            </div>
            <PageLink
              href={hostApplicationAt(application.id)}
              prefetch={false}
              className={waiting ? ACTION_STYLE : SECONDARY_STYLE}
            >
              {waiting ? candidatesCopy.review : candidatesCopy.view}
              {/* Told apart from the same words on the other rows. */}
              <span className="sr-only">: {nameOf(application)}</span>
              <span aria-hidden="true">→</span>
            </PageLink>
          </li>
        );
      })}
    </ul>
  );
}
