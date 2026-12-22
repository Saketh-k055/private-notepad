import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, sessionCookie, verifyCredentials } from "@/lib/auth";
import { isSameOriginRequest } from "@/lib/request-security";
import { clearLoginFailures, loginIsBlocked, recordFailedLogin } from "@/lib/login-rate-limit";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  const clientKey = (forwardedFor?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown").slice(0, 100);
  if (loginIsBlocked(clientKey)) {
    return NextResponse.json({ error: "Too many unsuccessful attempts. Try again in 15 minutes." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { username, password } = body as { username?: unknown; password?: unknown };
  if (
    typeof username !== "string" ||
    typeof password !== "string" ||
    username.length > 120 ||
    password.length > 256 ||
    !username.trim() ||
    !password
  ) {
    return NextResponse.json({ error: "Enter a valid username and password." }, { status: 400 });
  }

  if (!process.env.APP_USERNAME || !process.env.APP_PASSWORD || !process.env.AUTH_SECRET || process.env.AUTH_SECRET.length < 32) {
    return NextResponse.json({ error: "Authentication is not configured. Add APP_USERNAME, APP_PASSWORD, and a 32+ character AUTH_SECRET to .env.local." }, { status: 500 });
  }

  if (!verifyCredentials(username, password)) {
    recordFailedLogin(clientKey);
    return NextResponse.json({ error: "Incorrect username or password." }, { status: 401 });
  }

  clearLoginFailures(clientKey);

  const token = createSessionToken(process.env.APP_USERNAME);
  if (!token) {
    return NextResponse.json({ error: "Authentication is not configured correctly." }, { status: 500 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookie.name, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: sessionCookie.maxAge
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
