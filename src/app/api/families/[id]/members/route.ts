import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

function isFamilyAdminRole(role?: string | null): boolean {
  return role === "ADMIN" || role === "FAMILY_ADMIN";
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id: familyId } = await params;

    const adminMembership = await prisma.familyMember.findFirst({
      where: {
        familyId,
        userId: session.user.id,
      },
    });

    if (!adminMembership || !isFamilyAdminRole(adminMembership.role)) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const memberId = body?.memberId;

    if (!memberId || typeof memberId !== "string") {
      return NextResponse.json(
        { error: "Membro não encontrado na família" },
        { status: 400 }
      );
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
  } catch (error) {
    console.error("Remove family member error:", error);
    return NextResponse.json(
      { error: "Erro ao remover membro" },
      { status: 500 }
    );
  }
}
