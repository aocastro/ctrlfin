import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { updateAccountSchema } from "@/lib/validations";

// PUT /api/accounts/[id]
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

    const account = await prisma.financialAccount.findUnique({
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

    if (!account) {
      return NextResponse.json({ error: "Conta não encontrada" }, { status: 404 });
    }

    const membership = account.family.members[0];
    if (!membership || !["ADMIN", "FAMILY_ADMIN", "MEMBER"].includes(membership.role)) {
      return NextResponse.json(
        { error: "Sem permissão para editar" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const normalizedBody = {
      ...body,
      ...(body?.balance !== undefined && body?.balance !== null
        ? { balance: body.balance === "" ? "0" : String(body.balance) }
        : {}),
    };
    const validated = updateAccountSchema.parse(normalizedBody);

    const updated = await prisma.financialAccount.update({
      where: { id },
      data: validated,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Update account error:", error);
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Dados inválidos", details: (error as any).issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erro ao atualizar conta" },
      { status: 500 }
    );
  }
}

// DELETE /api/accounts/[id]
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

    const account = await prisma.financialAccount.findUnique({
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
          select: { transactions: true },
        },
      },
    });

    if (!account) {
      return NextResponse.json({ error: "Conta não encontrada" }, { status: 404 });
    }

    const membership = account.family.members[0];
    if (!membership || !["ADMIN", "FAMILY_ADMIN"].includes(membership.role)) {
      return NextResponse.json(
        { error: "Sem permissão para excluir" },
        { status: 403 }
      );
    }

    if (account._count.transactions > 0) {
      return NextResponse.json(
        { error: "Não é possível excluir conta com transações associadas" },
        { status: 400 }
      );
    }

    await prisma.financialAccount.delete({
      where: { id },
    });

    return NextResponse.json({ message: "Conta excluída com sucesso" });
  } catch (error) {
    console.error("Delete account error:", error);
    return NextResponse.json(
      { error: "Erro ao excluir conta" },
      { status: 500 }
    );
  }
}
