// Liveness for the container healthcheck and the load balancer. It answers without calling the API, so a slow API never restarts the console.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ status: "up", version: process.env.NEXT_PUBLIC_APP_VERSION ?? "0" });
}
