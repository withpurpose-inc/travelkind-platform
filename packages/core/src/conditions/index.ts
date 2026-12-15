// The Host conditions, which Admin writes and Hosts sign (docs/03 §1).
export {
  manageConditions,
  type Chosen,
  type ConditionsList,
  type CurrentConditions,
  type Made,
} from "./manage";
export type { ConditionsDraft, ConditionsVersion } from "./model";
export { mayManageConditions } from "./policy";
export type { ConditionsRepository } from "./repository";
