// What the account tests share: a caller and a mailbox of each test's own, and
// the steps a person takes.
import { SIGN_IN_CODE, type RegistrationRole, type Role } from "@travelkind/core";
import { randomBytes, randomInt } from "node:crypto";
import type { BrowserContext, Page } from "@playwright/test";
import { accountCopy } from "../../src/features/account/copy";
import { AREAS } from "../../src/features/roles/areas";
import { mailMatching, type CaughtMail } from "../../../../tools/mail-catcher";
import { query } from "../../../../tools/test-database";
import { expect, openMenu, test as base, takenOver } from "./fixtures";

export { accountCopy as copy, AREAS, expect };

const CODE = new RegExp(String.raw`\b\d{${SIGN_IN_CODE.digits}}\b`);
// The worker takes a moment to send.
const PATIENCE = { timeout: 20_000 };

export const newAddress = () => `tk-browser-${randomBytes(6).toString("hex")}@example.test`;

function mailbox() {
  const used: string[] = [];
  const read = new Set<string>();
  const to = (address: string) => mailMatching(`to:"${address}"`);
  // The next message to arrive for the address.
  async function next(address: string) {
    let found: CaughtMail | undefined;
    await expect(async () => {
      found = (await to(address).caught()).find(({ MessageID }) => !read.has(MessageID));
      expect(found).toBeDefined();
    }).toPass(PATIENCE);
    read.add(found!.MessageID);
    return found!;
  }
  return {
    // An address no other test sends to.
    address(address = newAddress()) {
      used.push(address);
      return address;
    },
    // Every address a test used.
    addresses: () => [...used],
    sentTo: async (address: string) => (await to(address).caught()).length,
    next,
    // Its plain text.
    nextText: async (address: string) => (await next(address)).Text,
    // The code in the next message to arrive for the address.
    async nextCode(address: string) {
      const code = CODE.exec(await this.nextText(address))?.[0];
      expect(code).toBeDefined();
      return code!;
    },
    // The code of the next sign-in message, past any other mail sent to the address.
    async nextSignInCode(address: string) {
      let code: string | undefined;
      await expect(async () => {
        code = CODE.exec(await this.nextText(address))?.[0];
        expect(code).toBeDefined();
      }).toPass(PATIENCE);
      return code!;
    },
    async empty() {
      for (const address of used) await to(address).remove();
    },
  };
}

// A code that is not the one given.
const otherThan = (code: string) => `${code.slice(0, -1)}${(Number(code.at(-1)) + 1) % 10}`;

const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const emailField = (page: Page) => field(page, accountCopy.email.label);
export const codeField = (page: Page) => field(page, accountCopy.code.label);
// What a form says is wrong. Next.js has an alert of its own, outside the page.
export const alert = (page: Page) => page.getByRole("main").getByRole("alert");

// The steps, taken on a page of the caller's choosing.
export function steps(page: Page, scripts: boolean) {
  const open = async (path: string) => {
    await page.goto(path);
    if (scripts) await takenOver(page);
  };
  const askToRegister = async (email: string, role: RegistrationRole = "volunteer") => {
    await open("/sign-up");
    const { name, submit } = accountCopy.register.roles[role];
    await page.getByRole("radio", { name }).check();
    await emailField(page).fill(email);
    await button(page, submit).click();
  };
  const askToSignIn = async (email: string) => {
    await open("/sign-in");
    await emailField(page).fill(email);
    await button(page, accountCopy.signIn.submit).click();
  };
  const enter = async (code: string) => {
    await codeField(page).fill(code);
    await button(page, accountCopy.code.submit).click();
  };
  const atCodeEntry = async (email: string) => {
    await expect(page).toHaveURL(/\/enter-code$/);
    await expect(page.getByText(accountCopy.code.sentTo(email))).toBeVisible();
  };
  // Signed in, a person arrives at the start of their area.
  const signedIn = async (role: Role = "volunteer") => {
    const { home, heading } = AREAS[role];
    await expect(page).toHaveURL(new RegExp(`${home}$`));
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  };
  const signOut = async () => {
    await openMenu(page);
    await button(page, accountCopy.signedIn.leave).click();
  };
  // Enters a code that is not the one sent, and sees it refused.
  const missCode = async (code: string) => {
    await enter(otherThan(code));
    await expect(alert(page)).toHaveText(accountCopy.errors.code);
  };
  const signedOut = async () => {
    await expect(emailField(page)).toBeVisible();
    await expect(button(page, accountCopy.signedIn.leave)).toBeHidden();
  };
  return {
    open,
    askToRegister,
    askToSignIn,
    enter,
    missCode,
    atCodeEntry,
    signedIn,
    signOut,
    signedOut,
  };
}

export type Fixtures = {
  mail: ReturnType<typeof mailbox>;
  person: ReturnType<typeof steps>;
  caller: void;
  admins: void;
};

// Every Admin is told of each placement sent, and the stack's database keeps
// what its tests make. An Admin left in it is one more message for each later
// test to wait behind, and a long wait, as they pile up, for a message a test
// needs. So the Admin's role is taken back once a test is over.
const stepDownAdmins = (addresses: ReadonlyArray<string>) =>
  query(
    process.env.E2E_DATABASE_URL!,
    `DELETE FROM user_role WHERE role = 'admin' AND user_id IN
       (SELECT id FROM "user" WHERE email IN (${addresses.map((address) => `'${address}'`).join(", ")}))`,
  );

// Gives a browser an address of its own, as a proxy would tell the app, so that
// no test uses up another's limits.
export async function callFromOwnAddress(context: BrowserContext) {
  const part = () => randomInt(1, 255);
  await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.${part()}.${part()}.${part()}` });
}

export const test = base.extend<Fixtures>({
  // Each test calls from an address of its own.
  caller: [
    async ({ context }, provide) => {
      await callFromOwnAddress(context);
      await provide();
    },
    { auto: true },
  ],
  admins: [
    async ({ mail }, provide) => {
      await provide();
      const used = mail.addresses();
      if (used.length > 0) await stepDownAdmins(used);
    },
    { auto: true },
  ],
  mail: async ({}, provide) => {
    const box = mailbox();
    await provide(box);
    await box.empty();
  },
  person: async ({ page, javaScriptEnabled }, provide) =>
    provide(steps(page, javaScriptEnabled !== false)),
});
