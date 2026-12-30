import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await request.json();
    const { fromAccountId, toAccountId, amount } = body;

    const numericAmount = Number(amount);
    if (!fromAccountId || !toAccountId || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      return NextResponse.json(
        { error: "Valor de transferência inválido" },
        { status: 400 }
      );
    }

    if (fromAccountId === toAccountId) {
      return NextResponse.json(
        { error: "Contas de origem e destino devem ser diferentes" },
        { status: 400 }
      );
    }

    const fromAccount = await prisma.financialAccount.findUnique({
      where: { id: fromAccountId },
      include: {
        family: {
          include: {
            members: { where: { userId: session.user.id } },
          },
        },
      },
    });

    if (!fromAccount) {
      return NextResponse.json({ error: "Conta origem não encontrada" }, { status: 404 });
    }

    const fromMember = fromAccount.family.members[0];
    if (!fromMember || fromMember.role === "VIEWER") {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const toAccount = await prisma.financialAccount.findUnique({
      where: { id: toAccountId },
      include: {
        family: {
          include: {
            members: { where: { userId: session.user.id } },
          },
        },
      },
    });

    if (!toAccount) {
      return NextResponse.json({ error: "Conta destino não encontrada" }, { status: 404 });
    }

    const toMember = toAccount.family.members[0];
    if (!toMember || toMember.role === "VIEWER") {
      return NextResponse.json(
        { error: "Sem permissão na família da conta destino" },
        { status: 403 }
      );
    }

    const now = new Date();
    await prisma.$transaction([
      prisma.financialAccount.update({
        where: { id: fromAccountId },
        data: { balance: { decrement: numericAmount } },
      }),
      prisma.financialAccount.update({
        where: { id: toAccountId },
        data: { balance: { increment: numericAmount } },
      }),
      prisma.transaction.create({
        data: {
          familyId: fromAccount.familyId,
          accountId: fromAccountId,
          description: `Transferência para ${toAccount.name}`,
          amount: numericAmount.toFixed(2),
          type: "EXPENSE",
          status: "PAID",
          dueDate: now,
          paidDate: now,
        },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Transfer error:", error);
    return NextResponse.json(
      { error: "Erro ao transferir" },
      { status: 500 }
    );
  }
}
