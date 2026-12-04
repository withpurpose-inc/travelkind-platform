import type { Metadata } from "next";
import { conditionsCopy } from "@/features/conditions/copy";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { Card } from "@/ui/workspace/card";
import { RecordSection } from "@/ui/workspace/record-section";
import { VersionForm } from "./_components/version-form";
import { VersionList } from "./_components/version-list";
import { PageHeader } from "@/ui/workspace/page-header";

const { admin } = conditionsCopy;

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
    <>
      <PageHeader eyebrow={AREAS.admin.eyebrow} title={admin.title} />
      <div className="max-w-152.5">
        <Card title={admin.make.title}>
          <VersionForm />
        </Card>
      </div>
      <RecordSection title={admin.list.title}>
        <VersionList versions={versions} />
      </RecordSection>
    </>
  );
}
