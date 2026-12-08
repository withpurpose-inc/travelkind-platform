// A Host whose organisation is active, as the placement tests begin.
import type { Page } from "@playwright/test";
import { query } from "../../../../tools/test-database";
import { formsCopy } from "../../src/features/forms/copy";
import { expect } from "./account";
import { join, type Visitor } from "./people";

export const PLACEMENT_ADDRESS = /\/host\/placements\/[0-9a-f-]{36}\/edit$/;

// Signing is covered by its own tests, and its conditions are one for the whole
// app, so the organisation is made active in the database.
export async function activeHost(page: Page, visitor: Visitor) {
  const email = await join(visitor, "host_member");
  await visitor.person.open("/host/organisation");
  const first = page.locator("details:visible").first();
  await first.getByRole("textbox", { name: "Organisation name" }).fill("Made-up Trust");
  await first.getByRole("button", { name: formsCopy.save }).click();
  await expect(page.getByText(formsCopy.saved).filter({ visible: true })).toBeVisible();
  const made = await query(
    process.env.E2E_DATABASE_URL!,
    `UPDATE organisation SET status = 'active', activated_at = now() WHERE id IN
     (SELECT m.organisation_id FROM organisation_member m
      JOIN "user" u ON u.id = m.user_id WHERE u.email = '${email}') RETURNING id`,
  );
  expect(made).toHaveLength(1);
  return email;
}

// Submits every placement of the person's organisation, as the page to come will.
export const submitAll = (email: string) =>
  query(
    process.env.E2E_DATABASE_URL!,
    `WITH sent AS (
       INSERT INTO placement_submission (placement_id, submitted_by, answers, field_set_version)
       SELECT p.id, u.id, p.answers, p.field_set_version FROM placement p
       JOIN organisation_member m ON m.organisation_id = p.organisation_id
       JOIN "user" u ON u.id = m.user_id WHERE u.email = '${email}'
       RETURNING id, placement_id
     )
     UPDATE placement SET status = 'submitted', current_submission_id = sent.id,
       version = version + 1 FROM sent WHERE placement.id = sent.placement_id
     RETURNING placement.id`,
  );
