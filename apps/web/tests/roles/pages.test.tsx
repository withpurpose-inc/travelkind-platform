// @vitest-environment happy-dom
// Every page of a role's area, found where it is: each asks who is there before
// showing anything (docs/04). A new page is checked without being listed here.
import { currentForm, ROLES, type Role } from "@travelkind/core";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { directoryCopy } from "@/features/directory/copy";
import { wordingCopy } from "@/features/wording/copy";
import { adminApplicationsCopy } from "@/features/admin-applications/copy";
import { applicationsCopy } from "@/features/applications/copy";
import { candidatesCopy } from "@/features/candidates/copy";
import { myApplicationsCopy } from "@/features/my-applications/copy";
import { conditionsCopy } from "@/features/conditions/copy";
import { feesCopy } from "@/features/fees/copy";
import { taxonomyCopy } from "@/features/taxonomy/copy";
import { organisationCopy } from "@/features/host/copy";
import { invitationsCopy } from "@/features/invitations/copy";
import { placementsCopy } from "@/features/placements/copy";
import { reviewCopy } from "@/features/placement-review/copy";
import { AREAS } from "@/features/roles/areas";
import { routes } from "@/features/site/routes";
import { render, texts } from "../site/render";

const visitor = vi.hoisted(() => vi.fn());
vi.mock("@/server/visitor", () => ({ currentVisitor: visitor }));
// What a page of an area asks of the services, answered with nothing to show.
vi.mock("@/server/services", () => ({
  getServices: () => ({
    invitations: { list: async () => ({ outcome: "listed", invitations: [] }) },
    directory: {
      organisations: {
        counts: async () => ({ draft: 0, ready_to_sign: 0, active: 0 }),
        list: async () => ({ items: [], page: 1, hasMore: false }),
        named: async () => [],
        detail: async () => ({
          organisation: {
            id: "o1",
            status: "draft",
            details: { organisation_name: "Named Trust" },
            memberIds: [],
          },
          form: currentForm("organisation_details"),
          retired: [],
        }),
      },
      notifications: async () => ({ items: [], page: 1, hasMore: false }),
    },
    forms: {
      form: async (key: "organisation_details" | "placement" | "application") => currentForm(key),
    },
    wording: { editable: async () => ({ outcome: "listed", sections: [] }) },
    taxonomy: { list: async () => ({ outcome: "listed", terms: [] }) },
    placements: {
      images: {
        list: async () => ({
          outcome: "listed",
          photos: [],
          editable: true,
          uploadsAvailable: true,
        }),
      },
      countOwn: async () => ({}),
      bookmarks: {
        list: async () => ({ items: [], page: 1, hasMore: false }),
        count: async () => 0,
      },
      feeNote: async () => "Made-up fee words.",
      countQueue: async () => ({}),
      queue: async () => ({ items: [], page: 1, hasMore: false }),
      forReview: async () => ({
        placement: {
          id: "o1",
          version: 1,
          number: 1,
          organisationId: "o1",
          status: "submitted",
          answers: {},
          updatedAt: new Date("2030-01-01T00:00:00Z"),
        },
        submissions: [],
      }),
      listOwn: async () => ({ items: [], page: 1, hasMore: false }),
      own: async () => ({
        placement: {
          id: "o1",
          number: 1,
          status: "draft",
          answers: {},
          updatedAt: new Date("2030-01-01T00:00:00Z"),
        },
        submissions: [],
      }),
    },
    applications: {
      read: {
        countCandidates: async () => ({}),
        countOverview: async () => ({}),
        overview: async () => ({
          page: { items: [], page: 1, hasMore: false },
          placements: [],
        }),
        forReview: async () => ({
          application: { id: "o1", version: 1, number: 1, status: "submitted", answers: {} },
          placement: { id: "o1", number: 1, organisationId: "o1", answers: {} },
          notes: [],
        }),
        candidateGroups: async () => [],
        countMine: async () => ({}),
        myApplications: async () => ({ items: [], page: 1, hasMore: false }),
        mine: async () => ({
          application: { id: "o1", version: 1, number: 1, status: "submitted", answers: {} },
          placement: { answers: { title: "Made-up placement" } },
          may: { commit: false, decline: false, withdraw: true, discard: false },
        }),
        candidate: async () => ({
          application: {
            id: "o1",
            version: 1,
            number: 1,
            status: "submitted",
            answers: {},
          },
          placement: { id: "o1", number: 1, answers: {} },
          mayDecide: false,
        }),
      },
    },
    fees: {
      current: async () => ({ outcome: "none" }),
      list: async () => ({ outcome: "listed", rows: [] }),
    },
    organisations: {
      signature: async () => undefined,
      toSign: async () => ({ id: "c1", label: "2030 v1", body: "Words." }),
      conditions: {
        list: async () => ({ outcome: "listed", versions: [] }),
        current: async () => ({ outcome: "none" }),
      },
      own: async () => ({
        outcome: "found",
        organisation: {
          id: "o1",
          version: 1,
          status: "ready_to_sign",
          details: {},
          memberIds: [],
        },
      }),
    },
  }),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  redirect: (to: string) => {
    throw new Error(`redirected to ${to}`);
  },
  notFound: () => {
    throw new Error("no such page");
  },
}));

