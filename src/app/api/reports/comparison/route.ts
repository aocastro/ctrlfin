import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const familyId = searchParams.get("familyId");
    const startMonth = searchParams.get("startMonth");
    const endMonth = searchParams.get("endMonth");

    if (!familyId || !startMonth || !endMonth) {
      return NextResponse.json(
        { error: "Parâmetros obrigatórios faltando" },
        { status: 400 }
      );
    }

    const member = await prisma.familyMember.findFirst({
      where: { familyId, userId: session.user.id },
    });

    if (!member) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const months: any[] = [];
    let current = new Date(startMonth + "-01");
    const end = new Date(endMonth + "-01");

    while (current <= end) {
      const monthStart = new Date(current.getFullYear(), current.getMonth(), 1);
      const monthEnd = new Date(current.getFullYear(), current.getMonth() + 1, 0, 23, 59, 59);

      const transactions = await prisma.transaction.findMany({
        where: {
          familyId,
          dueDate: { gte: monthStart, lte: monthEnd },
        },
        include: { category: true },
      });

      const income = transactions
        .filter((t) => t.type === "INCOME" && t.status === "PAID")
        .reduce((sum, t) => sum + Number(t.amount), 0);

      const expense = transactions
        .filter((t) => t.type === "EXPENSE" && t.status === "PAID")
        .reduce((sum, t) => sum + Number(t.amount), 0);

      months.push({
        month: current.toISOString().slice(0, 7),
        income,
        expense,
        balance: income - expense,
      });

      current.setMonth(current.getMonth() + 1);
    }

    return NextResponse.json(months);
  } catch (error) {
    return NextResponse.json(
      { error: "Erro ao gerar comparativo" },
      { status: 500 }
    );
  }
}
