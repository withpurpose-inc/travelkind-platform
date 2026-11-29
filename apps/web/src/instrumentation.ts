// Next.js runs this once as the server starts, before it takes requests.
export async function register(): Promise<void> {
  // The check needs Node.js, which the edge runtime isn't.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { checkConfiguration } = await import("./server/configuration");
    checkConfiguration();
  }
}
