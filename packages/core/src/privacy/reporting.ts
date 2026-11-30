// How errors are reported wherever they happen, in the settings of the error
// reporting service (ADR-11). Nothing that says who someone is leaves.
import { scrubValue } from "./scrub";

type ReportingTarget = Readonly<{ dsn: string; environment: string }>;

// Headers that name or locate a person.
const PERSONAL = ["forwarded", "-ip", "remote-", "via", "-user"];

export const privateReporting = ({ dsn, environment }: ReportingTarget) => ({
  dsn,
  environment,
  dataCollection: {
    userInfo: false,
    graphQL: { document: false, variables: false },
    genAI: { inputs: false, outputs: false },
    databaseQueryData: false,
    queues: false,
    httpBodies: [],
    httpHeaders: { deny: PERSONAL },
    // None at all: what a link or a cookie holds can't be told from its name.
    cookies: false,
    urlQueryParams: false,
  },
  // The last look at everything before it is sent.
  beforeSend: <Event>(event: Event): Event => scrubValue(event),
  beforeBreadcrumb: <Breadcrumb>(breadcrumb: Breadcrumb): Breadcrumb => scrubValue(breadcrumb),
});
