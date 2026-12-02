// The page for organisations that might host: where it leads (docs/06).
import { siteCopy } from "../../src/features/site/copy";
import { copy, expect, test } from "./account";
import { visit } from "./fixtures";

const { hosts } = siteCopy;

test("leads to Host sign-up with the Host role chosen, however it is reached", async ({ page }) => {
  await visit(page, "/for-hosts");
  await page.getByRole("link", { name: hosts.create }).click();
  await expect(page).toHaveURL(/\/sign-up\?role=host$/);
  await expect(
    page.getByRole("radio", { name: copy.register.roles.host_member.name }),
  ).toBeChecked();
});

test("leads to signing in, and back to the home page", async ({ page }) => {
  await visit(page, "/for-hosts");
  await page.getByRole("link", { name: hosts.signIn }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await visit(page, "/for-hosts");
  await page.getByRole("link", { name: hosts.back }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("says nothing of a fee, and keeps its unsupplied wording marked", async ({ page }) => {
  await visit(page, "/for-hosts");
  const shown = (await page.locator("main").textContent())?.toLowerCase() ?? "";
  expect(shown).not.toMatch(/\bfee/);
  await expect(page.locator("main").getByText(hosts.placeholder)).toBeVisible();
});
