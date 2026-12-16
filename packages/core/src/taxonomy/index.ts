// The lists of terms Admin keeps (docs/03 §4).
export { choiceOf, formWithTerms, withTerms } from "./apply";
export { keyFor } from "./key";
export {
  manageTaxonomy,
  type ShownTerm,
  type TermAdded,
  type TermChanged,
  type TermListed,
  type TermProblem,
} from "./manage";
export type { Term, TermDraft } from "./model";
export { mayManageTaxonomy } from "./policy";
export type { TermChange, TermRepository } from "./repository";
