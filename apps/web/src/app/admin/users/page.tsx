import type { Metadata } from "next";
import { invitationsCopy } from "@/features/invitations/copy";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { Eyebrow } from "@/ui/eyebrow";
import { SectionHeading } from "@/ui/section-heading";
import { InvitationList } from "./_components/invitation-list";
import { InviteForm } from "./_components/invite-form";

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
    <section className="page-column py-12 wrap-anywhere wide:py-16">
      <Eyebrow>{AREAS.admin.eyebrow}</Eyebrow>
      <SectionHeading level={1}>{invitationsCopy.title}</SectionHeading>
      <div className="mb-10 max-w-152.5">
        <h2 className="mb-3 text-small font-semibold">{invite.title}</h2>
        <InviteForm />
      </div>
      <h2 className="mb-3 text-small font-semibold">{list.title}</h2>
      <InvitationList invitations={invitations} />
    </section>
  );
}
