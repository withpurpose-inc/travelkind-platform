// The Compose file a Coolify server runs (deploy/coolify), as Compose reads it,
// against the settings the app accepts.
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../../../../tools/docker";
import { exampleEnv } from "../../../../tools/example-env";
import { loadConfig } from "../../src";
import { PRODUCTION } from "../config/settings";

const file = path.resolve(import.meta.dirname, "../../../../deploy/coolify/compose.yaml");

// What whoever sets up the server must give, from the tests' made-up settings.
const REQUIRED = {
  APP_URL: PRODUCTION.APP_URL,
  AUTH_SECRET: PRODUCTION.AUTH_SECRET,
  // As a private server gives it: with nothing about encryption.
  DATABASE_URL: PRODUCTION.DATABASE_URL.replace(/\?.*$/, ""),
  EMAIL_FROM: PRODUCTION.EMAIL_FROM,
  SMTP_HOST: PRODUCTION.SMTP_HOST,
  SMTP_USER: PRODUCTION.SMTP_USER,
  SMTP_PASSWORD: PRODUCTION.SMTP_PASSWORD,
};
// And what staging needs on a server whose database is private.
const STAGING = {
  ...REQUIRED,
  DATABASE_ALLOW_UNENCRYPTED: "true",
};

// The file store's settings, which may be left out altogether.
const STORAGE = Object.fromEntries(
  Object.entries(PRODUCTION).filter(([name]) => name.startsWith("STORAGE_")),
);

type Service = Readonly<{
  environment: Record<string, string>;
  depends_on?: Record<string, { condition: string }>;
  restart: string;
}>;

// Only what is given, and what finds Docker, reaches Compose.
async function services(settings: Record<string, string>) {
  const { PATH, HOME, DOCKER_HOST } = process.env;
  const { stdout } = await runCommand(
    "docker",
    ["compose", "--file", file, "--env-file", "/dev/null", "config", "--format", "json"],
    { env: { PATH, HOME, DOCKER_HOST, ...settings } },
  );
  return (JSON.parse(stdout) as { services: Record<string, Service> }).services;
}

describe("the Coolify deployment", () => {
  it.each(["web", "worker"])("gives the %s settings it starts with", async (name) => {
    const { environment } = (await services(STAGING))[name];
    const config = loadConfig(environment);
    expect(config.appEnv).toBe("staging");
    expect(config.database.url).toBe(STAGING.DATABASE_URL);
    expect(config.jobs).toEqual({ mode: "worker" });
  });

  it.each(["web", "worker"])("tells the %s where to keep files", async (name) => {
    const { environment } = (await services({ ...STAGING, ...STORAGE }))[name];
    expect(loadConfig(environment).storage).toEqual(loadConfig(PRODUCTION).storage);
  });

  it("stores no files until told where", async () => {
    const { web } = await services(STAGING);
    expect(loadConfig(web.environment).storage).toBeUndefined();
  });

  it("keeps encryption the rule unless told otherwise", async () => {
    const { web } = await services({ ...STAGING, DATABASE_ALLOW_UNENCRYPTED: "" });
    expect(() => loadConfig(web.environment)).toThrow("DATABASE_URL");
  });

  it.each(Object.keys(REQUIRED))("refuses to be read without %s", async (name) => {
    await expect(services({ ...STAGING, [name]: "" })).rejects.toThrow(name);
  });

  it("can set every setting but those a triggered run reads", async () => {
    const { web } = await services(STAGING);
    const others = Object.keys(exampleEnv()).filter((name) => !/^JOB_/.test(name));
    expect(Object.keys(web.environment).sort()).toEqual(others.sort());
  });

  it("runs the release step once, with the database's settings alone, before the others", async () => {
    const { release, web, worker } = await services(STAGING);
    expect(release.environment).toEqual({
      DATABASE_URL: STAGING.DATABASE_URL,
      OWNER_DATABASE_URL: "",
      APP_DATABASE_PASSWORD: "",
    });
    expect(release.restart).toBe("no");
    for (const service of [web, worker]) {
      expect(service.depends_on?.release.condition).toBe("service_completed_successfully");
    }
  });

  it("tells the owner of the database, and the password, to the release step alone", async () => {
    const own = {
      OWNER_DATABASE_URL: "postgresql://owner:made-up@db.example.test/app",
      APP_DATABASE_PASSWORD: "made-up-password",
    };
    const { release, web, worker } = await services({ ...STAGING, ...own });
    expect(release.environment).toMatchObject(own);
    for (const { environment } of [web, worker]) {
      for (const value of Object.values(own)) {
        expect(Object.values(environment)).not.toContain(value);
      }
    }
  });
});
