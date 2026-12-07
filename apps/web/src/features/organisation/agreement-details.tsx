// What was signed, by whom and when.
import type { Agreement } from "@travelkind/core";
import { formatDay } from "@/ui/day";
import { DetailsList } from "@/ui/details-list";
import { recordCopy } from "./copy";

const { agreement: words } = recordCopy;

export function AgreementDetails({ agreement }: Readonly<{ agreement: Agreement }>) {
  return (
    <DetailsList
      details={[
        { term: words.version, value: agreement.conditionsLabel },
        { term: words.signatory, value: agreement.signatoryName },
        { term: words.signedOn, value: formatDay(agreement.signedAt) },
      ]}
    />
  );
}
