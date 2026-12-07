// What an organisation's standing and signature are called, wherever they show.
// PROVISIONAL: the wireframe's short names.
import type { OrganisationStatus } from "@travelkind/core";

export const recordCopy = {
  status: "Status",
  statuses: {
    draft: "Details not complete",
    ready_to_sign: "Ready to sign",
    active: "Active",
  } satisfies Record<OrganisationStatus, string>,
  agreement: {
    title: "Agreement record",
    version: "Conditions version",
    signatory: "Signed by",
    signedOn: "Signed on",
  },
} as const;
