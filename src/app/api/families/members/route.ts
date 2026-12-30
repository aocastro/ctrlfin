import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function isFamilyAdminRole(role?: string | null): boolean {
  return role === "ADMIN" || role === "FAMILY_ADMIN";
}

export async function DELETE(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const memberId = body?.memberId;
    const familyId = body?.familyId;

    if (!memberId || typeof memberId !== "string") {
      return NextResponse.json(
        { error: "ID do membro é obrigatório" },
        { status: 400 }
      );
    }

    if (familyId && typeof familyId === "string") {
      const adminMembership = await prisma.familyMember.findFirst({
        where: {
          familyId,
          userId: session.user.id,
        },
      });

      if (!adminMembership || !isFamilyAdminRole(adminMembership.role)) {
        return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
      }

      const targetMember = await prisma.familyMember.findFirst({
        where: {
          id: memberId,
          familyId,
        },
      });

      if (!targetMember) {
        return NextResponse.json(
          { error: "Membro não encontrado na família" },
          { status: 400 }
        );
      }

      await prisma.familyMember.delete({
        where: { id: targetMember.id },
      });

      return NextResponse.json({ success: true }, { status: 200 });
    }

    const targetMember = await prisma.familyMember.findUnique({
      where: { id: memberId },
    });

    if (!targetMember) {
      const anyAdminMembership = await prisma.familyMember.findFirst({
        where: {
          userId: session.user.id,
          role: { in: ["ADMIN", "FAMILY_ADMIN"] },
        },
      });

      if (!anyAdminMembership) {
        return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
      }

      return NextResponse.json(
        { error: "Membro não encontrado na família" },
        { status: 400 }
      );
    }

    const adminMembership = await prisma.familyMember.findFirst({
      where: {
        familyId: targetMember.familyId,
        userId: session.user.id,
      },
    });

    if (!adminMembership || !isFamilyAdminRole(adminMembership.role)) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    await prisma.familyMember.delete({
      where: { id: targetMember.id },
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Remove member error:", error);
    return NextResponse.json(
      { error: "Erro ao remover membro" },
      { status: 500 }
    );
  }
}
