import { typedAmountOf, type FeeEntry } from "@travelkind/core";
import type { Metadata } from "next";
import { feesCopy } from "@/features/fees/copy";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { Card } from "@/ui/workspace/card";
import { PageHeader } from "@/ui/workspace/page-header";
import { RecordSection } from "@/ui/workspace/record-section";
import { FeeForm } from "./_components/fee-form";
import { FeeList } from "./_components/fee-list";

const { admin } = feesCopy;

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: admin.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

// A new setting starts from what is asked now, which is then changed, not retyped.
const BLANK: FeeEntry = { amount: "", currency: "", days: "", effectiveFrom: "" };

export default async function Fees() {
  const actor = await requireRole("admin", routes.adminFees);
  const { fees } = getServices();
  const [listed, current] = await Promise.all([fees.list(actor), fees.current(actor)]);
  const rows = listed.outcome === "listed" ? listed.rows : [];
  const starting: FeeEntry =
    current.outcome === "current"
      ? {
          ...BLANK,
          amount: typedAmountOf(current.setting.amountMinor),
          currency: current.setting.currency,
          days: String(current.setting.daysAfterCommitment),
        }
      : BLANK;
  return (
    <>
      <PageHeader eyebrow={AREAS.admin.eyebrow} title={admin.title} />
      <div className="max-w-152.5">
        <Card title={admin.set.title}>
          <FeeForm starting={starting} />
        </Card>
      </div>
      <RecordSection title={admin.list.title}>
        <FeeList rows={rows} />
      </RecordSection>
    </>
  );
}
