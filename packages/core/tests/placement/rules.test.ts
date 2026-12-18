// The status table, the permission matrix and the names (docs/03 §2, docs/04).
import { describe, expect, it } from "vitest";
import {
  mayDevelopPlacements,
  mayReadOwnPlacements,
  mayReviewPlacements,
  PLACEMENT_STATUSES,
  isSlug,
  QUEUED_STATUSES,
  referenceOf,
  slugFor,
  statusAfter,
  type Actor,
  type PlacementAction,
} from "../../src";
import { actor, ADMIN, HOST, OTHER_HOST, OURS, VOLUNTEER } from "./memory";

const ACTIONS: ReadonlyArray<PlacementAction> = [
  "save",
  "submit",
  "save_review_note",
  "request_changes",
  "publish",
  "archive",
];

describe("a placement's status", () => {
  const review = {
    save_review_note: "under_review",
    request_changes: "changes_requested",
    publish: "published",
  };

  it.each([
    ["draft", { save: "draft", submit: "submitted" }],
    ["submitted", review],
    ["under_review", review],
    ["changes_requested", { save: "changes_requested", submit: "submitted" }],
    ["published", { archive: "archived" }],
    ["archived", {}],
  ] as const)("moves from %s only as the table says", (from, moves) => {
    const allowed = ACTIONS.flatMap((action) => {
      const to = statusAfter(from, action);
      return to ? [[action, to]] : [];
    });
    expect(Object.fromEntries(allowed)).toEqual(moves);
  });

  it("queues everything but drafts for review", () => {
    expect(QUEUED_STATUSES).toEqual(PLACEMENT_STATUSES.filter((status) => status !== "draft"));
  });
});

describe("who may", () => {
  const unverified: Actor = { ...HOST, emailVerified: false };
  const others: ReadonlyArray<[string, Actor | undefined]> = [
    ["nobody signed in", undefined],
    ["a Volunteer", VOLUNTEER],
    ["another organisation's Host", OTHER_HOST],
    ["a member without the Host role", actor(HOST.userId, "volunteer")],
    ["a member whose address is not shown to be theirs", unverified],
    ["an Admin", ADMIN],
  ];
  it("develop a placement: only a Host of the organisation, once it is active", () => {
    expect(mayDevelopPlacements(HOST, OURS)).toBe(true);
    for (const status of ["draft", "ready_to_sign"] as const) {
      expect(mayDevelopPlacements(HOST, { ...OURS, status })).toBe(false);
    }
  });

  it.each(others)("not develop or read an organisation's placements: %s", (_, who) => {
    for (const may of [mayDevelopPlacements, mayReadOwnPlacements]) {
      expect(may(who, OURS)).toBe(false);
    }
  });

  it("read their own organisation's, active or not", () => {
    expect(mayReadOwnPlacements(HOST, { ...OURS, status: "draft" })).toBe(true);
  });

  it("review: an Admin, and nobody else", () => {
    expect(mayReviewPlacements(ADMIN)).toBe(true);
    for (const who of [undefined, HOST, VOLUNTEER, { ...ADMIN, emailVerified: false }]) {
      expect(mayReviewPlacements(who)).toBe(false);
    }
  });
});

describe("a placement's names", () => {
  it.each([
    [1, "PLC-001"],
    [42, "PLC-042"],
    [1234, "PLC-1234"],
  ])("make number %i the reference %s", (number, reference) => {
    expect(referenceOf(number)).toBe(reference);
  });

  it.each([
    ["Digital records & team training", "digital-records-team-training-7"],
    ["  Écoles à Zürich!  ", "ecoles-a-zurich-7"],
    ["../<script>", "script-7"],
    ["日本", "placement-7"],
    ["", "placement-7"],
  ])("make an address of %j", (title, slug) => {
    expect(slugFor(title, 7)).toBe(slug);
  });

  it("keep a long title short, without ending on a dash", () => {
    expect(slugFor(`${"a".repeat(59)} b`, 7)).toBe(`${"a".repeat(59)}-7`);
    expect(slugFor("a".repeat(500), 7)).toBe(`${"a".repeat(60)}-7`);
  });

  it.each([
    ["digital-records-7", true],
    ["placement-1234", true],
    [slugFor("../<script>", 7), true],
    [slugFor("日本", 7), true],
    ["", false],
    ["-", false],
    ["a--b", false],
    ["-a", false],
    ["a-", false],
    ["Records-7", false],
    ["a b", false],
    ["a/b", false],
    ["a%00b", false],
    ["a\u0000b", false],
    ["records-7\n", false],
  ])("tell whether %j could be an address: %s", (address, held) => {
    expect(isSlug(address)).toBe(held);
  });
});
