// A Host's changes that queue a message say so, so that it is sent at once.
import type { Actor } from "@travelkind/core";
import { createDatabase, createNotificationRepository } from "@travelkind/db";
import { describe, expect, it, vi } from "vitest";
import { createFakeJobQueue } from "../../src/adapters/jobs/fake";
import { organisationUseCases } from "../../src/config/organisations";
import { QUEUES } from "../../src/jobs/queues";
import { organisationApp, submission } from "./organisation-app";

const app = organisationApp();
const LINK = "https://app.test/host";

// The use cases as the app has them, over a queue that only takes note.
async function withUseCases(
  act: (
    useCases: ReturnType<typeof organisationUseCases>,
    told: ReturnType<typeof vi.fn>,
  ) => Promise<void>,
) {
  const database = createDatabase({ url: app.url(), poolSize: 2 });
  const told = vi.fn();
  try {
    const useCases = organisationUseCases({
      transaction: database.transaction,
      notifications: createNotificationRepository(),
      // The fake saves jobs with the fake transaction only: here none need be kept.
      jobs: { ...createFakeJobQueue(QUEUES), enqueue: async () => {} },
      onMessageQueued: told,
    });
    await act(useCases, told);
  } finally {
    await database.close();
  }
}

describe("a Host's changes", () => {
  it("say that a message is queued when details are saved and when conditions are signed", async () => {
    const host = await app.host("owner");
    const { userId } = await app.host("admin");
    const admin: Actor = { userId, roles: ["admin"], emailVerified: true };
    await withUseCases(async (useCases, told) => {
      await expect(useCases.save(host, submission(), LINK)).resolves.toMatchObject({
        outcome: "saved",
      });
      expect(told).toHaveBeenCalledTimes(1);

      const made = await useCases.conditions.make(admin, {
        label: "v1",
        body: "[Conditions]",
        isCurrent: true,
      });
      if (made.outcome !== "made") throw new Error(`not made: ${made.outcome}`);
      const signing = {
        conditionsVersionId: made.version.id,
        signatoryName: "A Person",
        acknowledged: true,
      };
      // Refused: nothing is queued, so nothing is said.
      await useCases.sign(host, { ...signing, acknowledged: false }, LINK);
      await useCases.save(host, submission({ recordVersion: 99 }), LINK);
      expect(told).toHaveBeenCalledTimes(1);

      await expect(useCases.sign(host, signing, LINK)).resolves.toMatchObject({
        outcome: "signed",
      });
      expect(told).toHaveBeenCalledTimes(2);
    });
  });
});
