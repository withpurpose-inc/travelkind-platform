// The placement form (docs/03 §4). PROVISIONAL: its sections, in the order a
// volunteer reads them, their questions, guidance and what is required to submit
// come from the wireframe (handoff placements/). The expertise areas are
// TravelKind's to supply (docs/09, S04). Images join with their upload. Changing
// anything here means raising the version.
import { toBeSupplied } from "../../placeholder";
import type { FieldDefinition, FormDefinition } from "../definition";
import type { Choice, FieldType } from "../field-types";

type Extra = Readonly<{ options?: ReadonlyArray<Choice> }>;

// A volunteer reads every answer on the placement's page.
const shown = (key: string, type: FieldType, label: string, extra: Extra = {}) =>
  ({ key, type, visibility: "public", wording: { label }, ...extra }) as const;

// Needed before the placement can be submitted.
const needed = (...given: Parameters<typeof shown>): FieldDefinition => ({
  ...shown(...given),
  requiredFor: "placement_submission",
});

// Needed, and relied on by the app: to name a placement and to find it.
const locked = (...given: Parameters<typeof shown>): FieldDefinition => ({
  ...shown(...given),
  requiredFor: "placement_submission",
  locked: true,
});

const section = (
  key: string,
  label: string,
  guidance: string,
  fields: ReadonlyArray<FieldDefinition>,
) => ({ key, wording: { label, guidance }, fields });

const DELIVERY_MODES: ReadonlyArray<Choice> = [
  { key: "in_person", label: "In person" },
  { key: "remote", label: "Remote" },
  { key: "combined", label: "Combined" },
];

const EXPERTISE_AREAS: ReadonlyArray<Choice> = ["first", "second", "third"].map((which) => ({
  key: `area_${which}`,
  label: toBeSupplied("Expertise area", which),
}));

// The section that holds the placement's images, which the app draws beside its
// questions (docs/03 §2).
export const PLACEMENT_IMAGE_SECTION = "organisation";

export const PLACEMENT: FormDefinition = {
  key: "placement",
  version: 1,
  sections: [
    section("overview", "Overview", "Give volunteers a clear summary of the opportunity.", [
      locked("title", "short_text", "Placement title"),
      locked("location", "short_text", "Location / country"),
      locked("delivery_mode", "choice", "Delivery mode", { options: DELIVERY_MODES }),
      needed("short_summary", "long_text", "Short summary"),
      shown("expertise_areas", "multi_choice", "Expertise areas", { options: EXPERTISE_AREAS }),
    ]),
    section(PLACEMENT_IMAGE_SECTION, "Organisation and images", "Introduce your organisation.", [
      shown("organisation_context", "long_text", "Organisation and work-relevant context"),
    ]),
    section(
      "need_and_contribution",
      "Need and contribution",
      "Describe the locally identified need, useful contribution and intended difference. Explain how your team will lead the work, share learning and benefit beyond the placement.",
      [
        needed("host_need", "long_text", "Host-defined need"),
        needed("volunteer_contribution", "long_text", "Volunteer contribution and outputs"),
        shown("intended_difference", "long_text", "Intended difference"),
      ],
    ),
    section(
      "skills",
      "Skills and eligibility",
      "Distinguish essential requirements from helpful experience.",
      [
        needed("essential_skills", "long_text", "Essential skills and experience"),
        shown("desirable_skills", "long_text", "Desirable skills and qualifications"),
        shown("languages", "short_text", "Relevant languages"),
      ],
    ),
    section("commitment", "Commitment", "Explain timing, availability, preparation and handover.", [
      needed("timing", "short_text", "Dates or availability"),
      needed("duration", "short_text", "Duration and time commitment"),
      shown("handover", "long_text", "Preparation and handover"),
    ]),
    section(
      "practical_arrangements",
      "Practical arrangements",
      "For each arrangement, explain what is provided, recommended or self-arranged, any cost, and who is paid directly. Hosts need not provide every service. Include remote-working needs.",
      [
        needed("accommodation", "long_text", "Accommodation"),
        needed("food", "long_text", "Food and local facilities"),
        needed("transport", "long_text", "Travel and local / field transport"),
        needed("equipment", "long_text", "Internet, workspace and equipment / what to bring"),
        needed("local_support", "long_text", "Local contact and support"),
      ],
    ),
    section(
      "additional_information",
      "Additional information",
      "Include relevant checks and context only. Programme/project links are optional. Avoid confidential personal or safeguarding case details.",
      [
        shown("additional_checks", "long_text", "Relevant additional checks"),
        shown("media_description", "long_text", "Image / optional video description"),
        shown("project", "short_text", "Project"),
        shown("programme", "short_text", "Programme"),
      ],
    ),
  ],
};
