// Publishing the forms of a release. The rules are publication.test.ts's.
import { describe, expect, it } from "vitest";
import {
  currentForms,
  FormPublicationError,
  publishForms,
  transactionHandles,
  type Form,
  type FormRepository,
} from "../../src";
import { form } from "./made-up-form";

function setUp(...saved: Form[]) {
  const handles = transactionHandles<symbol>();
  const calls: string[] = [];
  const repository: FormRepository = {
    lockPublishing: async () => void calls.push("lock"),
    published: async (_, key) => {
      calls.push(`read ${key}`);
      return saved.filter((each) => each.key === key);
    },
    add: async (_, added) => {
      calls.push(`add ${added.key} ${added.version}`);
      saved.push(added);
    },
  };
  const publish = (...forms: Form[]) =>
    handles.use(Symbol("open"), (context) => publishForms(repository, context, forms));
  return { publish, calls };
}

const [organisation] = currentForms();

describe("publishing the forms", () => {
  it("has the app's forms to publish", () => {
    expect(currentForms().map(({ key }) => key)).toEqual([
      "organisation_details",
      "placement",
      "application",
    ]);
  });

  it("locks first, then adds each form that is new", async () => {
    const { publish, calls } = setUp(organisation);
    await expect(publish(organisation, form)).resolves.toEqual([form]);
    expect(calls).toEqual([
      "lock",
      "read organisation_details",
      "read application",
      "add application 3",
    ]);
  });

  it("adds nothing the second time", async () => {
    const { publish } = setUp();
    await publish(organisation);
    await expect(publish(organisation)).resolves.toEqual([]);
  });

  it("fails with every reason, over every form", async () => {
    const changed = { ...organisation, sections: [] };
    const newer = { ...form, version: form.version + 1 };
    const { publish } = setUp(organisation, newer);
    const failed = publish(changed, form);
    await expect(failed).rejects.toBeInstanceOf(FormPublicationError);
    await expect(failed).rejects.toThrow(
      [
        "The forms can't be published:",
        "- organisation_details version 1: published already with other content: raise the version",
        "- application version 3: older than version 4, which is published: raise the version",
      ].join("\n"),
    );
    // The reasons, one by one, for whoever reports them differently.
    await expect(failed).rejects.toMatchObject({
      reasons: [
        "organisation_details version 1: published already with other content: raise the version",
        "application version 3: older than version 4, which is published: raise the version",
      ],
    });
  });
});
