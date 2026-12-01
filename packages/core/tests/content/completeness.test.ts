// Whether a form is filled in well enough for a stage (docs/03 §4).
import { describe, expect, it } from "vitest";
import { findingsFor, type Answers } from "../../src";
import { form } from "./made-up-form";

const SIGNING = { name: "A name", agreed: true, constructor: "A builder" };

const at = (answers: Answers) => findingsFor(form, answers, "signing");

describe("a form filled in for signing", () => {
  it("is complete with every field required for it answered", () => {
    expect(at(SIGNING)).toEqual([]);
  });

  it("names each required field without an answer", () => {
    expect(at({})).toEqual([
      { key: "name", problem: "required" },
      { key: "agreed", problem: "required" },
      { key: "constructor", problem: "required" },
    ]);
  });

  it("names an answer its type refuses, of a field required or not", () => {
    expect(at({ ...SIGNING, agreed: "yes", site: "nowhere", plan: "x\u0000" })).toEqual([
      { key: "site", problem: "not_a_web_address" },
      { key: "agreed", problem: "wrong_kind" },
      { key: "plan", problem: "unreadable_characters" },
    ]);
  });

  it("takes no notice of answers to fields no longer asked", () => {
    expect(at({ ...SIGNING, retired: false })).toEqual([]);
  });
});

describe("a form filled in for another stage", () => {
  it("requires what that stage requires, and nothing else", () => {
    expect(findingsFor(form, {}, "first_placement_submission")).toEqual([
      { key: "plan", problem: "required" },
    ]);
    expect(findingsFor(form, { plan: "A plan" }, "first_placement_submission")).toEqual([]);
  });
});
