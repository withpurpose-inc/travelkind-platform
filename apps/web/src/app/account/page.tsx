// A signed-in person's own details.
import { ROLES } from "@travelkind/core";
import type { Metadata } from "next";
import { accountCopy } from "@/features/account/copy";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { requireSignedIn } from "@/server/guard";
import { getServices } from "@/server/services";
import { formatDay } from "@/ui/day";
import { DetailsList } from "@/ui/details-list";
import { Card } from "@/ui/workspace/card";
import { NarrowPage } from "@/ui/workspace/narrow-page";
import { PageHeader } from "@/ui/workspace/page-header";
import { EmailForm } from "./_components/email-form";
import { NameForm } from "./_components/name-form";
import { SecurityForms } from "./_components/security-forms";

const copy = accountCopy.own;

export const metadata: Metadata = { title: copy.title };

export default async function Account() {
  const actor = await requireSignedIn(routes.account);
  const { email, name, joinedAt, version } = await getServices().account.ownAccount(actor);
  const held = ROLES.filter((role) => actor.roles.includes(role));
  const details = [
    { term: copy.email, value: email },
    { term: copy.roles, value: held.map((role) => AREAS[role].name).join(", ") || copy.noRoles },
    { term: copy.joined, value: formatDay(joinedAt) },
    // An Admin is let this far only with the second step set up.
    ...(held.includes("admin") ? [{ term: copy.secondStep, value: copy.secondStepSetUp }] : []),
  ];
  return (
    <NarrowPage>
      <PageHeader eyebrow={copy.eyebrow} title={copy.title} />
      {held.length > 0 && (
        <Card title={copy.nameTitle}>
          <NameForm name={name} version={version} />
        </Card>
      )}
      <Card title={copy.details}>
        <DetailsList details={details} />
      </Card>
      {held.length > 0 && (
        <>
          <Card title={copy.emailTitle}>
            <EmailForm />
          </Card>
          <Card title={copy.securityTitle}>
            <SecurityForms secondStep={held.includes("admin")} />
          </Card>
        </>
      )}
    </NarrowPage>
  );
}
