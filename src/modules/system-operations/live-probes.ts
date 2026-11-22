import { HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";
import postgres from "postgres";
import { readEnvironment } from "@/server/config";
import type { HealthProbes } from "./types";

export function createLiveHealthProbes(): HealthProbes {
  return {
    async postgres() {
      const databaseUrl = readEnvironment().DATABASE_URL;

      if (!databaseUrl) {
        throw new Error("DATABASE_URL is not configured.");
      }

      const client = postgres(databaseUrl, { max: 1, connect_timeout: 2 });

      try {
        await client`select 1`;
      } finally {
        await client.end({ timeout: 2 });
      }
    },
    async supabaseAuth() {
      const environment = readEnvironment();

      if (!environment.SUPABASE_URL || !environment.SUPABASE_PUBLISHABLE_KEY) {
        throw new Error("Supabase Auth is not configured.");
      }

      const url = new URL("/auth/v1/health", environment.SUPABASE_URL);

      const response = await fetch(url, {
        headers: { apikey: environment.SUPABASE_PUBLISHABLE_KEY },
        cache: "no-store",
        signal: AbortSignal.timeout(2_000),
      });

      if (!response.ok) {
        throw new Error("Supabase Auth health probe failed.");
      }
    },
    async seaweedfs() {
      const environment = readEnvironment();

      if (
        !environment.S3_ENDPOINT ||
        !environment.S3_REGION ||
        !environment.S3_BUCKET ||
        !environment.S3_ACCESS_KEY_ID ||
        !environment.S3_SECRET_ACCESS_KEY
      ) {
        throw new Error("SeaweedFS is not configured.");
      }

      const client = new S3Client({
        endpoint: environment.S3_ENDPOINT,
        region: environment.S3_REGION,
        forcePathStyle: environment.S3_FORCE_PATH_STYLE === "true",
        credentials: {
          accessKeyId: environment.S3_ACCESS_KEY_ID,
          secretAccessKey: environment.S3_SECRET_ACCESS_KEY,
        },
      });

      try {
        await client.send(new HeadBucketCommand({ Bucket: environment.S3_BUCKET }), {
          requestTimeout: 2_000,
        });
      } finally {
        client.destroy();
      }
    },
  };
}
