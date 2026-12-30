import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateCategorySchema } from "@/lib/validations";

// PUT /api/categories/[id]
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

    const category = await prisma.category.findUnique({
      where: { id },
      include: {
        family: {
          include: {
            members: {
              where: { userId: session.user.id },
            },
          },
        },
      },
    });

    if (!category || !category.family || !category.family.members.length) {
      return NextResponse.json({ error: "Categoria não encontrada" }, { status: 404 });
    }

    const membership = category.family.members[0];
    if (membership.role === "VIEWER") {
      return NextResponse.json(
        { error: "Sem permissão para editar" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const validated = updateCategorySchema.parse(body);

    const updated = await prisma.category.update({
      where: { id },
      data: validated,
      include: {
        children: true,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Update category error:", error);
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Dados inválidos", details: (error as any).issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erro ao atualizar categoria" },
      { status: 500 }
    );
  }
}

// DELETE /api/categories/[id]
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

    const category = await prisma.category.findUnique({
      where: { id },
      include: {
        family: {
          include: {
            members: {
              where: { userId: session.user.id },
            },
          },
        },
        _count: {
          select: { transactions: true, children: true },
        },
      },
    });

    if (!category || !category.family || !category.family.members.length) {
      return NextResponse.json({ error: "Categoria não encontrada" }, { status: 404 });
    }

    const membership = category.family.members[0];
    if (membership.role === "VIEWER") {
      return NextResponse.json(
        { error: "Sem permissão para excluir" },
        { status: 403 }
      );
    }

    if (category._count.transactions > 0) {
      return NextResponse.json(
        { error: "Não é possível excluir categoria com transações associadas" },
        { status: 400 }
      );
    }

    if (category._count.children > 0) {
      return NextResponse.json(
        { error: "Não é possível excluir categoria com subcategorias" },
        { status: 400 }
      );
    }

    await prisma.category.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Categoria excluída com sucesso" });
  } catch (error) {
    console.error("Delete category error:", error);
    return NextResponse.json(
      { error: "Erro ao excluir categoria" },
      { status: 500 }
    );
  }
}
