// What the browser tests' watch on the console lets pass, and what it never does.
import { describe, expect, it } from "vitest";
import { unexplained } from "./browser/complaints";

const CHANGED = "Failed to load resource: net::ERR_NETWORK_CHANGED";

describe("what a browser test is failed for", () => {
  it("is nothing, when the machine's network changed under it", () => {
    expect(unexplained([CHANGED, CHANGED], [])).toEqual([]);
  });

  it.each([
    "Failed to load resource: net::ERR_CONNECTION_REFUSED",
    "Failed to load resource: net::ERR_EMPTY_RESPONSE",
    "Failed to load resource: the server responded with a status of 500 (Internal Server Error)",
    "refused by script-src-elem: https://elsewhere.test/script.js",
    // Said by the app, of something it could not load.
    "TypeError: Failed to fetch (net::ERR_NETWORK_CHANGED)",
    `${CHANGED} while saving`,
    `The form was lost. ${CHANGED}`,
  ])("is anything else, even beside such a change: %s", (told) => {
    expect(unexplained([CHANGED, told], [])).toEqual([told]);
  });

  it("is not what the test said it would cause", () => {
    expect(unexplained(["status of 404", "status of 500"], [/404/])).toEqual(["status of 500"]);
  });
});
