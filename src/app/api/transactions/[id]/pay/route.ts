import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { id } = await params;

    const transaction = await prisma.transaction.findUnique({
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

    if (!transaction) {
      return NextResponse.json({ error: "Transação não encontrada" }, { status: 404 });
    }

    const member = transaction.family.members[0];
    if (!member || member.role === "VIEWER") {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const wasAlreadyPaid = transaction.status === "PAID";
    const paidAt = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      if (!wasAlreadyPaid) {
        await tx.financialAccount.update({
          where: { id: transaction.accountId },
          data: {
            balance:
              transaction.type === "INCOME"
                ? { increment: transaction.amount }
                : { decrement: transaction.amount },
          },
        });
      }

      return tx.transaction.update({
        where: { id },
        data: {
          status: "PAID",
          paidDate: paidAt,
        },
        include: {
          account: true,
          category: true,
        },
      });
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Pay transaction error:", error);
    return NextResponse.json(
      { error: "Erro ao marcar como paga" },
      { status: 500 }
    );
  }
}
