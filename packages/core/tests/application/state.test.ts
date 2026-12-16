// What moves an application, and what it is called (docs/03 §3).
import { describe, expect, it } from "vitest";
import {
  ACTIVE_STATUSES,
  APPLICATION_STATUSES,
  applicationReference,
  applicationStatusAfter as statusAfter,
  CONTACT_SHARED_STATUSES,
  isSent,
  type ApplicationAction,
  type ApplicationStatus,
} from "../../src";

const ACTIONS: ReadonlyArray<ApplicationAction> = [
  "save",
  "discard",
  "submit",
  "select",
  "not_select",
  "decline",
  "withdraw",
  "commit",
];

describe("the moves of an application", () => {
  it.each<[ApplicationStatus, ApplicationAction, ApplicationStatus]>([
    ["draft", "save", "draft"],
    ["draft", "discard", "draft"],
    ["draft", "submit", "submitted"],
    ["submitted", "select", "selected"],
    ["submitted", "not_select", "not_selected"],
    ["submitted", "withdraw", "withdrawn"],
    ["selected", "commit", "committed"],
    ["selected", "decline", "declined"],
    ["selected", "withdraw", "withdrawn"],
  ])("takes %s to the status the %s action leads to", (from, action, to) => {
    expect(statusAfter(from, action)).toBe(to);
  });

  it("allows nothing else", () => {
    const allowed = new Set([
      "draft save",
      "draft discard",
      "draft submit",
      "submitted select",
      "submitted not_select",
      "submitted withdraw",
      "selected commit",
      "selected decline",
      "selected withdraw",
    ]);
    for (const status of APPLICATION_STATUSES) {
      for (const action of ACTIONS) {
        expect(statusAfter(status, action) !== undefined, `${status} ${action}`).toBe(
          allowed.has(`${status} ${action}`),
        );
      }
    }
  });

  it("leaves a decided application where it is, whatever is asked", () => {
    for (const status of ["not_selected", "declined", "withdrawn", "committed"] as const) {
      expect(ACTIONS.map((action) => statusAfter(status, action))).toEqual(
        ACTIONS.map(() => undefined),
      );
    }
  });

  it("never withdraws a draft: it is discarded", () => {
    expect(statusAfter("draft", "withdraw")).toBeUndefined();
  });

  it("reaches paid and cancelled by no action: payment adds those", () => {
    const reached = APPLICATION_STATUSES.flatMap((status) =>
      ACTIONS.map((action) => statusAfter(status, action)),
    );
    expect(reached).not.toContain("paid");
    expect(reached).not.toContain("cancelled");
    expect(APPLICATION_STATUSES).toContain("paid");
    expect(APPLICATION_STATUSES).toContain("cancelled");
  });
});

describe("which applications are sent, open, or open to contact", () => {
  it("counts every status but a draft as sent", () => {
    expect(APPLICATION_STATUSES.filter(isSent)).toEqual(
      APPLICATION_STATUSES.filter((status) => status !== "draft"),
    );
  });

  it("counts as open those waiting on someone or committed", () => {
    expect(ACTIVE_STATUSES).toEqual(["submitted", "selected", "committed"]);
  });

  it("shares contact only while the Volunteer is in after selection", () => {
    expect(CONTACT_SHARED_STATUSES).toEqual(["selected", "committed", "paid"]);
    expect(CONTACT_SHARED_STATUSES).not.toContain("submitted");
    expect(CONTACT_SHARED_STATUSES).not.toContain("declined");
  });
});

describe("the reference of an application", () => {
  it.each([
    [1, "APP-001"],
    [42, "APP-042"],
    [1234, "APP-1234"],
  ])("makes %i into %s", (number, reference) => {
    expect(applicationReference(number)).toBe(reference);
  });
});