// Pages whose heading is of what they show, and not their title.
const HEADINGS: Readonly<Record<string, string>> = {
  "/volunteer/applications/[id]": "Made-up placement",
  [routes.admin]: AREAS.admin.heading,
  [routes.host]: AREAS.host_member.heading,
  [routes.volunteer]: AREAS.volunteer.heading,
  [routes.adminOrganisation]: "Named Trust",
  // Headed by the placement, which has no title yet.
  [routes.hostPlacementPreview]: placementsCopy.untitled,
  [routes.adminPlacement]: placementsCopy.untitled,
  // Headed by the candidate, who has given no name yet.
  [routes.hostApplication]: applicationsCopy.unnamed,
  [routes.adminApplication]: applicationsCopy.unnamed,
};

// What a page that is not the start of its area is titled.
const OWN_TITLES: Readonly<Record<string, string>> = {
  "/volunteer/applications": myApplicationsCopy.title,
  "/volunteer/applications/[id]": myApplicationsCopy.eyebrow,
  [routes.adminUsers]: invitationsCopy.title,
  [routes.hostOrganisation]: organisationCopy.title,
  [routes.hostReview]: organisationCopy.review.title,
  [routes.hostSign]: conditionsCopy.sign.title,
  [routes.hostApplications]: candidatesCopy.title,
  [routes.hostApplication]: candidatesCopy.eyebrow,
  [routes.hostPlacements]: placementsCopy.title,
  [routes.hostPlacement]: placementsCopy.progress.title,
  [routes.hostPlacementEdit]: placementsCopy.editor.title,
  [routes.hostPlacementPreview]: placementsCopy.preview.eyebrow,
  [routes.adminPlacements]: reviewCopy.queue.title,
  [routes.adminApplications]: adminApplicationsCopy.title,
  [routes.adminApplication]: adminApplicationsCopy.eyebrow,
  [routes.adminPlacement]: reviewCopy.review.title,
  [routes.adminConditions]: conditionsCopy.admin.title,
  [routes.adminFees]: feesCopy.admin.title,
  [routes.adminTaxonomy]: taxonomyCopy.admin.title,
  [routes.adminFormWording]: wordingCopy.forms.organisation_details.title,
  [routes.adminPlacementWording]: wordingCopy.forms.placement.title,
  [routes.adminApplicationWording]: wordingCopy.forms.application.title,
  [routes.adminOrganisations]: directoryCopy.organisations.title,
  [routes.adminOrganisation]: directoryCopy.organisations.title,
  [routes.adminNotifications]: directoryCopy.notifications.title,
};

