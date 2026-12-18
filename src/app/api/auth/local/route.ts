import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/api-utils";
import { localAccountsEnabled, localLogin, sameOrigin } from "@/lib/member";

export async function POST(request: Request) {
  if (!(await localAccountsEnabled()) || !sameOrigin(request))
    return new NextResponse(null, { status: 404 });
  const data = await readJsonBody(request);
  const signup = data?.mode === "signup";
  const email = String(data?.email || "")
    .trim()
    .toLowerCase();
  const username = String(data?.username || "")
    .trim()
    .toLowerCase();
  const password = data?.password;
  if (
    (!signup && data?.mode !== "signin") ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    email.length > 254 ||
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 256 ||
    (signup && !/^[a-z0-9_]{3,24}$/.test(username))
  ) {
    return NextResponse.json(
      { error: "Check your email, password and username." },
      { status: 400 },
    );
  }
  const response = await localLogin(email, password, signup ? username : undefined);
  return (
    response ??
    NextResponse.json(
      {
        error: signup
          ? "Email or username already in use. Try signing in."
          : "Incorrect email or password.",
      },
      { status: signup ? 409 : 401 },
    )
  );
}
