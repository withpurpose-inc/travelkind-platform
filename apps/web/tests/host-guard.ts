// The guard as it answers for a signed-in Host, for pages tested on their own.
export const hostGuard = {
  requireRole: async () => ({ userId: "u1", roles: ["host_member"], emailVerified: true }),
  hasRole: async () => true,
};
