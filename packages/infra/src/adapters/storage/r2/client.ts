// The connection to an S3-compatible API: Cloudflare R2, or the local server.
import { S3Client } from "@aws-sdk/client-s3";

export type R2Settings = Readonly<{
  // The API's address, such as https://<account>.r2.cloudflarestorage.com.
  endpoint: string;
  // R2 takes "auto"; a server that checks the region takes its own.
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  privateBucket: string;
  publicBucket: string;
  // Where the public bucket is read, with no trailing slash.
  publicBaseUrl: string;
}>;

export const createClient = ({ endpoint, region, accessKeyId, secretAccessKey }: R2Settings) =>
  new S3Client({
    endpoint,
    region,
    credentials: { accessKeyId, secretAccessKey },
    // A bucket in the path, since an address with the bucket's name in front
    // needs the provider's own domain.
    forcePathStyle: true,
    // Checksums only where a request needs them: R2 refuses the extra ones the
    // library has added by default since 2025.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });

// What the library says of an object that is not there.
export const isMissing = (error: unknown): boolean => {
  const { name, $metadata } = (error ?? {}) as {
    name?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return name === "NotFound" || name === "NoSuchKey" || $metadata?.httpStatusCode === 404;
};
