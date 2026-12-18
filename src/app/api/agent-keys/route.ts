import { NextResponse } from "next/server";
import { community } from "@/db/community";
import { requireMember } from "@/lib/member";
import { readJsonBody } from "@/lib/api-utils";
import { createKey } from "@/lib/agent-keys";
import { maxKeys } from "@/lib/agent-api";

export async function POST(request: Request) {
  const { member, error } = await requireMember(request);
  if (error) return error;
  const body = await readJsonBody(request);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 48)
    return NextResponse.json({ error: "Name your key using 1 to 48 characters." }, { status: 400 });
  const created = await createKey(member.id, name);
  if (!created)
    return NextResponse.json(
      { error: `Revoke a key first. Each account can have ${maxKeys} keys.` },
      { status: 409 },
    );
  return NextResponse.json(created, {
    status: 201,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function DELETE(request: Request) {
  const { member, error } = await requireMember(request);
  if (error) return error;
  const body = await readJsonBody(request);
  const deleted = await community()
    .deleteFrom("agentKeys")
    .where("owner", "=", member.id)
    .where("id", "=", String(body?.id ?? ""))
    .returning("id")
    .executeTakeFirst();
  return deleted
    ? new NextResponse(null, { status: 204 })
    : NextResponse.json({ error: "Key not found." }, { status: 404 });
}
