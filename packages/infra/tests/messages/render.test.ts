// How a message's words are made from its template's content (docs/05).
import { emailBlockKeys, type ContentBlock, type Notification } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { createFakeTransaction } from "../../src/adapters/transaction/fake";
import { createMessageRenderer } from "../../src/messages/render";

type Wording = Readonly<Record<string, string>>;

// A template's two blocks, with other words where a test gives them.
function wording(template: string, changes: Partial<Record<"subject" | "body", string>> = {}) {
  const keys = emailBlockKeys(template);
  const { subject = "A subject", body = "The first paragraph." } = changes;
  return { [keys.subject]: subject, [keys.body]: body } satisfies Wording;
}

function render(templateKey: string, blocks: Wording, data: Notification["data"] = {}) {
  const renderer = createMessageRenderer({
    transaction: createFakeTransaction(),
    content: {
      find: async (_context, key): Promise<ContentBlock | undefined> =>
        key in blocks ? { id: key, version: 1, key, body: blocks[key] } : undefined,
    },
  });
  return renderer({
    id: "n1",
    version: 1,
    status: "queued",
    recipientEmail: "person@example.test",
    templateKey,
    data,
  });
}

const PLAIN = "system.test_email";
const CODE = "account.code_requested";
const LINK = "host.activated";
const ADDRESS = "https://app.example.test/host/agreement?organisation=1&version=2";

// Whatever is not a tag: what a reader of the HTML would see.
const seen = (html: string) => html.replace(/<[^>]*>/g, "");

describe("a message", () => {
  it("takes its subject and body from the template's content", async () => {
    const blocks = wording(PLAIN, { body: "Words Admin wrote." });
    const { subject, html, text } = await render(PLAIN, blocks);
    expect(subject).toBe("A subject");
    expect(html).toContain("<title>A subject</title>");
    expect(html).toMatch(/<p [^>]*>Words Admin wrote\.<\/p>/);
    expect(text).toContain("Words Admin wrote.");
    expect(text).not.toMatch(/<[a-z]/);
  });

  it("keeps paragraphs apart, and the lines within one", async () => {
    const body = "First line\nsecond line\n\n \nAnother paragraph\n\n";
    const { html, text } = await render(PLAIN, wording(PLAIN, { body }));
    expect(html.match(/<p /g)).toHaveLength(2);
    expect(html).toMatch(/<p [^>]*>First line(<!-- -->)?<br\/>(<!-- -->)?second line<\/p>/);
    expect(text).toMatch(/First line\nsecond line\n\nAnother paragraph/);
  });

  it("writes markup in the words as text, never as markup", async () => {
    const markup = '<a href="https://elsewhere.test">here</a> & <script>alert(1)</script>';
    const blocks = wording(PLAIN, { subject: markup, body: markup });
    const { html, text } = await render(PLAIN, blocks);
    expect(html).not.toMatch(/<script|<a /);
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(text).toContain("<script>alert(1)</script>");
  });

  it("puts a subject written over several lines on one", async () => {
    const subject = "  A subject\r\nBcc: someone@elsewhere.test\n ";
    const blocks = wording(PLAIN, { subject });
    await expect(render(PLAIN, blocks)).resolves.toMatchObject({
      subject: "A subject Bcc: someone@elsewhere.test",
    });
  });

  it.each(["subject", "body"])("fails when its %s is missing", async (part) => {
    const blocks = Object.fromEntries(
      Object.entries(wording(PLAIN)).filter(([key]) => !key.endsWith(part)),
    );
    await expect(render(PLAIN, blocks)).rejects.toThrow(
      'There is no wording for the message "system.test_email"',
    );
  });

  it("fails when its subject is blank", async () => {
    const blocks = wording(PLAIN, { subject: " \n " });
    await expect(render(PLAIN, blocks)).rejects.toThrow("There is no wording");
  });

  it("shows nothing its template does not carry", async () => {
    const data = { code: "481516", link: ADDRESS, note: "private" };
    const { html, text } = await render(PLAIN, wording(PLAIN), data);
    for (const value of Object.values(data)) expect(seen(html) + text).not.toContain(value);
  });
});

