import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decimalToNumber } from "@/lib/family-access";

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const familyId = searchParams.get("familyId");
    const month = searchParams.get("month");

    if (!familyId || !month) {
      return NextResponse.json(
        { error: "familyId e month são obrigatórios" },
        { status: 400 }
      );
    }

    const member = await prisma.familyMember.findFirst({
      where: { familyId, userId: session.user.id },
    });

    if (!member) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const [year, m] = month.split("-").map(Number);
    const start = new Date(year, m - 1, 1);
    const end = new Date(year, m, 0, 23, 59, 59);

    const transactions = await prisma.transaction.findMany({
      where: {
        familyId,
        dueDate: { gte: start, lte: end },
      },
      include: {
        account: { select: { id: true, name: true, color: true } },
        category: { select: { id: true, name: true, icon: true, color: true } },
      },
      orderBy: { dueDate: "desc" },
    });

    const totalIncome = transactions
      .filter((t) => t.type === "INCOME" && t.status === "PAID")
      .reduce((sum, t) => sum + decimalToNumber(t.amount), 0);

    const totalExpense = transactions
      .filter((t) => t.type === "EXPENSE" && t.status === "PAID")
      .reduce((sum, t) => sum + decimalToNumber(t.amount), 0);

    const pendingTransactions = transactions.filter((t) => t.type === "EXPENSE" && t.status === "PENDING");
    const pendingExpense = pendingTransactions.reduce((sum, t) => sum + decimalToNumber(t.amount), 0);

    const byCategory = transactions
      .filter((t) => t.type === "EXPENSE")
      .reduce<Record<string, { name: string; amount: number; count: number }>>(
        (acc, t) => {
          const cat = t.category?.name || "Sem categoria";
          if (!acc[cat]) acc[cat] = { name: cat, amount: 0, count: 0 };
          acc[cat].amount += decimalToNumber(t.amount);
          acc[cat].count += 1;
          return acc;
        },
        {}
      );

    return NextResponse.json({
      totalIncome,
      totalExpense,
      pendingExpense,
      balance: totalIncome - totalExpense,
      byCategory,
      transactions,
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Erro ao gerar relatório" },
      { status: 500 }
    );
  }
}
