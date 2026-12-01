// The organisation form (docs/03 §4). PROVISIONAL: its sections, questions and
// what is required come from the wireframe (handoff host/onboarding/), without
// the income band, until TravelKind decides them (O01). Guidance is theirs to
// supply. Changing anything here means raising the version.
import { toBeSupplied } from "../../placeholder";
import type { FormDefinition } from "../definition";

const guidance = (about: string) => toBeSupplied("Guidance", about);

export const ORGANISATION_DETAILS: FormDefinition = {
  key: "organisation_details",
  version: 1,
  sections: [
    {
      key: "organisation_and_contact",
      wording: {
        label: "Organisation and contact",
        guidance: guidance("what to say about the organisation and who to contact"),
      },
      fields: [
        {
          key: "organisation_name",
          type: "short_text",
          requiredFor: "signing",
          locked: true,
          wording: { label: "Organisation name" },
        },
        {
          key: "country_or_region",
          type: "short_text",
          requiredFor: "signing",
          wording: { label: "Country / region" },
        },
        {
          key: "website",
          type: "web_address",
          wording: { label: "Website", prompt: "Website or public profile (if available)" },
        },
        {
          key: "mission",
          type: "long_text",
          wording: { label: "Mission / focus", prompt: "Mission and areas of focus" },
        },
        {
          key: "main_contact",
          type: "short_text",
          requiredFor: "signing",
          wording: { label: "Contact / role", prompt: "Main contact name and role" },
        },
        {
          key: "contact_email",
          type: "email_address",
          requiredFor: "signing",
          wording: { label: "Email", prompt: "Contact email" },
        },
      ],
    },
    {
      key: "need_and_outcome",
      wording: {
        label: "Need and intended outcome",
        guidance: guidance("what to include about the host-defined need"),
      },
      fields: [
        {
          key: "identified_need",
          type: "long_text",
          requiredFor: "signing",
          wording: {
            label: "Identified need",
            prompt: "What challenge or gap would you like support with?",
          },
        },
        {
          key: "expertise_wanted",
          type: "long_text",
          wording: {
            label: "Expertise sought",
            prompt: "What expertise or contribution would be useful?",
          },
        },
        {
          key: "intended_outcome",
          type: "long_text",
          wording: {
            label: "Intended outcome",
            prompt: "What would you like to be different or strengthened?",
          },
        },
        {
          key: "volunteer_counterpart",
          type: "short_text",
          wording: {
            label: "Internal counterpart",
            prompt: "Who in your team would work with the volunteer?",
          },
        },
      ],
    },
    {
      key: "readiness_and_ethics",
      wording: {
        label: "Hosting readiness and ethical alignment",
        guidance: guidance("what these questions are for, and how the answers are kept"),
      },
      fields: [
        {
          key: "hosting_readiness",
          type: "long_text",
          requiredFor: "signing",
          wording: {
            label: "Hosting capacity",
            prompt: "How would your team support and guide the work?",
          },
        },
        {
          key: "community_priorities",
          type: "long_text",
          wording: {
            label: "Community priorities",
            prompt: "How does this need reflect your community’s priorities?",
          },
        },
        {
          key: "local_learning",
          type: "long_text",
          wording: {
            label: "Local skills transfer",
            prompt: "How could local staff or community members gain skills?",
          },
        },
        {
          key: "raising_concerns",
          type: "long_text",
          wording: {
            label: "Raising concerns",
            prompt: "How would you raise concerns if the collaboration felt unequal or unhelpful?",
          },
        },
        {
          key: "safeguarding_arrangements",
          type: "long_text",
          wording: {
            label: "Safeguarding arrangements",
            prompt: "Safeguarding and responsible hosting arrangements",
            guidance: guidance("what to leave out, such as confidential reports"),
          },
        },
        {
          key: "working_languages",
          type: "short_text",
          wording: { label: "Working languages" },
        },
      ],
    },
    {
      key: "supporting_information",
      wording: {
        label: "Supporting information",
        guidance: guidance("what ticking a box says, and what it does not"),
      },
      fields: [
        {
          key: "has_registration",
          type: "tick_box",
          wording: { label: "Organisation registration or equivalent information" },
        },
        {
          key: "has_safeguarding_policy",
          type: "tick_box",
          wording: { label: "Safeguarding policy / arrangements" },
        },
        {
          key: "has_reference",
          type: "tick_box",
          wording: { label: "Reference or other supporting information" },
        },
        {
          key: "notes",
          type: "long_text",
          wording: {
            label: "Other information",
            prompt: "Anything to explain or discuss with TravelKind?",
          },
        },
      ],
    },
    // What an organisation says before its first placement is submitted (R18).
    // It asks nothing until TravelKind supplies the questions.
    {
      key: "practice_commitments",
      wording: { label: toBeSupplied("Section title", "practice commitments") },
      fields: [],
    },
  ],
};
