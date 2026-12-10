import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { createResumableResetExecutor } from "./reset-executor";
import { MemoryResetStackAdapter } from "./memory-reset-executor";
import { emptyTestStorageBucket } from "./live-reset-steps";
import { validTestResetEnvironment } from "./reset-test-fixtures";

type S3FixtureServer = {
  endpoint: string;
  waitForFastFailureAndSlowArrival: () => Promise<void>;
  releaseSlowDelete: () => void;
  isSlowDeleteFinished: () => boolean;
  close: () => Promise<void>;
};

const LIST_BUCKET_XML = `<?xml version="1.0" encoding="UTF-8"?>
<ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/">
  <Name>arsip-fkg-test</Name>
  <IsTruncated>false</IsTruncated>
  <Contents><Key>reset-dirty/fast-fail.pdf</Key></Contents>
  <Contents><Key>reset-dirty/slow-sibling.pdf</Key></Contents>
</ListBucketResult>`;

const S3_ERROR_XML = `<?xml version="1.0" encoding="UTF-8"?>
<Error><Code>InternalError</Code><Message>Injected delete failure</Message></Error>`;

function writeXmlResponse(
  response: ServerResponse<IncomingMessage>,
  statusCode: number,
  xml: string,
): void {
  response.writeHead(statusCode, {
    "content-type": "application/xml",
    "content-length": String(Buffer.byteLength(xml)),
  });
  response.end(xml);
}

async function createDrainingS3Fixture(): Promise<S3FixtureServer> {
  let fastFailed = false;
  let slowArrived = false;
  let slowFinished = false;
  let notifyReady: (() => void) | undefined;

  const readyPromise = new Promise<void>((resolve) => {
    notifyReady = resolve;
  });

  let releaseSlow!: () => void;

  const slowGate = new Promise<void>((resolve) => {
    releaseSlow = resolve;
  });

  const maybeNotifyReady = () => {
    if (fastFailed && slowArrived && notifyReady) {
      notifyReady();
      notifyReady = undefined;
    }
  };

  const server = createServer((request, response) => {
    const pathname = new URL(request.url ?? "/", "http://127.0.0.1").pathname.replace(/\/$/, "");

    if (request.method === "HEAD" && pathname === "/arsip-fkg-test") {
      response.writeHead(200).end();

      return;
    }

    if (request.method === "GET" && pathname === "/arsip-fkg-test") {
      writeXmlResponse(response, 200, LIST_BUCKET_XML);

      return;
    }

    if (request.method === "DELETE" && pathname.endsWith("/fast-fail.pdf")) {
      fastFailed = true;
      writeXmlResponse(response, 500, S3_ERROR_XML);
      maybeNotifyReady();

      return;
    }

    if (request.method === "DELETE" && pathname.endsWith("/slow-sibling.pdf")) {
      slowArrived = true;
      maybeNotifyReady();

      void slowGate.then(() => {
        slowFinished = true;
        response.writeHead(204).end();
      });

      return;
    }

    writeXmlResponse(response, 404, S3_ERROR_XML);
  });

  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const parsedAddress = z.object({ port: z.number() }).safeParse(server.address());

  if (!parsedAddress.success) {
    throw new Error("Expected TCP address for S3 loopback fixture.");
  }

  return {
    endpoint: `http://127.0.0.1:${parsedAddress.data.port}`,
    waitForFastFailureAndSlowArrival: () => readyPromise,
    releaseSlowDelete: () => releaseSlow(),
    isSlowDeleteFinished: () => slowFinished,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.closeAllConnections?.();
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      }),
  };
}

describe("live storage reset batch draining", () => {
  const servers: S3FixtureServer[] = [];

  afterEach(async () => {
    for (const fixture of servers.splice(0)) {
      fixture.releaseSlowDelete();
      await fixture.close();
    }
  });

  it("AC-UMUM.03 keeps the reset lock held until a pending sibling deletion settles after another deletion fails", async () => {
    const s3Fixture = await createDrainingS3Fixture();
    servers.push(s3Fixture);

    const adapter = new MemoryResetStackAdapter({
      initialState: { maintenance: true, seedProfile: "qa", phase: "storage" },
    });

    adapter.resetStorage = (config) => emptyTestStorageBucket(config, 5_000, 2_000);

    const executeReset = createResumableResetExecutor(adapter);
    const config = validTestResetEnvironment({ s3Endpoint: s3Fixture.endpoint });

    let settled = false;

    const resetPromise = executeReset("qa", config).then((response) => {
      settled = true;

      return response;
    });

    const outcome = await Promise.race([
      s3Fixture.waitForFastFailureAndSlowArrival().then(() => "ready" as const),
      resetPromise.then(async (earlyResponse) => ({
        status: earlyResponse.status,
        body: await earlyResponse.clone().json(),
      })),
    ]);

    expect(outcome).toBe("ready");
    await new Promise((resolveDelay) => setTimeout(resolveDelay, 40));

    expect(s3Fixture.isSlowDeleteFinished()).toBe(false);
    expect(settled).toBe(false);
    expect(adapter.lockActive).toBe(true);

    s3Fixture.releaseSlowDelete();
    const response = await resetPromise;

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "DEPENDENCY_UNAVAILABLE", phase: "storage" },
    });
    expect(s3Fixture.isSlowDeleteFinished()).toBe(true);
    expect(adapter.lockActive).toBe(false);
  });
});
