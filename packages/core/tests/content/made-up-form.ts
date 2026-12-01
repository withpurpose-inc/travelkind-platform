// A form no page knows of, to show that rules are drawn from a definition alone.
import { toForm, type FormDefinition } from "../../src";

const MADE_UP: FormDefinition = {
  key: "application",
  version: 3,
  sections: [
    {
      key: "first",
      wording: { label: "[First]" },
      fields: [
        {
          key: "name",
          type: "short_text",
          requiredFor: "signing",
          locked: true,
          wording: { label: "[Name]" },
        },
        { key: "site", type: "web_address", visibility: "public", wording: { label: "[Site]" } },
        {
          key: "agreed",
          type: "tick_box",
          requiredFor: "signing",
          wording: { label: "[Agreed]" },
        },
      ],
    },
    {
      key: "second",
      wording: { label: "[Second]" },
      fields: [
        {
          key: "plan",
          type: "long_text",
          requiredFor: "first_placement_submission",
          visibility: "admin_only",
          wording: { label: "[Plan]" },
        },
        // A name every object has already.
        {
          key: "constructor",
          type: "short_text",
          requiredFor: "signing",
          wording: { label: "[Builder]" },
        },
      ],
    },
  ],
};

export const form = toForm(MADE_UP);
