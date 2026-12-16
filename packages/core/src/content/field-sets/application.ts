// The application form (docs/01 §2 D, docs/12 §7). PROVISIONAL: its questions
// come from the wireframe (handoff volunteer/apply/) until TravelKind confirms
// them (O01). Guidance is theirs to supply. Changing anything here means raising
// the version.
import { toBeSupplied } from "../../placeholder";
import type { PrivateFormDefinition } from "../definition";
import { fieldsFor, section } from "./builders";

// A volunteer writes the answers. The Host of the placement and Admin read them,
// and nobody else: the type refuses a public field. The name is relied on, for
// the Host's list of candidates is drawn by it.
const { optional, needed, locked } = fieldsFor("host_private", "application_submission");

export const APPLICATION: PrivateFormDefinition = {
  key: "application",
  version: 1,
  sections: [
    section(
      "application",
      "Your application",
      toBeSupplied("Guidance", "what to say in an application, and that no full profile is needed"),
      [
        locked("name", "short_text", "Your name"),
        needed("experience", "long_text", "Relevant experience for this placement"),
        needed("availability", "long_text", "Your availability"),
        optional("motivation", "long_text", "Why are you interested in this placement?"),
        // The Host's own question for applicants, when the placement has one: the
        // Apply page shows that question in place of this label.
        optional(
          "placement_answer",
          "long_text",
          toBeSupplied("Label", "the Host's own question for applicants"),
        ),
      ],
    ),
  ],
};
