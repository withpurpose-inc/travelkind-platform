// What the shared helpers of the form definitions make, which every form that
// uses them relies on.
import { describe, expect, it } from "vitest";
import { fieldsFor, section } from "../../src/content/field-sets/builders";

const { optional, needed, locked } = fieldsFor("admin_only", "signing");

describe("the form definition helpers", () => {
  it("make an optional field of the visibility they were given, asking nothing", () => {
    expect(optional("a", "short_text", "A")).toEqual({
      key: "a",
      type: "short_text",
      visibility: "admin_only",
      wording: { label: "A" },
    });
  });

  it("carry a field's choices", () => {
    const options = [{ key: "one", label: "One" }];
    expect(optional("a", "choice", "A", { options })).toMatchObject({ options });
  });

  it("make a needed field required for the stage they were given", () => {
    expect(needed("a", "long_text", "A")).toMatchObject({ requiredFor: "signing" });
    expect(needed("a", "long_text", "A")).not.toHaveProperty("locked");
  });

  it("make a locked field that is also required for the stage", () => {
    expect(locked("a", "long_text", "A")).toMatchObject({ requiredFor: "signing", locked: true });
  });

  it("make a section of its label and guidance, keeping its fields as given", () => {
    const field = optional("a", "short_text", "A");
    expect(section("s", "S", "Help", [field])).toEqual({
      key: "s",
      wording: { label: "S", guidance: "Help" },
      fields: [field],
    });
  });
});
