import { TAXONOMY_KINDS } from "@travelkind/core";
import type { Metadata } from "next";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { taxonomyCopy } from "@/features/taxonomy/copy";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { Card } from "@/ui/workspace/card";
import { PageHeader } from "@/ui/workspace/page-header";
import { RecordSection } from "@/ui/workspace/record-section";
import { AddTermForm } from "./_components/add-term-form";
import { TermList } from "./_components/term-list";

const { admin } = taxonomyCopy;

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: admin.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function Lists() {
  const actor = await requireRole("admin", routes.adminTaxonomy);
  const { taxonomy } = getServices();
  const lists = await Promise.all(
    TAXONOMY_KINDS.map(async (kind) => ({ kind, listed: await taxonomy.list(actor, kind) })),
  );
  return (
    <>
      <PageHeader eyebrow={AREAS.admin.eyebrow} title={admin.title} />
      <p className="max-w-152.5 text-small">{admin.intro}</p>
      {lists.map(({ kind, listed }) => (
        <RecordSection key={kind} title={admin.kinds[kind].title}>
          <p className="mb-4 max-w-152.5 text-small">{admin.kinds[kind].body}</p>
          <div className="mb-6 max-w-152.5">
            <Card title={admin.add.title}>
              <AddTermForm kind={kind} />
            </Card>
          </div>
          <TermList
            label={admin.kinds[kind].title}
            terms={listed.outcome === "listed" ? listed.terms : []}
          />
        </RecordSection>
      ))}
    </>
  );
}
