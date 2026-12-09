import { createHash, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import postgres from "postgres";
import { z } from "zod";
import { readStackConfiguration } from "@/server/config";
import { AUTH_COOKIE_NAME } from "@/server/supabase-auth-client";
import { requiredTestEnv } from "./reset-execution-fixtures";

export type HeldHttpProxy = {
  endpoint: string;
  getMatchCount: () => number;
  waitForMatch: () => Promise<void>;
  releaseHold: () => void;
  close: () => Promise<void>;
};

async function readIncomingBody(request: IncomingMessage): Promise<Buffer | undefined> {
  if (request.method === "GET" || request.method === "HEAD") {
    return undefined;
  }

  const chunks: Buffer[] = [];

  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }

  return chunks.length > 0 ? Buffer.concat(chunks) : undefined;
}

function buildForwardHeaders(request: IncomingMessage): Headers {
  const headers = new Headers();

  for (const [key, value] of Object.entries(request.headers)) {
    if (key.toLowerCase() === "host" || value === undefined) continue;

    if (Array.isArray(value)) {
      headers.set(key, value.join(", "));
    } else {
      headers.set(key, value);
    }
  }

  return headers;
}

async function forwardHttpRequest(
  targetEndpoint: string,
  request: IncomingMessage,
  response: ServerResponse<IncomingMessage>,
): Promise<void> {
  const body = await readIncomingBody(request);
  const targetUrl = new URL(request.url ?? "/", targetEndpoint);

  const upstream = await fetch(targetUrl, {
    method: request.method,
    headers: buildForwardHeaders(request),
    body: body ? new Uint8Array(body) : undefined,
  });

  const payload = Buffer.from(await upstream.arrayBuffer());
  const responseHeaders: Record<string, string> = {};

  upstream.headers.forEach((value, key) => {
    const lower = key.toLowerCase();

    if (lower === "transfer-encoding" || lower === "content-length") return;

    responseHeaders[key] = value;
  });

  if (request.method !== "HEAD") {
    responseHeaders["content-length"] = String(payload.byteLength);
  }

  response.writeHead(upstream.status, responseHeaders);

  if (request.method === "HEAD") {
    response.end();

    return;
  }

  response.end(payload);
}

