// What each type of field reads from a form, and refuses (docs/03 §4).
import { describe, expect, it } from "vitest";
import { FIELD_TYPE_RULES, FIELD_TYPES, joinEntries, type FieldType } from "../../src";

const TYPED: ReadonlyArray<FieldType> = ["short_text", "long_text", "email_address", "web_address"];

const problemWith = (type: FieldType, answer: string | boolean) =>
  FIELD_TYPE_RULES[type].problem(answer);

describe("the field types", () => {
  it("are those the forms need, each with its rules", () => {
    expect(FIELD_TYPES).toEqual([...TYPED, "tick_box", "choice", "multi_choice"]);
    expect(Object.keys(FIELD_TYPE_RULES).sort()).toEqual([...FIELD_TYPES].sort());
  });

  it("say how long an answer may be where one is typed", () => {
    const lengths = FIELD_TYPES.map((type) => FIELD_TYPE_RULES[type].maxLength);
    expect(lengths).toEqual([200, 4000, 254, 2000, undefined, undefined, undefined]);
  });
});

describe.each(TYPED)("a %s field", (type) => {
  const { read, maxLength = 0 } = FIELD_TYPE_RULES[type];

  it.each([undefined, "", "   ", "\r\n\t "])("takes %j as blank", (entry) => {
    expect(read(entry)).toBeUndefined();
  });

  it("takes what is typed, without the space around it", () => {
    expect(read("  two words \r\n")).toBe("two words");
  });

  it("refuses an answer that is not text", () => {
    expect(problemWith(type, true)).toBe("wrong_kind");
  });

  it.each([
    ...["\u0000", "\u0008", "\u000B", "\u000C", "\u001F", "\u007F", "\u0085", "\u009F"],
    // Halves of a character.
    ...["\uD800", "\uDC00"],
  ])("refuses a character that can't be kept or read: %j", (character) => {
    expect(problemWith(type, `a${character}b`)).toBe("unreadable_characters");
  });

  it("refuses an answer one character too long", () => {
    expect(problemWith(type, "x".repeat(maxLength + 1))).toBe("too_long");
  });
});

describe("text", () => {
  it.each([
    ["short_text", 200],
    ["long_text", 4000],
  ] as const)("of the longest length a %s field takes is accepted", (type, length) => {
    expect(problemWith(type, "x".repeat(length))).toBeUndefined();
  });

  it("may hold any language's letters and signs", () => {
    expect(problemWith("short_text", "Ünï\tcode — 漢字 😀 ’")).toBeUndefined();
  });

  it("keeps the line breaks of a long answer, each as one character", () => {
    expect(FIELD_TYPE_RULES.long_text.read("one\r\ntwo\rthree\nfour")).toBe(
      "one\ntwo\nthree\nfour",
    );
    expect(problemWith("long_text", "one\ntwo")).toBeUndefined();
  });

  it("is refused with a line break where one line is asked for", () => {
    expect(problemWith("short_text", "one\ntwo")).toBe("not_one_line");
  });
});

describe("an email_address field", () => {
  it("takes an address", () => {
    expect(problemWith("email_address", "contact@example.test")).toBeUndefined();
  });

  it("takes the longest address mail can be sent to", () => {
    const domain = `${"d".repeat(60)}.${"e".repeat(60)}.${"f".repeat(60)}.example.test`;
    const address = `${"a".repeat(254 - domain.length - 1)}@${domain}`;
    expect(address).toHaveLength(254);
    expect(problemWith("email_address", address)).toBeUndefined();
  });

  it.each(["contact", "contact@", "a@example.test b@example.test", "one\n@example.test"])(
    "refuses %j",
    (answer) => {
      expect(problemWith("email_address", answer)).toBe("not_an_email_address");
    },
  );
});

describe("a web_address field", () => {
  it.each([
    "https://example.org",
    "http://www.example.org/about?lang=en#team",
    "https://sub.example.co.uk:8443/a%20b",
    "https://example.org/@handle?to=a@example.org",
  ])("takes %s", (answer) => {
    expect(problemWith("web_address", answer)).toBeUndefined();
  });

  it.each([
    "example.org",
    "www.example.org",
    "https://",
    "https://localhost",
    "https://127.0.0.1",
    "ftp://example.org",
    "javascript:alert(1)",
    "data:text/html,hello",
    "https://exa mple.org",
    "https://example.org/a b",
    "https://person@example.org",
    "https://:word@example.org",
    "https://example.org@other.example.org",
    "HTTPS://person@example.org",
    "see https://example.org",
  ])("refuses %j", (answer) => {
    expect(problemWith("web_address", answer)).toBe("not_a_web_address");
  });
});

describe("a tick_box field", () => {
  const { read } = FIELD_TYPE_RULES.tick_box;

  it("is blank until ticked: a browser sends nothing for it", () => {
    expect(read(undefined)).toBeUndefined();
    expect(read("")).toBeUndefined();
  });

  it.each(["on", "available", "false"])("is ticked when it sends %j", (entry) => {
    expect(read(entry)).toBe(true);
  });

  it("takes only a tick as an answer", () => {
    expect(problemWith("tick_box", true)).toBeUndefined();
    expect(problemWith("tick_box", false)).toBe("wrong_kind");
    expect(problemWith("tick_box", "on")).toBe("wrong_kind");
  });
});

const OFFERED = [
  { key: "near", label: "[Near]" },
  { key: "far", label: "[Far]" },
  { key: "gone", label: "[Gone]", retired: true },
];

describe("a choice field", () => {
  const { read, problem } = FIELD_TYPE_RULES.choice;

  it.each([undefined, "", "  ", "\n"])("takes %j as blank", (entry) => {
    expect(read(entry)).toBeUndefined();
  });

  it("takes the key chosen, after the empty value the form sends with it", () => {
    expect(read(joinEntries(["", "far"]))).toBe("far");
    expect(problem("far", OFFERED)).toBeUndefined();
  });

  it.each(["elsewhere", "gone", "[Near]", "near\nfar"])("refuses %j", (answer) => {
    expect(problem(answer, OFFERED)).toBe("not_a_choice");
  });

  it("refuses everything where nothing is offered, and what is not text", () => {
    expect(problem("near")).toBe("not_a_choice");
    expect(problem(true, OFFERED)).toBe("wrong_kind");
    expect(problem(["near"], OFFERED)).toBe("wrong_kind");
  });
});

describe("a multi_choice field", () => {
  const { read, problem } = FIELD_TYPE_RULES.multi_choice;

  it.each([undefined, "", "\n \n"])("takes %j as blank", (entry) => {
    expect(read(entry)).toBeUndefined();
  });

  it("takes each key chosen, once, in the order sent", () => {
    expect(read(joinEntries(["", "far", "near", "far"]))).toEqual(["far", "near"]);
    expect(problem(["far", "near"], OFFERED)).toBeUndefined();
  });

  it.each([[["near", "elsewhere"]], [["gone"]]])("refuses %j", (answer) => {
    expect(problem(answer, OFFERED)).toBe("not_a_choice");
  });

  it("refuses what is not a list", () => {
    expect(problem("near", OFFERED)).toBe("wrong_kind");
    expect(problem(true, OFFERED)).toBe("wrong_kind");
    expect(problem(["near"])).toBe("not_a_choice");
  });
});
