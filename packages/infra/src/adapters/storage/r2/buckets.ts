// The buckets themselves, which a server such as the local one needs made before
// it holds anything, and a look into the public one, for checks.
import { CreateBucketCommand, GetObjectCommand, HeadBucketCommand } from "@aws-sdk/client-s3";
import { createClient, isMissing, type R2Settings } from "./client";

// Makes each bucket that is not there. R2's own are made in its dashboard, with
// the access each needs (docs/02, ADR-04), so this is for a local server.
export async function prepareBuckets(settings: R2Settings): Promise<void> {
  const client = createClient(settings);
  try {
    for (const Bucket of [settings.privateBucket, settings.publicBucket]) {
      try {
        await client.send(new HeadBucketCommand({ Bucket }));
      } catch (error) {
        if (!isMissing(error)) throw error;
        await client.send(new CreateBucketCommand({ Bucket }));
      }
    }
  } finally {
    client.destroy();
  }
}

// What the public bucket holds under a key, as the bucket's own credentials see it.
export async function readFromPublicBucket(
  settings: R2Settings,
  key: string,
): Promise<Uint8Array | undefined> {
  const client = createClient(settings);
  try {
    const { Body } = await client.send(
      new GetObjectCommand({ Bucket: settings.publicBucket, Key: key }),
    );
    return await Body?.transformToByteArray();
  } catch (error) {
    if (isMissing(error)) return undefined;
    throw error;
  } finally {
    client.destroy();
  }
}