export async function createSelectiveHeldProxy(
  targetEndpoint: string,
  matchesTarget: (request: IncomingMessage) => boolean,
  options: { holdMatches: boolean },
): Promise<HeldHttpProxy> {
  let matchCount = 0;
  let notifyMatch: (() => void) | undefined;

  const matchPromise = new Promise<void>((resolve) => {
    notifyMatch = resolve;
  });

  let notifyRelease: (() => void) | undefined;

  const holdPromise = new Promise<void>((resolve) => {
    notifyRelease = resolve;
  });

  const server = createServer((request, response) => {
    if (!matchesTarget(request)) {
      void forwardHttpRequest(targetEndpoint, request, response).catch(() => {
        if (!response.headersSent) response.writeHead(502).end();
      });

      return;
    }

    matchCount += 1;

    if (notifyMatch) {
      notifyMatch();
      notifyMatch = undefined;
    }

    const executeForward = () =>
      forwardHttpRequest(targetEndpoint, request, response).catch(() => {
        if (!response.headersSent) response.writeHead(502).end();
      });

    if (options.holdMatches && matchCount === 1) {
      void holdPromise.then(() => executeForward());

      return;
    }

    void executeForward();
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = z.object({ port: z.number().int().positive() }).safeParse(server.address());

  if (!address.success) {
    throw new Error("Expected TCP address for selective HTTP proxy.");
  }

  return {
    endpoint: `http://127.0.0.1:${address.data.port}`,
    getMatchCount: () => matchCount,
    waitForMatch: () => matchPromise,
    releaseHold: () => notifyRelease?.(),
    close: () =>
      new Promise<void>((resolve, reject) => {
        notifyRelease?.();
        server.closeAllConnections?.();
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      }),
  };
}

const configuration = readStackConfiguration("test");
const pdfBytes = Buffer.from("%PDF-1.7 bundle quiesce archive");

export async function seedPendingSweepAndDirtyProgram(): Promise<{
  objectKey: string;
  suffix: string;
}> {
  const migrationSql = postgres(requiredTestEnv("DATABASE_MIGRATION_URL"), { max: 1 });
  const programId = randomUUID();
  const semesterId = randomUUID();
  const courseId = randomUUID();
  const classId = randomUUID();
  const requestId = randomUUID();
  const archiveId = randomUUID();
  const suffix = randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();
  const objectKey = `archive/${classId}/${requestId}`;
  const sha256 = createHash("sha256").update(pdfBytes).digest("hex");

  const s3Client = new S3Client({
    endpoint: configuration.s3Endpoint,
    region: configuration.s3Region,
    forcePathStyle: configuration.s3ForcePathStyle,
    maxAttempts: 1,
    credentials: {
      accessKeyId: configuration.s3AccessKeyId,
      secretAccessKey: configuration.s3SecretAccessKey,
    },
  });

  await s3Client.send(
    new PutObjectCommand({
      Bucket: configuration.s3Bucket,
      Key: objectKey,
      Body: pdfBytes,
      ContentType: "application/pdf",
      ContentLength: pdfBytes.byteLength,
      ContentMD5: createHash("md5").update(pdfBytes).digest("base64"),
      Metadata: { sha256 },
    }),
  );
  s3Client.destroy();

  try {
    const [profile] = await migrationSql<{ id: string }[]>`
      SELECT id FROM academic.profiles ORDER BY created_at ASC LIMIT 1
    `;

    if (!profile) {
      throw new Error("Expected at least one academic profile before seeding pending archive.");
    }

    await migrationSql.begin(async (tx) => {
      await tx`
        INSERT INTO academic.program_studi (id, kode, nama, jenjang, kapasitas_default)
        VALUES (${programId}, ${`QSC-${suffix}`}, 'Prodi Quiesce Sweep', 'S2', 20)
      `;

      const [semesterRow] = await tx<{ id: string }[]>`
        INSERT INTO academic.tahun_ajaran (id, tahun_mulai, tahun_selesai, semester)
        VALUES (${semesterId}, 2094, 2095, 'Ganjil')
        ON CONFLICT (tahun_mulai, tahun_selesai, semester)
        DO UPDATE SET semester = EXCLUDED.semester
        RETURNING id
      `;

      await tx`
        INSERT INTO academic.mata_kuliah (id, kode, nama, program_studi_id)
        VALUES (${courseId}, ${`MKQ-${suffix}`}, 'MK Quiesce', ${programId})
      `;
      await tx`
        INSERT INTO academic.kelas (
          id, mata_kuliah_id, tahun_ajaran_id, program_studi_id, tahun_angkatan, nama_kelas
        ) VALUES (
          ${classId}, ${courseId}, ${semesterRow.id}, ${programId}, 2094, ${`Kelas ${suffix}`}
        )
      `;
      await tx`
        INSERT INTO academic.arsip_operasi (
          id, kelas_id, actor_id, operation, archive_id, jenis_dokumen, object_key,
          filename, content_type, size_bytes, content_sha256, state, last_error_code, next_attempt_at
        ) VALUES (
          ${requestId}, ${classId}, ${profile.id}, 'upload', ${archiveId}, 'dhk', ${objectKey},
          'DHK_Quiesce.pdf', 'application/pdf', ${pdfBytes.byteLength}, ${sha256},
          'pending', 'TIMEOUT', now() - interval '5 seconds'
        )
      `;
    });
  } finally {
    await migrationSql.end({ timeout: 5 });
  }

  return { objectKey, suffix };
}

export function createFakeCookieHeader(): string {
  const payload = Buffer.from(
    JSON.stringify({
      access_token: "test-access-token",
      token_type: "bearer",
      expires_in: 3600,
      expires_at: 9_999_999_999,
      refresh_token: "test-refresh-token",
      user: {
        id: "10000000-0000-4000-8000-000000000002",
        email: "qa-admin@example.test",
      },
    }),
  ).toString("base64url");

  return `${AUTH_COOKIE_NAME}=base64-${payload}`;
}
