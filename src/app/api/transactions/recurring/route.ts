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
    const { familyId } = body;

    const today = new Date();
    const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    const nextMonthEnd = new Date(today.getFullYear(), today.getMonth() + 2, 0);

    const recurringTransactions = await prisma.transaction.findMany({
      where: {
        familyId,
        recurrence: { not: "NONE" },
        status: "PENDING",
        dueDate: { lte: nextMonthEnd },
      },
      include: { account: true, category: true },
    });

    const created: any[] = [];

    for (const tx of recurringTransactions) {
      const newDueDate = new Date(tx.dueDate);
      newDueDate.setMonth(newDueDate.getMonth() + 1);

      const existing = await prisma.transaction.findFirst({
        where: {
          familyId,
          description: tx.description,
          dueDate: { gte: nextMonth, lte: nextMonthEnd },
        },
      });

      if (!existing) {
        const newTx = await prisma.transaction.create({
          data: {
            familyId,
            accountId: tx.accountId,
            categoryId: tx.categoryId,
            description: tx.description,
            amount: tx.amount,
            type: tx.type,
            status: "PENDING",
            dueDate: newDueDate,
            recurrence: tx.recurrence,
            notes: tx.notes,
          },
        });
        created.push(newTx);
      }
    }

    return NextResponse.json({ success: true, created: created.length });
  } catch (error) {
    return NextResponse.json(
      { error: "Erro ao gerar recorrências" },
      { status: 500 }
    );
  }
}
