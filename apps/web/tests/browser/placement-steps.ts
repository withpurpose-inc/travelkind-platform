// A Host whose organisation is active, as the placement tests begin.
import type { Page, TestInfo } from "@playwright/test";
import { query } from "../../../../tools/test-database";
import { formsCopy } from "../../src/features/forms/copy";
import { requiredAnswers } from "../../../../tools/required-answers";
import { currentForm } from "@travelkind/core";
import { placementsCopy } from "../../src/features/placements/copy";
import { button, expect } from "./account";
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

const ownPlacements = (email: string) => `
  SELECT p.id FROM placement p
  JOIN organisation_member m ON m.organisation_id = p.organisation_id
  JOIN "user" u ON u.id = m.user_id WHERE u.email = '${email}'`;

// Writes every answer the form needs into the person's placements, as the editor
// would have saved them, so that a test need not type them all.
export const answerAll = (email: string, answers: Record<string, string>) =>
  query(
    process.env.E2E_DATABASE_URL!,
    `UPDATE placement SET answers = answers || '${JSON.stringify(answers).replaceAll("'", "''")}'::jsonb,
       version = version + 1 WHERE id IN (${ownPlacements(email)}) RETURNING id`,
  );

// What an Admin's decision leaves on the person's submitted placements: changes
// asked for, in words. The Admin screens come later, so it is written directly.
export const askForChanges = (email: string, message: string) =>
  query(
    process.env.E2E_DATABASE_URL!,
    `WITH decided AS (
       UPDATE placement_submission SET decision = 'changes_requested', message_to_host = '${message}',
         decided_at = now(), decided_by = (SELECT id FROM "user" WHERE email = '${email}')
       WHERE placement_id IN (${ownPlacements(email)}) RETURNING placement_id
     )
     UPDATE placement SET status = 'changes_requested', version = version + 1
     FROM decided WHERE placement.id = decided.placement_id RETURNING placement.id`,
  );

// The messages queued to tell of a submission, by who is to read them.
export const submissionMessages = (email: string) =>
  query<{ role: string; recipient_email: string }>(
    process.env.E2E_DATABASE_URL!,
    `SELECT role, recipient_email FROM notification WHERE event_type = 'placement.submitted'
     AND recipient_email = '${email}'`,
  );

export const shot = async (page: Page, info: TestInfo, name: string) =>
  info.attach(name, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });

// Starts a placement from the dashboard's next action, and gives its address.
export async function startPlacement(page: Page) {
  await page.goto("/host");
  await button(page, placementsCopy.create).click();
  await expect(page).toHaveURL(PLACEMENT_ADDRESS);
  return new URL(page.url()).pathname.replace("/edit", "");
}

// What a placement needs to be submitted, and a title and place to tell it by.
export const ANSWERS = {
  ...requiredAnswers(currentForm("placement")),
  title: "Records and training",
  location: "Made-up town",
  applicant_question: "What would you bring to our records?",
};

// An active Host with a placement that is ready to be submitted.
export async function hostWithReadyPlacement(page: Page, visitor: Visitor) {
  const email = await activeHost(page, visitor);
  const at = await startPlacement(page);
  await answerAll(email, ANSWERS);
  return { email, at };
}