describe("every message", () => {
  it("bears the name, asks for nothing from elsewhere and keeps its colours", async () => {
    const { html, text } = await render(CODE, wording(CODE), { code: "481516" });
    expect(seen(html)).toContain("TRAVELKIND");
    // Nothing fetched: no server learns that the message was opened.
    expect(html).not.toMatch(/<img|<link|url\(|@import|\ssrc=/);
    expect(html).toContain('<meta name="color-scheme" content="light"/>');
    // The tables only lay out, and are not read as tables.
    expect(html.match(/<table/g)).toEqual(html.match(/role="presentation"/g)?.map(() => "<table"));
    expect(text).toContain("481516");
  });
});

describe("a message that carries a code", () => {
  it("shows it after the words, in both parts", async () => {
    const { html, text } = await render(CODE, wording(CODE), { code: "481516", link: ADDRESS });
    expect(seen(html)).toMatch(/The first paragraph\.481516/);
    expect(text).toMatch(/The first paragraph\.\n\n481516/);
    expect(text.match(/481516/g)).toHaveLength(1);
    expect(html + text).not.toContain("example.test/host");
  });

  it.each<Notification["data"]>([{}, { code: "" }])("fails without one: %j", async (data) => {
    await expect(render(CODE, wording(CODE), data)).rejects.toThrow(
      'The message "account.code_requested" has no code to carry',
    );
  });
});

describe("a message that carries a link", () => {
  it("leads there by a button, and shows the address itself", async () => {
    const { html, text } = await render(LINK, wording(LINK), { link: ADDRESS });
    const escaped = ADDRESS.replace("&", "&amp;");
    const links = [...html.matchAll(/<a [^>]*?href="([^"]*)"[^>]*>(.*?)<\/a>/g)];
    expect(links.map(([, href]) => href)).toEqual([escaped, escaped]);
    expect(links.map(([, , words]) => words)).toEqual(["[Open TravelKind]", escaped]);
    expect(text.split(ADDRESS)).toHaveLength(2);
    expect(text).not.toContain("[Open TravelKind]");
  });

  it.each<Notification["data"]>([
    {},
    { link: "/host/agreement" },
    { link: "javascript:alert(1)" },
    { link: "data:text/html,x" },
    { code: "481516" },
  ])("fails without a web address: %j", async (data) => {
    await expect(render(LINK, wording(LINK), data)).rejects.toThrow("has no link to carry");
  });
});

const APPLICATION = "application.not_selected";
const SENT = { link: ADDRESS, reference: "APP-007" };

describe("a message about a record", () => {
  it("gives the number it is known by, and what was written to the person, apart and in order", async () => {
    const message = "First thought\nsame paragraph\n\nSecond thought";
    const { html, text } = await render(APPLICATION, wording(APPLICATION), { ...SENT, message });
    expect(text).toContain("First thought\nsame paragraph\n\nSecond thought");
    expect(text).toContain("[Reference]: APP-007");
    const body = text.indexOf("The first paragraph.");
    expect(body).toBeLessThan(text.indexOf("First thought"));
    expect(text.indexOf("Second thought")).toBeLessThan(text.indexOf("APP-007"));
    expect(html.match(/border-left:4px/g)).toHaveLength(1);
  });

  it("writes out what someone typed as text, never as markup", async () => {
    const message = '<a href="https://evil.example">here</a>';
    const { html } = await render(APPLICATION, wording(APPLICATION), { ...SENT, message });
    expect(html).not.toContain('href="https://evil.example"');
    expect(seen(html)).toContain("&lt;a href=");
  });

  it("has neither where there is none", async () => {
    const { html, text } = await render(APPLICATION, wording(APPLICATION), { link: ADDRESS });
    expect(text).not.toContain("[Reference]");
    expect(html).not.toContain("border-left:4px");
  });
});
