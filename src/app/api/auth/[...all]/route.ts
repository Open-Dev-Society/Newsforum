import { authFeatures, useBetterAuth } from "@/lib/auth/config";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
async function handle(request: Request) {
  if (!useBetterAuth() || !authFeatures().available) return new Response(null, { status: 404 });
  const { getAuth } = await import("@/lib/auth/server");
  return getAuth().handler(request);
}
export { handle as GET, handle as POST };
