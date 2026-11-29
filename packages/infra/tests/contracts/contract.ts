// A port's behaviour as a list of cases, which every adapter of the port must
// pass (ADR-00).
import { describe, expect, it } from "vitest";

export type ContractCase<Subject> = Readonly<{
  name: string;
  run: (subject: Subject) => Promise<void>;
}>;

// A fresh adapter for one case, and how to put it away.
type Fixture<Subject> = Readonly<{ subject: Subject; close?: () => Promise<void> }>;
export type Create<Subject> = () => Promise<Fixture<Subject>>;

async function runCase<Subject>(testCase: ContractCase<Subject>, create: Create<Subject>) {
  const { subject, close } = await create();
  try {
    await testCase.run(subject);
  } finally {
    await close?.();
  }
}

export function describeContract<Subject>(
  adapter: string,
  cases: ReadonlyArray<ContractCase<Subject>>,
  create: Create<Subject>,
) {
  describe(`${adapter} meets its contract`, () => {
    it.each(cases)("$name", (testCase) => runCase(testCase, create));
  });
}

// Proves that no case passes whatever the adapter does: each is run against a
// stand-in broken in the way the case guards against, and its assertions fail.
export function describeBroken<Subject>(
  port: string,
  cases: ReadonlyArray<ContractCase<Subject>>,
  broken: Readonly<Record<string, Create<Subject>>>,
) {
  describe(`the ${port} contract`, () => {
    it("has a broken adapter for every case", () => {
      expect(Object.keys(broken).sort()).toEqual(cases.map(({ name }) => name).sort());
    });

    it.each(cases)("fails a broken adapter: $name", async (testCase) => {
      const run = runCase(testCase, broken[testCase.name]);
      await expect(run).rejects.toMatchObject({ name: "AssertionError" });
    });
  });
}
