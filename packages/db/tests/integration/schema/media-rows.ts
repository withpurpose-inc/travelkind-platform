// Rows for the tests of the table of images.
import { placementMedia } from "../../../src/schema/media";
import type { Session } from "../../../src/transaction";

const IMAGE = {
  contentType: "image/png",
  width: 800,
  height: 600,
  altText: "[Description]",
} as const;

type Insert = Partial<typeof placementMedia.$inferInsert> &
  Pick<typeof placementMedia.$inferInsert, "organisationId" | "uploadedBy" | "kind">;

export async function addMedia(session: Session, values: Insert) {
  const [added] = await session
    .insert(placementMedia)
    .values({ ...IMAGE, ...values })
    .returning();
  return added;
}
