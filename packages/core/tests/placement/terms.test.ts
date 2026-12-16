// A placement is answered with the terms Admin keeps as they are at the time.
import { describe, expect, it } from "vitest";
import { joinEntries } from "../../src";
import { term } from "../taxonomy/memory";
import { HOST, placements } from "./memory";

const answered = (app: ReturnType<typeof placements>, id: string, ...areas: string[]) =>
  app.develop.save(
    HOST,
    app.shown(id),
    app.sent({ title: "A title", expertise: joinEntries(areas) }),
  );

describe("saving a placement's expertise", () => {
  it("keeps the terms chosen, when they are offered now", async () => {
    const app = placements();
    app.terms.rows.set("00000000-0000-4000-8000-000000000001", term());
    app.terms.rows.set(
      "00000000-0000-4000-8000-000000000002",
      term({ id: "00000000-0000-4000-8000-000000000002", key: "teaching", label: "Teaching" }),
    );
    const id = await app.drafted();
    const result = await answered(app, id, "health", "teaching");
    expect(result).toMatchObject({
      outcome: "saved",
      placement: { answers: { expertise: ["health", "teaching"] } },
    });
  });

  it("refuses a term that does not exist, or no longer is offered, and saves nothing", async () => {
    const app = placements();
    app.terms.rows.set("00000000-0000-4000-8000-000000000001", term({ retired: true }));
    const id = await app.drafted();
    const before = app.current(id);
    for (const key of ["health", "made_up"]) {
      await expect(answered(app, id, key)).resolves.toMatchObject({
        outcome: "refused",
        findings: [{ key: "expertise", problem: "not_a_choice" }],
      });
    }
    expect(app.current(id)).toEqual(before);
  });

  it("takes a term added after the form was last shown", async () => {
    const app = placements();
    const id = await app.drafted();
    await expect(answered(app, id, "health")).resolves.toMatchObject({ outcome: "refused" });
    app.terms.rows.set("00000000-0000-4000-8000-000000000001", term());
    await expect(answered(app, id, "health")).resolves.toMatchObject({ outcome: "saved" });
  });
});

describe("submitting a placement", () => {
  it("goes through with the terms that are offered", async () => {
    const app = placements();
    app.terms.rows.set("00000000-0000-4000-8000-000000000001", term());
    const id = await app.drafted();
    await answered(app, id, "health");
    await expect(app.develop.submit(HOST, app.shown(id))).resolves.toMatchObject({
      outcome: "submitted",
      placement: { status: "submitted" },
    });
    expect(app.submitted[0].answers.expertise).toEqual(["health"]);
  });
});

describe("submitting a placement whose term has since been retired", () => {
  it("is held back until the answer is changed, and then goes through", async () => {
    const app = placements();
    app.terms.rows.set("00000000-0000-4000-8000-000000000001", term());
    const id = await app.drafted();
    await answered(app, id, "health");
    app.terms.rows.set("00000000-0000-4000-8000-000000000001", term({ retired: true }));
    const held = await app.develop.submit(HOST, app.shown(id));
    expect(held).toMatchObject({
      outcome: "incomplete",
      findings: [{ key: "expertise", problem: "not_a_choice" }],
    });
    expect(app.current(id).status).toBe("draft");
    await answered(app, id);
    await expect(app.develop.submit(HOST, app.shown(id))).resolves.toMatchObject({
      outcome: "submitted",
    });
  });
});
