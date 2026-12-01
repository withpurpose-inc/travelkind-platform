// The Better Auth adapter meets core's contract on a real database (ADR-03).
import { AUTH_CASES } from "../../contracts/auth-provider";
import { describeContract } from "../../contracts/contract";
import { createAuthFixture } from "./fixture";

// One database serves every case: each uses addresses of its own.
const { subject } = await createAuthFixture();

describeContract("the Better Auth adapter", AUTH_CASES, async () => ({ subject }));
