// A Host's organisation (docs/03 §1).
import type { Answers } from "../content";
import type { OrganisationStatus } from "./state";

// What a person is in an organisation. The MVP has one owner and no way to add
// others.
export const MEMBER_ROLES = ["owner", "member"] as const;

export type MemberRole = (typeof MEMBER_ROLES)[number];

// What a save writes.
export type OrganisationDetails = Readonly<{
  status: OrganisationStatus;
  // Every answer on the organisation form, by field key. Never logged.
  details: Answers;
  // The version of the form as it was at the latest save.
  detailsFormVersion: number;
}>;

export type Organisation = OrganisationDetails &
  Readonly<{
    id: string;
    // Moves on each change, so that a change based on an older one is refused.
    version: number;
    // When it first became active.
    activatedAt?: Date;
    // The users who belong to it.
    memberIds: ReadonlyArray<string>;
  }>;
