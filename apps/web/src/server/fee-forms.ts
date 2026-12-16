// What the fee form does when it is sent. The rules are core's: this reads the
// form, asks, and says what came of it.
import "server-only";
import { formatAmount } from "@travelkind/core";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import type { FeeState } from "@/features/fees/states";
import { routes } from "@/features/site/routes";
import { formatDay } from "@/ui/day";
import { choiceOf, textOf } from "./form-text";
import { requireRole } from "./guard";
import { getServices } from "./services";

export async function submitFee(form: FormData): Promise<FeeState> {
  const entry = {
    amount: textOf(form, "amount"),
    currency: choiceOf(form, "currency"),
    days: textOf(form, "days"),
    effectiveFrom: textOf(form, "effectiveFrom"),
  };
  const actor = await requireRole("admin", routes.adminFees);
  const result = await getServices().fees.set(actor, entry);
  // Someone who may not is sent away by requireRole before here.
  if (result.outcome === "denied") notFound();
  if (result.outcome === "refused") return { findings: result.findings, entry };
  refresh();
  const { setting, scheduled } = result;
  // Said when it takes effect only if that is later: nothing changes today.
  return {
    saved: {
      shown: formatAmount(setting.amountMinor, setting.currency),
      from: scheduled ? formatDay(setting.effectiveFrom) : undefined,
    },
  };
}
