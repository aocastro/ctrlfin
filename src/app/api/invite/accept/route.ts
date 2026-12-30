import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { acceptInviteSchema } from "@/lib/validations";

// POST /api/invite/accept
export async function POST(request: Request) {
  try {
    const session = await auth();
    const body = await request.json();
    const validated = acceptInviteSchema.parse(body);

    const invitation = await prisma.invitation.findFirst({
      where: {
        token: validated.token,
        expiresAt: { gt: new Date() },
      },
      include: {
        family: true,
      },
    });

    if (!invitation) {
      return NextResponse.json(
        { error: "Convite inválido ou expirado" },
        { status: 400 }
      );
    }

    if (session?.user?.id) {
      // User is authenticated - add them directly
      const existingMember = await prisma.familyMember.findFirst({
        where: {
          familyId: invitation.familyId,
          userId: session.user.id,
        },
      });

      if (existingMember) {
        return NextResponse.json(
          { error: "Você já é membro desta família" },
          { status: 400 }
        );
      }

      await prisma.familyMember.create({
        data: {
          familyId: invitation.familyId,
          userId: session.user.id,
          role: invitation.role,
          invitedBy: invitation.invitedById,
        },
      });

      // Mark invitation as accepted
      await prisma.invitation.delete({
        where: { id: invitation.id },
      });

      return NextResponse.json({
        message: "Convite aceito com sucesso",
        family: invitation.family,
      });
    } else {
      // User needs to register first
      return NextResponse.json({
        message: "Necessário criar conta",
        invitation: {
          token: invitation.token,
          email: invitation.email,
          family: invitation.family,
        },
      });
    }
  } catch (error) {
    console.error("Accept invite error:", error);
    if (error instanceof Error && error.name === "ZodError") {
      const zodError = error as import("zod").ZodError;
      return NextResponse.json(
        { error: "Dados inválidos", details: zodError.issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erro ao aceitar convite" },
      { status: 500 }
    );
  }
}

// GET /api/invite/accept - Get invitation info
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token");

    if (!token) {
      return NextResponse.json(
        { error: "Token é obrigatório" },
        { status: 400 }
      );
    }

    const invitation = await prisma.invitation.findFirst({
      where: {
        token,
        expiresAt: { gt: new Date() },
      },
      include: {
        family: {
          select: { id: true, name: true, description: true },
        },
        invitedBy: {
          select: { name: true, email: true },
        },
      },
    });

    if (!invitation) {
      return NextResponse.json(
        { error: "Convite inválido ou expirado" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      invitation: {
        email: invitation.email,
        role: invitation.role,
        family: invitation.family,
        invitedBy: invitation.invitedBy,
        expiresAt: invitation.expiresAt,
      },
    });
  } catch (error) {
    console.error("Get invite error:", error);
    return NextResponse.json(
      { error: "Erro ao buscar convite" },
      { status: 500 }
    );
  }
}
