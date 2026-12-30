import { NextResponse } from "next/server";

function isOAuthConfigured(clientId: string | undefined): boolean {
  const value = (clientId ?? "").trim();
  return value.length > 0 && !value.toLowerCase().startsWith("your-");
}

export async function GET() {
  return NextResponse.json({
    google: isOAuthConfigured(process.env.AUTH_GOOGLE_ID),
    github: isOAuthConfigured(process.env.AUTH_GITHUB_ID),
    apple: isOAuthConfigured(process.env.AUTH_APPLE_ID),
  });
}
