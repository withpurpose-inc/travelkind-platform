// Taking an account's second step away.
import type { BetterAuth } from "./instance";
import { tableName } from "./tables";

export async function takeAway(auth: BetterAuth, userId: string) {
  const { internalAdapter, adapter } = await auth.$context;
  const where = [{ field: "userId", value: userId }];
  await adapter.delete({ model: tableName("twoFactor"), where });
  await internalAdapter.updateUser(userId, { twoFactorEnabled: false });
}
