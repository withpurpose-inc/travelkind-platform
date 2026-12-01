// What each deployment environment allows (docs/02-architecture.md, ADR-09).
export const APP_ENVS = ["local", "ci", "staging", "production"] as const;

type AppEnv = (typeof APP_ENVS)[number];

export type Policy = Readonly<{
  fakesAllowed: boolean;
  secureTransport: boolean;
  // The secrets .env.example gives, which anyone can read.
  exampleSecretsAllowed: boolean;
  // Only production may email anyone.
  anyRecipient: boolean;
  // Made-up records may be put in the database.
  fictionalRecords: boolean;
}>;

export const policyFor = (appEnv: AppEnv): Policy => ({
  fakesAllowed: appEnv !== "production",
  // local and ci reach their database and mail catcher over a private network.
  secureTransport: appEnv === "staging" || appEnv === "production",
  exampleSecretsAllowed: appEnv === "local" || appEnv === "ci",
  anyRecipient: appEnv === "production",
  fictionalRecords: appEnv !== "production",
});
