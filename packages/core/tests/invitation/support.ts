// What the tests of inviting share.
import type { Actor } from "../../src";
import { inMemory, NOW } from "../account/memory";

export const LINK = "https://app.example.test/accept-invite";
export const BOSS = "boss@example.test";
export const GUEST = "guest@example.test";
export const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// An Admin who has passed the second step, as the app's own person u1.
export const admin = (): Actor => ({ userId: "u1", roles: ["admin"], emailVerified: true });
export const withAnAdmin = () => inMemory({ email: BOSS, roles: ["admin"], subject: "subject-1" });

// A week and a second on from the time the memory keeps.
export const later = (milliseconds: number) => new Date(NOW.getTime() + milliseconds);
