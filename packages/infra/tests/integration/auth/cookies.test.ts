// How the library's headers and the app's cookies are turned into each other.
import { describe, expect, it } from "vitest";
import {
  cookiesFrom,
  requestHeaders,
  taking,
} from "../../../src/adapters/auth/better-auth/cookies";

const answer = (...set: string[]) => new Headers(set.map((header) => ["set-cookie", header]));

describe("the cookies of an answer", () => {
  it("are read with each of their attributes, their values decoded", () => {
    const header = "a=one%20two%3D; Max-Age=60; Path=/x; HttpOnly; Secure; SameSite=Strict";
    expect(cookiesFrom(answer(header))).toEqual([
      {
        name: "a",
        value: "one two=",
        maxAgeSeconds: 60,
        path: "/x",
        httpOnly: true,
        secure: true,
        sameSite: "strict",
      },
    ]);
  });

  it("claim no protection they were not given", () => {
    expect(cookiesFrom(answer("a=1"))).toEqual([
      {
        name: "a",
        value: "1",
        maxAgeSeconds: undefined,
        path: "/",
        httpOnly: false,
        secure: false,
        sameSite: "lax",
      },
    ]);
  });

  it.each([
    ["None", "none"],
    ["Lax", "lax"],
    ["Strict", "strict"],
  ])("keep SameSite=%s as it is", (written, sameSite) => {
    expect(cookiesFrom(answer(`a=1; SameSite=${written}`))).toMatchObject([{ sameSite }]);
  });

  it("are each as the last header of their name leaves them", () => {
    const headers = answer("a=1; Max-Age=60", "b=2", "a=; Max-Age=0");
    expect(cookiesFrom(headers).map(({ name, maxAgeSeconds }) => [name, maxAgeSeconds])).toEqual([
      ["a", 0],
      ["b", undefined],
    ]);
  });
});

describe("a request's headers", () => {
  it("carry each cookie, encoded, so that no value can add another", () => {
    const sent = { a: "one two", b: "x; c=forged" };
    expect(requestHeaders(sent).get("cookie")).toBe("a=one%20two; b=x%3B%20c%3Dforged");
  });

  it("leave out the one named", () => {
    expect(requestHeaders({ a: "1", b: "2" }, "a").get("cookie")).toBe("b=2");
  });
});

describe("what a browser holds after an answer", () => {
  it("has its new cookies and not its dropped ones", () => {
    const cookies = cookiesFrom(answer("a=; Max-Age=0", "b=new", "c=3; Max-Age=60"));
    expect(taking({ a: "1", b: "old", d: "4" }, cookies)).toEqual({ b: "new", c: "3", d: "4" });
  });
});
