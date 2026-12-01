// What an organisation can be, and what moves it (docs/03 §1).
import { describe, expect, it } from "vitest";
import { ORGANISATION_STATUSES, statusFor, type Form } from "../../src";
import { COMPLETE, FORM } from "./memory";

// The next version, which requires one more field before signing.
const [first, second] = FORM.sections;
const fields = first.fields.map((field) =>
  field.key === "site" ? { ...field, requiredFor: "signing" as const } : field,
);
const NEWLY_REQUIRED: Form = {
  ...FORM,
  version: FORM.version + 1,
  sections: [{ ...first, fields }, second],
};

describe("the status of an organisation", () => {
  it("lists the three there are", () => {
    expect(ORGANISATION_STATUSES).toEqual(["draft", "ready_to_sign", "active"]);
  });

  it("starts as a draft", () => {
    expect(statusFor(FORM, {})).toBe("draft");
  });

  it.each([undefined, "draft", "ready_to_sign"] as const)(
    "is ready to sign once everything signing requires is answered: from %s",
    (from) => {
      expect(statusFor(FORM, COMPLETE, from)).toBe("ready_to_sign");
    },
  );

  it.each(Object.keys(COMPLETE))("goes back to a draft without %s", (missing) => {
    const answers = Object.fromEntries(Object.entries(COMPLETE).filter(([key]) => key !== missing));
    expect(statusFor(FORM, answers, "ready_to_sign")).toBe("draft");
  });

  it("is a draft with an answer its field refuses, required or not", () => {
    expect(statusFor(FORM, { ...COMPLETE, site: "no address" }, "ready_to_sign")).toBe("draft");
  });

  it("doesn't wait for what only a first placement requires", () => {
    // `plan` is unanswered.
    expect(statusFor(FORM, COMPLETE)).toBe("ready_to_sign");
  });

  it("is a draft again when a newly required field is unanswered", () => {
    expect(statusFor(NEWLY_REQUIRED, COMPLETE, "ready_to_sign")).toBe("draft");
  });

  it.each([
    ["nothing answered", FORM, {}],
    ["a newly required field unanswered", NEWLY_REQUIRED, COMPLETE],
  ])("stays active once active, with %s", (_, form, answers) => {
    expect(statusFor(form, answers, "active")).toBe("active");
  });
});
