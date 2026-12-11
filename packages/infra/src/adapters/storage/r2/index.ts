// File storage on Cloudflare R2, or any server with the same S3 API (ADR-04).
// Every upload lands in the private bucket; approval copies to the public one.
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  assertLinkSeconds,
  assertStorageFolder,
  assertStorageKey,
  assertUploadSize,
  ObjectExistsError,
  ObjectMissingError,
  type ObjectStorage,
  type StoredObject,
} from "@travelkind/core";
import { createClient, isMissing, type R2Settings } from "./client";

export type { R2Settings } from "./client";

export function createR2ObjectStorage(settings: R2Settings): ObjectStorage {
  const { privateBucket, publicBucket, publicBaseUrl } = settings;
  const client: S3Client = createClient(settings);

  async function describe(Bucket: string, Key: string): Promise<StoredObject | undefined> {
    try {
      const head = await client.send(new HeadObjectCommand({ Bucket, Key }));
      return { size: head.ContentLength ?? 0, contentType: head.ContentType ?? "" };
    } catch (error) {
      if (isMissing(error)) return undefined;
      throw error;
    }
  }

  const refuseInUse = async (Bucket: string, key: string) => {
    if (await describe(Bucket, key)) throw new ObjectExistsError();
  };

  return {
    async presignUpload(key, { contentType, size, expiresInSeconds }) {
      assertStorageKey(key);
      assertUploadSize(size);
      assertLinkSeconds(expiresInSeconds);
      await refuseInUse(privateBucket, key);
      const expiresAt = new Date(Date.now() + expiresInSeconds * 1000);
      const url = await getSignedUrl(
        client,
        new PutObjectCommand({
          Bucket: privateBucket,
          Key: key,
          ContentType: contentType,
          ContentLength: size,
        }),
        // Without this the type and size are only asked for, and any upload would do.
        {
          expiresIn: expiresInSeconds,
          signableHeaders: new Set(["content-type", "content-length"]),
        },
      );
      // The type and size are signed, so the upload must be of just that.
      return { url, method: "PUT", headers: { "content-type": contentType }, expiresAt };
    },
    async stat(key) {
      assertStorageKey(key);
      return describe(privateBucket, key);
    },
    async read(key) {
      assertStorageKey(key);
      try {
        const { Body } = await client.send(
          new GetObjectCommand({ Bucket: privateBucket, Key: key }),
        );
        return await Body?.transformToByteArray();
      } catch (error) {
        if (isMissing(error)) return undefined;
        throw error;
      }
    },
    async write(key, body, contentType) {
      assertStorageKey(key);
      await refuseInUse(privateBucket, key);
      await client.send(
        new PutObjectCommand({
          Bucket: privateBucket,
          Key: key,
          Body: body,
          ContentType: contentType,
        }),
      );
    },
    async *list(folder) {
      assertStorageFolder(folder);
      let ContinuationToken: string | undefined;
      do {
        const page = await client.send(
          new ListObjectsV2Command({ Bucket: privateBucket, Prefix: folder, ContinuationToken }),
        );
        for (const { Key, LastModified } of page.Contents ?? []) {
          if (Key && LastModified) yield { key: Key, modifiedAt: LastModified };
        }
        ContinuationToken = page.NextContinuationToken;
      } while (ContinuationToken);
    },
    async delete(key) {
      assertStorageKey(key);
      await client.send(new DeleteObjectCommand({ Bucket: privateBucket, Key: key }));
    },
    async copyToPublic(key) {
      assertStorageKey(key);
      if (!(await describe(privateBucket, key))) throw new ObjectMissingError();
      await refuseInUse(publicBucket, key);
      await client.send(
        new CopyObjectCommand({
          Bucket: publicBucket,
          Key: key,
          CopySource: `${privateBucket}/${key}`,
        }),
      );
    },
    async deletePublic(key) {
      assertStorageKey(key);
      await client.send(new DeleteObjectCommand({ Bucket: publicBucket, Key: key }));
    },
    publicUrl(key) {
      assertStorageKey(key);
      return `${publicBaseUrl}/${key}`;
    },
    async signedReadUrl(key, expiresInSeconds) {
      assertStorageKey(key);
      assertLinkSeconds(expiresInSeconds);
      return getSignedUrl(client, new GetObjectCommand({ Bucket: privateBucket, Key: key }), {
        expiresIn: expiresInSeconds,
      });
    },
  };
}
