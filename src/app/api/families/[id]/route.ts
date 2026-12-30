import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateFamilySchema } from "@/lib/validations";

// GET /api/families/[id]
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;

    const family = await prisma.family.findFirst({
      where: {
        id,
        members: {
          some: {
            userId: session.user.id,
          },
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
        accounts: true,
        categories: true,
        budgets: true,
      },
    });

    if (!family) {
      return NextResponse.json({ error: "Família não encontrada" }, { status: 404 });
    }

    return NextResponse.json(family);
  } catch (error) {
    console.error("Get family error:", error);
    return NextResponse.json(
      { error: "Erro ao buscar família" },
      { status: 500 }
    );
  }
}

// PUT /api/families/[id]
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;

    // Check if user is admin of this family
    const membership = await prisma.familyMember.findFirst({
      where: {
        familyId: id,
        userId: session.user.id,
      },
    });

    if (
      !membership ||
      (membership.role !== "ADMIN" && membership.role !== "FAMILY_ADMIN")
    ) {
      return NextResponse.json(
        { error: "Sem permissão para editar esta família" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validated = updateFamilySchema.parse(body);

    const family = await prisma.family.update({
      where: { id },
      data: {
        name: validated.name,
        description: validated.description,
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
      },
    });

    return NextResponse.json(family);
  } catch (error) {
    console.error("Update family error:", error);
    if (error instanceof Error && error.name === "ZodError") {
      const zodError = error as import("zod").ZodError;
      return NextResponse.json(
        { error: "Dados inválidos", details: zodError.issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erro ao atualizar família" },
      { status: 500 }
    );
  }
}

// DELETE /api/families/[id]
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;

    // Check if user is admin of this family
    const membership = await prisma.familyMember.findFirst({
      where: {
        familyId: id,
        userId: session.user.id,
      },
    });

    if (
      !membership ||
      (membership.role !== "ADMIN" && membership.role !== "FAMILY_ADMIN")
    ) {
      return NextResponse.json(
        { error: "Sem permissão para excluir esta família" },
        { status: 403 }
      );
    }

    await prisma.family.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Família excluída com sucesso" });
  } catch (error) {
    console.error("Delete family error:", error);
    return NextResponse.json(
      { error: "Erro ao excluir família" },
      { status: 500 }
    );
  }
}
