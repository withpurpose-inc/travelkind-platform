// Who is told of what is decided of a placement, and what the public may read of
// one that is published (docs/05).
import { describe, expect, it, vi } from "vitest";
import {
  SAID,
  admin,
  create,
  current,
  form,
  host,
  rows,
  sent,
  services,
  shown,
  submitted,
  useServices,
  whereRequestsRunJobs,
} from "./placements-fixture";

useServices();

const links = { host_member: "https://app.test/host", admin: "https://app.test/admin" };

const stateOf = (event: string) =>
  rows(`SELECT DISTINCT status FROM notification WHERE event_type = '${event}'`);

const sentSoon = (event: string) =>
  vi.waitFor(async () => expect(await stateOf(event)).toEqual([{ status: "sent" }]), {
    timeout: 20_000,
  });

describe("what is said of a placement", () => {
  it("tells the Host and the Admin of a submission, with the sending jobs", async () => {
    const { id } = await create();
    await services.placements.save(host, await shown(id), sent());
    await services.placements.submit(host, await shown(id), links);
    await expect(
      rows(
        `SELECT recipient_email, role, purpose, data->>'link' AS link FROM notification
         WHERE event_type = 'placement.submitted' ORDER BY recipient_email`,
      ),
    ).resolves.toEqual([
      {
        recipient_email: "admin@example.test",
        role: "admin",
        purpose: "action",
        link: links.admin,
      },
      {
        recipient_email: "host@example.test",
        role: "host_member",
        purpose: "information",
        link: links.host_member,
      },
    ]);
  });

  it("tells the Host who submitted it, when changes are asked for, and no one of other decisions", async () => {
    const { id } = await create();
    await services.placements.save(host, await shown(id), sent());
    await services.placements.submit(host, await shown(id));
    const told = () =>
      rows(
        `SELECT recipient_email, purpose, data->>'link' AS link FROM notification
         WHERE event_type = 'placement.changes_requested'`,
      );
    const link = () => "https://app.test/p";
    await services.placements.review.saveNote(admin, await shown(id), SAID, link);
    expect(await told()).toEqual([]);
    await services.placements.review.requestChanges(admin, await shown(id), SAID, link);
    expect(await told()).toEqual([
      { recipient_email: "host@example.test", purpose: "action", link: "https://app.test/p" },
    ]);
  });

  it("shows the public only what was approved of a published placement, and tells the Host", async () => {
    const id = await submitted("Public title");
    await services.placements.review.approveAndPublish(
      admin,
      await shown(id),
      { message: "", note: "[Private]" },
      ({ slug }) => `https://app.test/placements/${slug}`,
    );
    const { slug } = (await current(id)).placement;
    const found = await services.placements.published(slug!, form);
    expect(found).toMatchObject({
      slug,
      answers: { title: "Public title" },
      host: "Made-up Trust",
    });
    expect(found?.publishedAt).toBeInstanceOf(Date);
    expect(JSON.stringify(found)).not.toContain("[Private]");
    await expect(
      rows(
        `SELECT purpose, data->>'link' AS link FROM notification WHERE event_type = 'placement.published'`,
      ),
    ).resolves.toEqual([{ purpose: "information", link: `https://app.test/placements/${slug}` }]);
    await services.placements.review.archive(admin, await shown(id));
    await expect(services.placements.published(slug!, form)).resolves.toBeUndefined();
    await expect(services.placements.published("none-1", form)).resolves.toBeUndefined();
  });

  it("is sent at once after a submission, where requests run the jobs", async () => {
    const { id } = await create();
    await services.placements.save(host, await shown(id), sent());
    await whereRequestsRunJobs(async ({ placements }) => {
      await placements.submit(host, await shown(id), links);
      await sentSoon("placement.submitted");
    });
  });

  it("is sent at once after changes are asked for, where requests run the jobs", async () => {
    const id = await submitted();
    await whereRequestsRunJobs(async ({ placements }) => {
      await placements.review.requestChanges(admin, await shown(id), SAID, () => "https://x.test");
      await sentSoon("placement.changes_requested");
    });
  });
});
