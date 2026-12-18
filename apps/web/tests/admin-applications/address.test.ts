// How the list's filters are written in its address.
import { describe, expect, it } from "vitest";
import { criteriaAsked, listAddress } from "@/features/admin-applications/address";

const HOST = "0b0e6f0c-5d3a-4a64-9a39-000000000001";
const PLACEMENT = "0b0e6f0c-5d3a-4a64-9a39-000000000002";

const criteria = {
  status: "selected",
  organisationId: HOST,
  placementId: PLACEMENT,
  from: "2030-01-01",
  to: "2030-01-31",
} as const;
const params = {
  status: "selected",
  host: HOST,
  placement: PLACEMENT,
  from: "2030-01-01",
  to: "2030-01-31",
};

describe("the address of the list", () => {
  it("is read by the names the form sends, and written with them again", () => {
    expect(criteriaAsked(params)).toEqual(criteria);
    expect(listAddress(criteria)).toBe(`/admin/applications?${new URLSearchParams(params)}`);
  });

  it("is the list itself with nothing asked, or nothing that is a filter", () => {
    expect(listAddress({})).toBe("/admin/applications");
    expect(criteriaAsked({ status: "draft", host: "everyone", other: "x" })).toEqual({});
  });

  it("takes no answer from a name given twice", () => {
    expect(criteriaAsked({ status: ["selected", "paid"] })).toEqual({});
  });
});
