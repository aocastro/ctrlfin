import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { generateInviteToken } from "@/lib/auth";
import { inviteMemberSchema } from "@/lib/validations";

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

    if (!membership || membership.role !== "FAMILY_ADMIN") {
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

    // Check for existing pending invitation
    const existingInvitation = await prisma.invitation.findFirst({
      where: {
        familyId,
        email: validated.email,
        expiresAt: { gt: new Date() },
      },
    });

    if (existingInvitation) {
      return NextResponse.json(
        { error: "Convite pendente já enviado para este email" },
        { status: 400 }
      );
    }

    const token = generateInviteToken();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiration

    const invitation = await prisma.invitation.create({
      data: {
        familyId,
        email: validated.email,
        role: validated.role,
        token,
        expiresAt,
        invitedById: session.user.id,
        ...(existingUser && { userId: existingUser.id }),
      },
      include: {
        family: {
          select: { id: true, name: true },
        },
        invitedBy: {
          select: { name: true, email: true },
        },
      },
    });

    // TODO: Send invitation email

    return NextResponse.json(
      {
        message: "Convite enviado com sucesso",
        invitation,
        ...(process.env.NODE_ENV === "development" && {
          inviteUrl: `${process.env.NEXTAUTH_URL}/invite/${token}`,
        }),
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
