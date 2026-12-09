// The S3-compatible server compose.yaml starts, as the tests reach it, and the
// keys docker/seaweedfs/s3.json gives it. Only this server's own variables move
// it: never the app's storage settings, which may name a provider that keeps
// real files.
const { STORAGE_LOCAL_HOST = "localhost", STORAGE_LOCAL_PORT = "8333" } = process.env;
const ENDPOINT = `http://${STORAGE_LOCAL_HOST}:${STORAGE_LOCAL_PORT}`;

// Buckets of their own, so that a test never reads what a developer uploaded.
const PUBLIC_BUCKET = "travelkind-test-public";

export const LOCAL_STORAGE = {
  endpoint: ENDPOINT,
  region: "us-east-1",
  accessKeyId: "travelkind-local-key",
  secretAccessKey: "travelkind-local-secret-never-use-elsewhere",
  privateBucket: "travelkind-test-private",
  publicBucket: PUBLIC_BUCKET,
  publicBaseUrl: `${ENDPOINT}/${PUBLIC_BUCKET}`,
} as const;

// The same, as the app's settings name them.
export const LOCAL_STORAGE_SETTINGS = {
  STORAGE_PROVIDER: "r2",
  STORAGE_ENDPOINT: LOCAL_STORAGE.endpoint,
  STORAGE_REGION: LOCAL_STORAGE.region,
  STORAGE_ACCESS_KEY_ID: LOCAL_STORAGE.accessKeyId,
  STORAGE_SECRET_ACCESS_KEY: LOCAL_STORAGE.secretAccessKey,
  STORAGE_PRIVATE_BUCKET: LOCAL_STORAGE.privateBucket,
  STORAGE_PUBLIC_BUCKET: LOCAL_STORAGE.publicBucket,
  STORAGE_PUBLIC_BASE_URL: LOCAL_STORAGE.publicBaseUrl,
} as const;
