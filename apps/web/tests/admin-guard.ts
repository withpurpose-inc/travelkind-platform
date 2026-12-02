// The guard as it answers for a signed-in Admin, for pages tested on their own.
export const adminGuard = {
  requireRole: async () => ({ userId: "a1", roles: ["admin"], emailVerified: true }),
  hasRole: async () => true,
};
