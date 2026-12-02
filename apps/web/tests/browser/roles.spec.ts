// The role areas: who is let into each, where a sign-in leads, and the way
// between a person's areas (docs/04).
import type { Page } from "@playwright/test";
import type { Role } from "@travelkind/core";
import { query } from "../../../../tools/test-database";
import { AREAS, copy, expect, test, type Fixtures } from "./account";
import { heading, headerLink, openMenu, shown, violations } from "./fixtures";

const NOT_FOUND = "[Page not found]";

type Visitor = Pick<Fixtures, "person" | "mail">;

// Nothing an area says, its title included, is in what was sent.
function expectNothingOfAnArea(sent: string, areas = Object.values(AREAS)) {
  for (const { title, eyebrow } of areas) {
    expect(sent).not.toContain(title);
    expect(sent).not.toContain(eyebrow);
  }
}

// Registers a new person and signs them in.
async function join({ person, mail }: Visitor, role: "volunteer" | "host_member" = "volunteer") {
  const email = mail.address();
  await person.askToRegister(email, role);
  await person.enter(await mail.nextCode(email));
  await person.signedIn(role);
  return email;
}

// Gives a role that no page gives yet, and signs the person in again.
async function grant({ person, mail }: Visitor, email: string, role: Role) {
  await query(
    process.env.E2E_DATABASE_URL!,
    `INSERT INTO user_role (user_id, role) SELECT id, '${role}' FROM "user" WHERE email = '${email}'`,
  );
  await person.signOut();
  await person.signedOut();
  await person.askToSignIn(email);
  await person.enter(await mail.nextCode(email));
}

// Signs a new Volunteer in again, from a link to the sign-in page that names the
// page to come back to.
async function signInFromLink(page: Page, { person, mail }: Visitor, next: string) {
  const email = await join({ person, mail });
  await person.signOut();
  await person.signedOut();
  await person.open(`/sign-in?next=${encodeURIComponent(next)}`);
  await page.getByRole("textbox", { name: copy.email.label, exact: true }).fill(email);
  await page.getByRole("button", { name: copy.signIn.submit }).click();
  await person.enter(await mail.nextCode(email));
}

const links = (page: Page) => shown(page, "header").locator("nav a");

test.describe("someone not signed in", () => {
  for (const scripts of [true, false]) {
    test.describe(`with scripts ${scripts ? "on" : "off"}`, () => {
      test.use({ javaScriptEnabled: scripts });

      for (const { home } of Object.values(AREAS)) {
        test(`is sent from ${home} to sign in, and told nothing of it`, async ({ page }) => {
          const redirects: (string | undefined)[] = [];
          page.on("response", (response) => {
            if (response.status() === 307) redirects.push(response.headers()["cache-control"]);
          });
          const answer = await page.goto(`${home}?from=mail`);
          expect(redirects).toEqual(["private, no-store"]);
          const back = new URLSearchParams({ next: `${home}?from=mail` }).toString();
          await expect(page).toHaveURL(new RegExp(`/sign-in\\?${back}$`));
          await expect(page.getByRole("textbox", { name: copy.email.label })).toBeVisible();
          expectNothingOfAnArea(await answer!.text());
        });
      }
    });
  }

  test("goes back to the page they asked for once signed in", async ({ page, mail, person }) => {
    const email = await join({ person, mail });
    // With a second role they would otherwise arrive in its area.
    await grant({ person, mail }, email, "host_member");
    await person.signedIn("host_member");
    await person.signOut();
    await person.signedOut();
    await person.open("/volunteer?from=mail");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fvolunteer%3Ffrom%3Dmail$/);
    await page.getByRole("textbox", { name: copy.email.label, exact: true }).fill(email);
    await page.getByRole("button", { name: copy.signIn.submit }).click();
    await person.enter(await mail.nextCode(email));
    await expect(page).toHaveURL(/\/volunteer\?from=mail$/);
    await expect(heading(page)).toHaveText(AREAS.volunteer.title);
  });

  test("signs in all the same from an address too long to remember", async ({
    page,
    mail,
    person,
  }) => {
    // Its page to come back to takes several times its length in a cookie, more
    // than a browser holds.
    await signInFromLink(page, { person, mail }, `/volunteer?${"&".repeat(1000)}`);
    await person.signedIn();
  });

  test("is not sent to another site afterwards", async ({ page, mail, person }) => {
    await signInFromLink(page, { person, mail }, "//elsewhere.example.test/volunteer");
    await person.signedIn();
  });
});

for (const scripts of [true, false]) {
  test.describe(`with scripts ${scripts ? "on" : "off"}, another role's area`, () => {
    // The browser tells of an answer that says there is no such page.
    test.use({ javaScriptEnabled: scripts, expected: [/status of 404/] });

    for (const role of ["volunteer", "host_member"] as const) {
      test(`is no page to a ${role}, and nothing of it is sent`, async ({ page, mail, person }) => {
        await join({ person, mail }, role);
        for (const other of Object.values(AREAS)) {
          if (other.home === AREAS[role].home) continue;
          const answer = await page.goto(other.home);
          expect(answer?.status()).toBe(404);
          // Kept by nobody: another visitor may be let in at the same address.
          expect(answer?.headers()["cache-control"]).toBe("private, no-store");
          await expect(page.getByRole("heading", { name: NOT_FOUND })).toBeVisible();
          expectNothingOfAnArea(await answer!.text(), [other]);
        }
      });
    }
  });
}

test("someone with one role is offered no switcher", async ({ page, mail, person }) => {
  await join({ person, mail });
  await openMenu(page);
  await expect(links(page)).toHaveText(["Public homepage"]);
  expect(await violations(page)).toEqual([]);
});

test("someone with two roles arrives at the first and can switch", async ({
  page,
  mail,
  person,
}) => {
  const email = await join({ person, mail });
  await grant({ person, mail }, email, "host_member");
  await person.signedIn("host_member");
  await openMenu(page);
  await expect(links(page)).toHaveText(["Public homepage", "Volunteer", "Host"]);
  await expect(headerLink(page, "Host")).toHaveAttribute("aria-current", "page");
  expect(await violations(page)).toEqual([]);
  await headerLink(page, "Volunteer").click();
  await person.signedIn("volunteer");
  await openMenu(page);
  await expect(headerLink(page, "Volunteer")).toHaveAttribute("aria-current", "page");
});

// Once signed out, a page loaded ahead is turned away, and the browser reports
// the answer it got. So the links to the areas are not loaded ahead. (For the
// switcher in an area that is shown by "goes back to the page they asked for",
// which fails on any such answer, though not each time.)
test("the links to the areas on the account's pages are not loaded ahead", async ({
  page,
  mail,
  person,
}) => {
  const ahead: string[] = [];
  page.on("request", (request) => {
    if ("next-router-prefetch" in request.headers()) ahead.push(new URL(request.url()).pathname);
  });
  await join({ person, mail });
  await person.open("/sign-in");
  await page.waitForLoadState("networkidle");
  const areas = Object.values(AREAS).map(({ home }) => home);
  expect(ahead.filter((path) => areas.includes(path))).toEqual([]);
});

test("an Admin with no second step may only set it up", async ({ page, mail, person }) => {
  const email = await join({ person, mail });
  await grant({ person, mail }, email, "admin");
  await expect(page).toHaveURL(/\/second-step$/);
  for (const { home } of Object.values(AREAS)) {
    await page.goto(home);
    await expect(page).toHaveURL(/\/second-step$/);
  }
});
