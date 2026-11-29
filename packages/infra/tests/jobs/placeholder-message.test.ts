// The stand-in words are marked as such, and safe in HTML.
import type { Notification } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { placeholderMessage } from "../../src/jobs/placeholder-message";

const render = (templateKey: string) =>
  placeholderMessage({
    id: "n1",
    version: 1,
    status: "queued",
    recipientEmail: "a@example.test",
    templateKey,
    data: { name: "never shown" },
  } satisfies Notification);

describe("placeholder words", () => {
  it("say they are a placeholder, and for which message", async () => {
    const words = '[Placeholder: TravelKind to supply the words of "application.submitted"]';
    await expect(render("application.submitted")).resolves.toEqual({
      subject: words,
      text: words,
      html: `<p>${words.replaceAll('"', "&quot;")}</p>`,
    });
  });

  it("are escaped in HTML", async () => {
    const { html, text } = await render('<a href="x">&</a>');
    expect(html).toContain("&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
    expect(html).not.toContain("<a ");
    expect(text).toContain('<a href="x">&</a>');
  });
});
