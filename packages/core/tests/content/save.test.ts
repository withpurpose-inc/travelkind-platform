// What a form sent by a browser changes in the saved answers (docs/03 §4).
import { describe, expect, it } from "vitest";
import { saveRecordSections, saveSections, type Answers, type Submission } from "../../src";
import { form } from "./made-up-form";

const SAVED: Answers = {
  name: "A name",
  site: "https://example.org",
  agreed: true,
  plan: "A plan",
  retired: "An old answer",
};

function save(
  sent: Partial<Submission> & Pick<Submission, "entries">,
  { answers = SAVED, active = false } = {},
) {
  const holds = active ? ("signing" as const) : undefined;
  return saveSections(form, { answers, holds }, { version: 3, sections: ["first"], ...sent });
}

const AS_SENT = { name: "A name", site: "https://example.org", agreed: "on" };

describe("saving sections of a form", () => {
  it("takes what was sent for each field of a saved section", () => {
    const entries = { name: "  Another name ", site: "https://other.example.org", agreed: "on" };
    expect(save({ entries })).toEqual({
      outcome: "saved",
      answers: { ...SAVED, name: "Another name", site: "https://other.example.org" },
    });
  });

  it("empties a field that sent nothing, as a box that is not ticked does", () => {
    expect(save({ entries: { name: "A name", site: "  " } })).toEqual({
      outcome: "saved",
      answers: { name: "A name", plan: "A plan", retired: "An old answer" },
    });
  });

  it("leaves the other sections as they were, whatever was sent for them", () => {
    const entries = { ...AS_SENT, plan: "Changed", constructor: "Added" };
    expect(save({ entries })).toEqual({ outcome: "saved", answers: SAVED });
  });

  it("saves each section named", () => {
    const entries = { ...AS_SENT, plan: "Changed", constructor: "A builder" };
    expect(save({ sections: ["first", "second"], entries })).toEqual({
      outcome: "saved",
      answers: { ...SAVED, plan: "Changed", constructor: "A builder" },
    });
  });

  it("saves nothing under a name the form does not ask", () => {
    const entries = { ...AS_SENT, retired: "Overwritten", invented: "Stored?" };
    expect(save({ entries })).toEqual({ outcome: "saved", answers: SAVED });
  });

  it("changes nothing for a section the form does not have", () => {
    expect(save({ sections: ["invented"], entries: {} })).toEqual({
      outcome: "saved",
      answers: SAVED,
    });
  });

  it("starts from no answers", () => {
    expect(save({ entries: { name: "A name" } }, { answers: {} })).toEqual({
      outcome: "saved",
      answers: { name: "A name" },
    });
  });

  it("leaves what it was given untouched", () => {
    const answers = { ...SAVED };
    save({ entries: {} }, { answers });
    expect(answers).toEqual(SAVED);
  });
});

describe("a form sent from another version", () => {
  it.each([2, 4, Number.NaN])("is not saved: version %d", (version) => {
    expect(save({ version, entries: AS_SENT })).toEqual({ outcome: "other_version" });
  });
});

describe("an answer its type refuses", () => {
  it("stops the whole save, and each is named", () => {
    const entries = { name: "a\u0000", site: "nowhere", agreed: "on", constructor: "x\ny" };
    expect(save({ sections: ["first", "second"], entries })).toEqual({
      outcome: "refused",
      findings: [
        { key: "name", problem: "unreadable_characters" },
        { key: "site", problem: "not_a_web_address" },
        { key: "constructor", problem: "not_one_line" },
      ],
    });
  });
});

describe("a draft", () => {
  it("may leave required fields blank", () => {
    expect(save({ entries: {} }).outcome).toBe("saved");
  });
});

describe("an active organisation", () => {
  const active = true;

  it("can't empty an answer that signing requires", () => {
    expect(save({ entries: { site: "https://example.org" } }, { active })).toEqual({
      outcome: "refused",
      findings: [
        { key: "name", problem: "required" },
        { key: "agreed", problem: "required" },
      ],
    });
  });

  it("can change one", () => {
    const entries = { ...AS_SENT, name: "A new name" };
    expect(save({ entries }, { active })).toMatchObject({ outcome: "saved" });
  });

  it("can empty an answer that signing does not require", () => {
    const entries = { name: "A name", agreed: "on" };
    const sections = ["first", "second"];
    expect(save({ sections, entries }, { active })).toEqual({
      outcome: "saved",
      answers: { name: "A name", agreed: true, retired: "An old answer" },
    });
  });

  // A field made required since it signed: it is asked for it, not held up.
  it("can save a section without a required answer it never gave", () => {
    const answers = { name: "A name" };
    expect(save({ entries: { name: "A name" } }, { answers, active })).toEqual({
      outcome: "saved",
      answers,
    });
  });
});

describe("saving into a record that has a version", () => {
  const record = { answers: SAVED, version: 4 };
  const send = (recordVersion: number | undefined, version = 3) =>
    saveRecordSections(form, record, {
      version,
      recordVersion,
      sections: ["first"],
      entries: AS_SENT,
    });

  it("saves what was filled in on the version there is", () => {
    expect(send(4)).toEqual({ outcome: "saved", answers: SAVED });
  });

  it.each([3, 5, undefined])("is stale when filled in on version %s", (read) => {
    expect(send(read)).toEqual({ outcome: "stale" });
  });

  it("says the form is newer before it says the record is", () => {
    expect(send(3, 2)).toEqual({ outcome: "other_version" });
  });
});
