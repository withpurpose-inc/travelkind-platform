// A term in a list Admin keeps, such as an expertise area (docs/03 §4).
import type { TaxonomyKind } from "../content";

export type Term = Readonly<{
  id: string;
  // Moves on each change, so that a change based on an older one is refused.
  version: number;
  kind: TaxonomyKind;
  // Saved in the answers that choose it. Made once, from the first label, and
  // never changed or used again.
  key: string;
  label: string;
  // No longer offered, but still names the answers that chose it.
  retired: boolean;
  createdAt: Date;
  updatedAt: Date;
}>;

export type TermDraft = Readonly<Pick<Term, "kind" | "key" | "label">>;
