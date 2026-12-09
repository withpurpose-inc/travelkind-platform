// Makes the buckets on the S3-compatible server compose.yaml starts. On R2 the
// buckets are made in its dashboard, so this refuses anything but a local server.
import { prepareBuckets } from "../src/adapters/storage/r2/buckets";
import { loadConfigOrExit } from "../src/config/start-config";
import { createLogger } from "../src/observability/log";

const { appEnv, storage } = loadConfigOrExit(process.env);
if (storage?.provider !== "r2" || appEnv !== "local") {
  throw new Error(
    "Set STORAGE_PROVIDER=r2 and APP_ENV=local: other buckets are made at the provider.",
  );
}
try {
  await prepareBuckets(storage);
  console.log(`The buckets ${storage.privateBucket} and ${storage.publicBucket} are ready.`);
} catch (error) {
  createLogger().error(error);
  process.exitCode = 1;
}
