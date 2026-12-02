// What whoever runs the deployment can do, through its commands: they act as the
// system, not as a person signed in.
export { makeFirstAdmin, type FirstAdmin } from "./first-admin";
export { resetSecondStep, type SecondStepReset } from "./reset-second-step";
