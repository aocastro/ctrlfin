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

    if (!fromAccount || !fromAccount.family.members[0]) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const toAccount = await prisma.financialAccount.findUnique({
      where: { id: toAccountId },
    });

    if (!toAccount) {
      return NextResponse.json({ error: "Conta destino não encontrada" }, { status: 404 });
    }

    await prisma.$transaction([
      prisma.financialAccount.update({
        where: { id: fromAccountId },
        data: { balance: { decrement: amount } },
      }),
      prisma.financialAccount.update({
        where: { id: toAccountId },
        data: { balance: { increment: amount } },
      }),
      prisma.transaction.create({
        data: {
          familyId: fromAccount.familyId,
          accountId: fromAccountId,
          description: `Transferência para ${toAccount.name}`,
          amount: amount.toString(),
          type: "EXPENSE",
          status: "PAID",
          dueDate: new Date(),
          paidDate: new Date(),
        },
      }),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: "Erro ao transferir" },
      { status: 500 }
    );
  }
}
