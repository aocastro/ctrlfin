import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

/**
 * Resolve the authenticated user's familyId from the session.
 * Returns null when no valid session is present.
 */
export async function getFamilyIdFromRequest(): Promise<string | null> {
  const session = await auth();
  if (!session?.user?.id) return null;

  const membership = await prisma.familyMember.findFirst({
    where: { userId: session.user.id },
    select: { familyId: true },
  });

  return membership?.familyId || null;
}

/**
 * Verify that the current user has access to `familyId`.
 */
export async function requireFamilyAccess(familyId: string): Promise<boolean> {
  const session = await auth();
  if (!session?.user?.id) return false;

  const membership = await prisma.familyMember.findFirst({
    where: { familyId, userId: session.user.id },
  });

  return !!membership;
}

/**
 * Extract the authenticated user ID from a NextRequest Authorization header.
 * Returns null when no valid session is present.
 */
export async function getAuthenticatedUserId(req: NextRequest): Promise<string | null> {
  const sessionToken = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!sessionToken) return null;

  try {
    const payload = JSON.parse(
      Buffer.from(sessionToken.replace(/\./g, "").padEnd(32, "="), "base64").toString()
    );
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

/**
 * Verify that `userId` is a member of `familyId`.
 */
export async function verifyFamilyAccess(
  userId: string,
  familyId: string
): Promise<{ member: { id: string; familyId: string; userId: string; role: string; joinedAt: Date; invitedBy: string | null } } | null> {
  const member = await prisma.familyMember.findFirst({
    where: { userId, familyId },
  });

  if (!member) return null;
  return { member };
}

/**
 * Verify that `userId` has at least `minRole` in `familyId`.
 * Role hierarchy: ADMIN > FAMILY_ADMIN > MEMBER > VIEWER
 */
const ROLE_HIERARCHY: Record<string, number> = {
  ADMIN: 4,
  FAMILY_ADMIN: 3,
  MEMBER: 2,
  VIEWER: 1,
};

export async function requireRole(
  userId: string,
  familyId: string,
  minRole: "ADMIN" | "FAMILY_ADMIN" | "MEMBER" | "VIEWER"
): Promise<{ member: { id: string; familyId: string; userId: string; role: string; joinedAt: Date; invitedBy: string | null } } | { error: Response }> {
  const result = await verifyFamilyAccess(userId, familyId);
  if (!result) {
    return {
      error: new Response(JSON.stringify({ error: "Acesso negado à família." }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      }),
    };
  }

  const requiredLevel = ROLE_HIERARCHY[minRole];
  const userLevel = ROLE_HIERARCHY[result.member.role] ?? 0;

  if (userLevel < requiredLevel) {
    return {
      error: new Response(
        JSON.stringify({ error: "Permissão insuficiente para esta ação." }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      ),
    };
  }

  return { member: result.member };
}

/**
 * Parse a number from a Prisma Decimal safely.
 */
export function decimalToNumber(value: any): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") return parseFloat(value);
  if (value && typeof value.toNumber === "function") return value.toNumber();
  return 0;
}
