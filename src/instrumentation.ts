// Next.js replaces `process.env.NEXT_RUNTIME` at compile time to exclude Node-only imports from Edge/browser bundles.
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { registerNodeInstrumentation } = await import("./instrumentation-node");

    registerNodeInstrumentation();
  }
}
