// Whether a version of a form may be published (docs/03 §4).
import { describe, expect, it } from "vitest";
import {
  currentForm,
  publicationOf,
  toForm,
  type Form,
  type FormDefinition,
  type SectionDefinition,
} from "../../src";

type Fields = SectionDefinition["fields"];

const text = (key: string): Fields[number] => ({
  key,
  type: "short_text",
  wording: { label: `[${key}]` },
});

const section = (key: string, ...fields: Fields): SectionDefinition => ({
  key,
  wording: { label: `[${key}]` },
  fields,
});

const version = (number: number, ...sections: FormDefinition["sections"]) =>
  toForm({ key: "application", version: number, sections });

const BOTH = section("about", text("name"), text("old"));
// `old` is retired.
const NAME_ONLY = section("about", text("name"));

const ONE = version(1, BOTH);
const TWO = version(2, NAME_ONLY);

const reasons = (form: Form, published: Form[]) => {
  const publication = publicationOf(form, published);
  return publication.outcome === "refused" ? publication.reasons : publication.outcome;
};

describe("a version that is not published yet", () => {
  it("is published when it is the first", () => {
    expect(publicationOf(ONE, [])).toEqual({ outcome: "publish" });
  });

  it("is published after earlier ones, adding and retiring fields", () => {
    const three = version(3, section("about", text("name"), text("new")), section("more"));
    expect(publicationOf(three, [ONE, TWO])).toEqual({ outcome: "publish" });
  });

  it("may skip numbers", () => {
    expect(reasons(version(9, NAME_ONLY), [ONE])).toBe("publish");
  });

  it("is refused when older than one published", () => {
    expect(reasons(version(2, NAME_ONLY), [ONE, version(3, NAME_ONLY)])).toEqual([
      "application version 2: older than version 3, which is published: raise the version",
    ]);
  });

  it("is refused when a retired field comes back", () => {
    expect(reasons(version(3, BOTH), [ONE, TWO])).toEqual([
      "application version 3: the field old was retired and can't come back: use a new key",
    ]);
  });

  it("tells the latest version from the others, in whatever order they come", () => {
    expect(reasons(version(3, BOTH), [TWO, ONE])).toHaveLength(1);
  });

  it("is refused when a retired section comes back", () => {
    const sections = [section("about"), section("gone")];
    const first = version(1, ...sections);
    const second = version(2, section("about"));
    expect(reasons(version(3, ...sections), [first, second])).toEqual([
      "application version 3: the section gone was retired and can't come back: use a new key",
    ]);
  });

  it("may go on without a field retired before", () => {
    expect(reasons(version(3, NAME_ONLY), [ONE, TWO])).toBe("publish");
  });

  it("may move a field to another section", () => {
    const moved = version(2, section("about"), section("other", text("name"), text("old")));
    expect(reasons(moved, [ONE])).toBe("publish");
  });

  it("may add a field of a type no earlier one had", () => {
    const tick = { ...text("agreed"), type: "tick_box" as const };
    expect(reasons(version(2, section("about", text("name"), tick)), [ONE])).toBe("publish");
  });

  it("may name a section as a field is named", () => {
    expect(reasons(version(3, section("old", text("name"))), [ONE, TWO])).toBe("publish");
  });

  it.each([
    ["the latest version", [ONE]],
    ["an earlier one, which retired it", [ONE, TWO]],
  ])("is refused when a field's type differs from %s", (_, published) => {
    const retyped = version(3, section("about", { ...text("old"), type: "long_text" }));
    expect(reasons(retyped, published)).toContain(
      "application version 3: the field old has changed its type: use a new key",
    );
  });

  it("names everything that is wrong", () => {
    const wrong = version(3, section("about", { ...text("name"), type: "tick_box" }, text("old")));
    expect(reasons(wrong, [ONE, TWO])).toHaveLength(2);
  });
});

describe("a version that is published", () => {
  it("is left as it is", () => {
    expect(publicationOf(ONE, [ONE])).toEqual({ outcome: "published" });
  });

  // The database gives names back in an order of its own.
  it("is the same whatever order its names come in", () => {
    const reordered = <Value extends object>(value: Value) =>
      Object.fromEntries(Object.entries(value).reverse()) as Value;
    const stored = reordered({ ...ONE, sections: ONE.sections.map(reordered) });
    expect(JSON.stringify(stored)).not.toBe(JSON.stringify(ONE));
    expect(publicationOf(ONE, [stored])).toEqual({ outcome: "published" });
  });

  // An earlier build released again, after a rollback.
  it("is left as it is when later ones are published too", () => {
    expect(publicationOf(ONE, [ONE, TWO])).toEqual({ outcome: "published" });
  });

  it.each([
    ["a word", section("about", text("name"), { ...text("old"), wording: { label: "[New]" } })],
    ["the order", section("about", text("old"), text("name"))],
    [
      "what is required",
      section("about", { ...text("name"), requiredFor: "signing" }, text("old")),
    ],
  ])("is refused with another %s", (_, changed) => {
    expect(reasons(version(1, changed), [ONE])).toEqual([
      "application version 1: published already with other content: raise the version",
    ]);
  });
});

describe("a choice a field offered before", () => {
  const picking = (number: number, ...keys: ReadonlyArray<string | [string, "retired"]>) =>
    version(
      number,
      section("about", {
        key: "mode",
        type: "choice",
        wording: { label: "[Mode]" },
        options: keys.map((given) => {
          const [key, retired] = [given].flat();
          return { key, label: `[${key}]`, retired: retired === "retired" };
        }),
      }),
    );
  const first = picking(1, "near", "far");

  it("may be retired, and others added", () => {
    expect(reasons(picking(2, "near", ["far", "retired"], "new"), [first])).toBe("publish");
  });

  it("may not be dropped, even versions later", () => {
    const refusal =
      "application version 3: the field mode has dropped the choice far: mark it retired instead";
    expect(reasons(picking(3, "near"), [first])).toEqual([refusal]);
    // Whatever the latest version holds: an older one's answers are kept too.
    expect(reasons(picking(3, "near"), [first, picking(2, "near")])).toEqual([refusal]);
  });
});

describe("the app's own forms", () => {
  it.each(["organisation_details", "placement"] as const)(
    "%s can be published to a database that has none",
    (key) => {
      expect(publicationOf(currentForm(key), [])).toEqual({ outcome: "publish" });
    },
  );
});
