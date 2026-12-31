import { NextResponse } from "next/server";
import { auth, generateInviteToken } from "@/lib/auth";
import { sendFamilyInviteEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";
import { inviteMemberSchema } from "@/lib/validations";

function isFamilyAdminRole(role?: string | null): boolean {
  return role === "ADMIN" || role === "FAMILY_ADMIN";
}

// POST /api/families/[id]/invite
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id: familyId } = await params;

    // Check if user is admin of this family
    const membership = await prisma.familyMember.findFirst({
      where: {
        familyId,
        userId: session.user.id,
      },
    });

    if (!membership || !isFamilyAdminRole(membership.role)) {
      return NextResponse.json(
        { error: "Sem permissão para convidar membros" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validated = inviteMemberSchema.parse(body);

    // Check if user is already a member
    const existingUser = await prisma.user.findUnique({
      where: { email: validated.email },
    });

    if (existingUser) {
      const existingMember = await prisma.familyMember.findFirst({
        where: {
          familyId,
          userId: existingUser.id,
        },
      });

      if (existingMember) {
        return NextResponse.json(
          { error: "Usuário já é membro desta família" },
          { status: 400 }
        );
      }
    }

    const token = generateInviteToken();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiration

    const existingInvitation = await prisma.invitation.findFirst({
      where: {
        familyId,
        email: validated.email,
      },
    });

    const includeRelations = {
      family: {
        select: { id: true, name: true },
      },
      invitedBy: {
        select: { name: true, email: true },
      },
    };

    const invitation = existingInvitation
      ? await prisma.invitation.update({
          where: { id: existingInvitation.id },
          data: {
            role: validated.role,
            token,
            expiresAt,
            invitedById: session.user.id,
          },
          include: includeRelations,
        })
      : await prisma.invitation.create({
          data: {
            familyId,
            email: validated.email,
            role: validated.role,
            token,
            expiresAt,
            invitedById: session.user.id,
          },
          include: includeRelations,
        });

    const emailResult = await sendFamilyInviteEmail({
      to: validated.email,
      familyName: invitation.family.name,
      inviterName: invitation.invitedBy.name || invitation.invitedBy.email,
      token: invitation.token,
    });

    return NextResponse.json(
      {
        invitation,
        inviteUrl: emailResult.previewUrl,
        emailSent: emailResult.sent,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Invite error:", error);
    if (error instanceof Error && error.name === "ZodError") {
      const zodError = error as import("zod").ZodError;
      return NextResponse.json(
        { error: "Dados inválidos", details: zodError.flatten() },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erro ao enviar convite" },
      { status: 500 }
    );
  }
}
