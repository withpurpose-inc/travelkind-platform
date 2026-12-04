import type { Metadata } from "next";
import { invitationsCopy } from "@/features/invitations/copy";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { InvitationList } from "./_components/invitation-list";
import { InviteForm } from "./_components/invite-form";
import { Card } from "@/ui/workspace/card";
import { PageHeader } from "@/ui/workspace/page-header";
import { RecordSection } from "@/ui/workspace/record-section";

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: invitationsCopy.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function AdminUsers() {
  const actor = await requireRole("admin", routes.adminUsers);
  const answer = await getServices().invitations.list(actor);
  const invitations = answer.outcome === "listed" ? answer.invitations : [];
  const { invite, list } = invitationsCopy;
  return (
    <>
      <PageHeader eyebrow={AREAS.admin.eyebrow} title={invitationsCopy.title} />
      <div className="max-w-152.5">
        <Card title={invite.title}>
          <InviteForm />
        </Card>
      </div>
      <RecordSection title={list.title}>
        <InvitationList invitations={invitations} />
      </RecordSection>
    </>
  );
}
