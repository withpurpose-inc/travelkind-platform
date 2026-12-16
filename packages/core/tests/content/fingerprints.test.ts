// A form changes only under a new version (docs/03 §4): the release step refuses
// a stored version with different content, and this says so before any release.
import { describe, expect, it } from "vitest";
import { currentForm, type FormKey } from "../../src";

// FNV-1a: a short mark that any change to the text alters.
function fingerprint(text: string) {
  let mark = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    mark = Math.imul(mark ^ text.charCodeAt(index), 0x01000193) >>> 0;
  }
  return mark.toString(16).padStart(8, "0");
}

// Each form's version and the mark of its definition at that version. After
// changing a form, raise its version, then record both here.
const PUBLISHED: Readonly<Record<FormKey, readonly [number, string]>> = {
  organisation_details: [1, "f1c51ddf"],
  placement: [1, "17a2415b"],
  application: [1, "8bf8c9e3"],
};

describe("each form", () => {
  it.each(Object.entries(PUBLISHED))("%s is unchanged since its version", (key, published) => {
    const form = currentForm(key as FormKey);
    expect([form.version, fingerprint(JSON.stringify(form))]).toEqual(published);
  });
});