type Page = {
  default: (props: object) => Promise<ReactNode>;
  // A page's title is sent to whoever is sent the page, so it asks too.
  generateMetadata: () => Promise<Metadata>;
  instant: boolean;
};

const found = import.meta.glob<Page>("../../src/app/{volunteer,host,admin}/**/page.tsx", {
  eager: true,
});
// Each with its address and the role its area is for.
const PAGES = Object.entries(found).map(([file, page]) => {
  const path = file.replace(/^.*?\/src\/app/, "").replace(/\/page\.tsx$/, "");
  const role = ROLES.find((one) => `${path}/`.startsWith(`${AREAS[one].home}/`));
  return { path, role: role as Role, page };
});

// What Next.js gives a page: the query of its address, and the parts of its path.
const PROPS = { searchParams: Promise.resolve({}), params: Promise.resolve({ id: "o1" }) };

const signedIn = (...roles: Role[]) =>
  visitor.mockResolvedValue({
    status: "signed-in",
    actor: { userId: "one", roles, emailVerified: true },
  });

beforeEach(() => vi.resetAllMocks());

it("finds a first page for every role", () => {
  expect(PAGES.map(({ path }) => path)).toEqual(
    expect.arrayContaining(ROLES.map((role) => AREAS[role].home)),
  );
  for (const { role } of PAGES) expect(ROLES).toContain(role);
});

describe.each(PAGES)("$path", ({ path, role, page }) => {
  const others = ROLES.filter((one) => one !== role);
  // Everyone who is signed in and may not see the page.
  const REFUSED = [
    ["no role", { roles: [], emailVerified: true }],
    ["every other role", { roles: others, emailVerified: true }],
    ...others.map((one) => [one, { roles: [one], emailVerified: true }]),
    ["the role, at an unverified address", { roles: [role], emailVerified: false }],
  ] as [string, { roles: Role[]; emailVerified: boolean }][];

  const refusedAs = (actor: (typeof REFUSED)[number][1]) =>
    visitor.mockResolvedValue({ status: "signed-in", actor: { userId: "one", ...actor } });
  const signedOut = () => visitor.mockResolvedValue({ status: "signed-out", cookies: [] });
  const owesAStep = () => visitor.mockResolvedValue({ status: "second-step-setup", userId: "one" });

  it("sends someone not signed in to sign in, and back", async () => {
    signedOut();
    const back = new URLSearchParams({ next: path.replace("[id]", "o1") }).toString();
    await expect(page.default(PROPS)).rejects.toThrow(`redirected to /sign-in?${back}`);
  });

  it("sends an Admin with no second step yet to set it up", async () => {
    owesAStep();
    await expect(page.default(PROPS)).rejects.toThrow("redirected to /second-step");
  });

  it.each(REFUSED)("is no page at all to someone with %s", async (_, actor) => {
    refusedAs(actor);
    await expect(page.default(PROPS)).rejects.toThrow("no such page");
  });

  // The title goes out with a refusal too, so it is kept to those let in.
  it.each([
    ["someone not signed in", signedOut],
    ["an Admin who owes a second step", owesAStep],
    ...REFUSED.map(([name, actor]) => [`someone with ${name}`, () => refusedAs(actor)] as const),
  ] as const)("has no title for %s", async (_, arrive) => {
    arrive();
    await expect(page.generateMetadata()).resolves.toEqual({});
  });

  it("is shown and titled for someone with its role, alone or among others", async () => {
    for (const roles of [[role], [...ROLES]]) {
      signedIn(...roles);
      const { title } = await page.generateMetadata();
      const shown = await render(await page.default(PROPS));
      const expected = path === AREAS[role].home ? AREAS[role].title : OWN_TITLES[path];
      expect(expected, `a title for ${path}`).toBeDefined();
      expect(title).toBe(expected);
      expect(texts(shown, "h1")).toEqual([HEADINGS[path] ?? title]);
    }
  });

  it("is made whole for each request", () => {
    expect(page.instant).toBe(false);
  });
});
