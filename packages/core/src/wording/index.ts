// The wording of the forms, which Admin can replace (docs/03 §4).
export { withWording } from "./apply";
export {
  manageWording,
  WORDING_LIMITS,
  type EditableForm,
  type EditableSection,
  type WordingChange,
  type WordingEdit,
} from "./manage";
export {
  AUDIENCE_OF,
  PARTS_OF,
  WORDING_PARTS,
  type EditableWording,
  type WordingAudience,
  type WordingOverride,
  type WordingPart,
  type WordingProblem,
  type WordingTarget,
  type WordingValues,
} from "./model";
export { mayChangeWording } from "./policy";
export type { WordingRepository } from "./repository";
