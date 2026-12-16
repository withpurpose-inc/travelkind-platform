// What a visitor finds, through the services as the app has them (docs/03 §2).
import { criteriaOf, offeredIn } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { publishContent } from "../../src/config/publish-content";
import {
  admin,
  app,
  form,
  host,
  rows,
  sent,
  services,
  shown,
  submitted,
  useServices,
} from "./placements-fixture";

useServices();

const approved = { message: "", note: "" };

const titles = async (raw: Parameters<typeof criteriaOf>[0]) =>
  (await services.placements.discover.search(criteriaOf(raw, offeredIn(form)), form)).items.map(
    ({ answers }) => answers.title,
  );

async function published(title: string) {
  const id = await submitted(title);
  await services.placements.review.approveAndPublish(admin, await shown(id), approved);
  return id;
}

describe("finding a placement", () => {
  it("is possible once it is published, by its words and by its filters, and not before", async () => {
    const id = await submitted("Digital records");
    expect(await titles({})).toEqual([]);
    await services.placements.review.approveAndPublish(admin, await shown(id), approved);
    expect(await titles({})).toEqual(["Digital records"]);
    expect(await titles({ q: "record" })).toEqual(["Digital records"]);
    expect(await titles({ q: "gardening" })).toEqual([]);
  });

  it("follows what a revision that is approved says, and not what is awaiting approval", async () => {
    const id = await published("Old words");
    await services.placements.startRevision(host, await shown(id));
    await services.placements.save(host, await shown(id), sent({ title: "Revised words" }));
    await services.placements.submit(host, await shown(id));
    expect(await titles({ q: "old" })).toEqual(["Old words"]);
    expect(await titles({ q: "revised" })).toEqual([]);
    await services.placements.review.approveAndPublish(admin, await shown(id), approved);
    expect(await titles({ q: "old" })).toEqual([]);
    expect(await titles({ q: "revised" })).toEqual(["Revised words"]);
  });

  it("stops once it is taken down", async () => {
    const id = await published("Short-lived");
    await services.placements.review.archive(admin, await shown(id));
    expect(await titles({})).toEqual([]);
  });

  it("is made possible again by the release step, for what was published before listings", async () => {
    await published("Published long ago");
    await rows("DELETE FROM placement_listing");
    expect(await titles({})).toEqual([]);
    await expect(publishContent(app.url)).resolves.toMatchObject({ listed: 1 });
    expect(await titles({ q: "long ago" })).toEqual(["Published long ago"]);
  });
});
