// What every adapter of core's JobQueue must do (ADR-08).
import { FAILING_CASES } from "./failing";
import { RUNNING_CASES } from "./running";
import { SAVING_CASES } from "./saving";

export const JOB_QUEUE_CASES = [...SAVING_CASES, ...FAILING_CASES, ...RUNNING_CASES];
export { CONTRACT_QUEUES, type JobQueueSubject } from "./subject";
