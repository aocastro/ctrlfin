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
    const requestedFamilyId = searchParams.get("familyId");
    const month = searchParams.get("month");

    if (!month || !/^\d{4}-\d{2}/.test(month)) {
      return NextResponse.json(
        { error: "month é obrigatório" },
        { status: 400 }
      );
    }

    let familyId: string;

    if (requestedFamilyId) {
      const member = await prisma.familyMember.findFirst({
        where: { familyId: requestedFamilyId, userId: session.user.id },
      });

      if (!member) {
        return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
      }
      familyId = requestedFamilyId;
    } else {
      const firstMember = await prisma.familyMember.findFirst({
        where: { userId: session.user.id },
        orderBy: { joinedAt: "asc" },
      });

      if (!firstMember) {
        return NextResponse.json({
          totalIncome: 0,
          totalExpense: 0,
          pendingExpense: 0,
          balance: 0,
          byCategory: {},
          transactions: [],
        });
      }
      familyId = firstMember.familyId;
    }

    const [year, m] = month.slice(0, 7).split("-").map(Number);
    const start = new Date(Date.UTC(year, m - 1, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year, m, 0, 23, 59, 59, 999));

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

    const pendingTransactions = transactions.filter(
      (t) => t.type === "EXPENSE" && t.status === "PENDING"
    );
    const pendingExpense = pendingTransactions.reduce(
      (sum, t) => sum + decimalToNumber(t.amount),
      0
    );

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
    console.error("Monthly report error:", error);
    return NextResponse.json(
      { error: "Erro ao gerar relatório" },
      { status: 500 }
    );
  }
}
