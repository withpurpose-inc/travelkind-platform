// What an Admin reads of the organisations and of the messages (docs/04, docs/05).
import { randomUUID } from "node:crypto";
import { query } from "../../../../tools/test-database";
import { directoryCopy } from "../../src/features/directory/copy";
import { recordCopy } from "../../src/features/organisation/copy";
import { expect, test } from "./account";
import { enrolledAdmin } from "./admin";
import { violations } from "./fixtures";
import { join } from "./people";
import { database, runAlone } from "./shared-state";

const { organisations: words, detail, notifications: log } = directoryCopy;

// Other tests add organisations and messages meanwhile, and the lists are of
// everything: these run one at a time, on one screen size.
runAlone("the lists");

const addOrganisation = (id: string, status: string, name: string) =>
  query(
    database(),
    `INSERT INTO organisation (id, status, details, details_field_set_version, activated_at)
     VALUES ('${id}', '${status}', '{"organisation_name": "${name}", "income_band": "A lot"}',
       1, ${status === "active" ? "now()" : "NULL"})`,
  );

test.describe("the organisations", () => {
  test("are listed, and read one by one, with no way to change any", async ({
    page,
    mail,
    person,
  }) => {
    await enrolledAdmin(page, { person, mail });
    const id = randomUUID();
    const name = `Browser <i>${id.slice(0, 8)}</i>`;
    await addOrganisation(id, "draft", name);
    await page.goto("/admin/organisations");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(words.title);
    const link = page.getByRole("link", { name });
    await expect(link).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(id.slice(0, 8)) })).toContainText(
      recordCopy.statuses.draft,
    );
    expect(await violations(page)).toEqual([]);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`/admin/organisations/${id}$`));
    // Named as the link in the column beside the page is; its arrow tells them apart.
    await expect(
      page.getByRole("link", { name: detail.back, exact: true }).filter({ hasText: "←" }),
    ).toHaveAttribute("href", "/admin/organisations");
    await expect(page.getByRole("definition").filter({ hasText: name })).toBeVisible();
    await expect(page.getByText(detail.notSigned)).toBeVisible();
    await expect(page.locator("main form, main button, main input")).toHaveCount(0);
    expect(await violations(page)).toEqual([]);
  });

  test("shows the answers to questions no longer asked, where a version asked them", async ({
    page,
    mail,
    person,
  }) => {
    await enrolledAdmin(page, { person, mail });
    const id = randomUUID();
    await addOrganisation(id, "active", "Retired Trust");
    // A published version that asked a question the form does not ask now.
    await query(
      database(),
      `INSERT INTO field_set (key, version, definition)
       SELECT key, 2, jsonb_set(definition, '{sections,0,fields}',
         (definition #> '{sections,0,fields}') || '[{"key":"income_band","type":"short_text","visibility":"host_private","locked":false,"wording":{"label":"Income band"}}]')
       FROM field_set WHERE key = 'organisation_details' AND version = 1
       ON CONFLICT DO NOTHING`,
    );
    await page.goto(`/admin/organisations/${id}`);
    await expect(page.getByRole("heading", { name: detail.retired })).toBeVisible();
    await expect(page.getByText("Income band", { exact: true })).toBeVisible();
    await expect(page.getByText("A lot")).toBeVisible();
  });

  test("are paged, each page leading to the next and back", async ({ page, mail, person }) => {
    await enrolledAdmin(page, { person, mail });
    await query(
      database(),
      `INSERT INTO organisation (status, details, details_field_set_version)
       SELECT 'draft', jsonb_build_object('organisation_name', 'Paged ' || n), 1
       FROM generate_series(1, 25) AS n`,
    );
    await page.goto("/admin/organisations");
    const next = page.getByRole("link", { name: words.pager.next });
    await expect(page.getByRole("link", { name: words.pager.previous })).toHaveCount(0);
    await next.click();
    await expect(page).toHaveURL(/\?page=2$/);
    await expect(page.locator("tbody tr").first()).toBeVisible();
    await expect(page.getByRole("link", { name: words.pager.previous })).toBeVisible();
    await page.goto("/admin/organisations?page=9999");
    await expect(page.getByText(words.none)).toBeVisible();
    await page.goto("/admin/organisations?page=nonsense");
    await expect(page.locator("tbody tr").first()).toBeVisible();
  });

  test("have no page for an ID that is none, or names nothing", async ({ page, mail, person }) => {
    await enrolledAdmin(page, { person, mail });
    for (const id of ["nonsense", randomUUID()]) {
      await page.goto(`/admin/organisations/${id}`);
      // Told after the page has begun to be sent, so by its words and not its status.
      await expect(page.getByRole("heading", { name: "[Page not found]" })).toBeVisible();
      await expect(page.getByText(recordCopy.agreement.title)).toHaveCount(0);
    }
  });
});

test.describe("the log of messages", () => {
  test("shows what became of each, and nothing of whom it was for or what it said", async ({
    page,
    mail,
    person,
  }) => {
    await enrolledAdmin(page, { person, mail });
    const event = `browser.${randomUUID().slice(0, 8)}`;
    await query(
      database(),
      `INSERT INTO notification (event_type, recipient_email, role, template_key, data, purpose, status, error)
       VALUES ('${event}', 'private.person@example.test', 'volunteer', 'a.template',
         '{"secret": "never-shown-data"}', 'action', 'failed', '550 no mailbox for private.person@example.test')`,
    );
    await page.goto("/admin/notifications");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(log.title);
    const row = page.getByRole("row", { name: new RegExp(event.replace(".", "\\.")) });
    await expect(row).toContainText(log.statuses.failed);
    await expect(row).toContainText("550 no mailbox");
    const shown = (await page.locator("main").textContent()) ?? "";
    expect(shown).not.toContain("private.person@example.test");
    expect(shown).not.toContain("never-shown-data");
    expect(await violations(page)).toEqual([]);
  });
});

test.describe("what a Host is shown of them", () => {
  test.use({ expected: [/status of 404/] });

  test("is a page that is not there, with nothing of them sent", async ({ page, mail, person }) => {
    await join({ person, mail }, "host_member");
    for (const address of ["/admin/organisations", "/admin/notifications"]) {
      const answer = await page.goto(address);
      expect(answer?.status()).toBe(404);
      const sent = await answer!.text();
      expect(sent).not.toContain(words.title);
      expect(sent).not.toContain(log.title);
    }
  });
});
