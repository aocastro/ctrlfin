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

    const member = await prisma.familyMember.findFirst({
      where: { userId: session.user.id, ...(familyId ? { familyId } : {}) },
    });

    if (!member) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const categories = await prisma.category.findMany({
      where: { familyId: member.familyId },
      include: {
        transactions: {
          where: { type: "EXPENSE", status: { not: "CANCELLED" } },
          select: { amount: true },
        },
      },
    });

    const byCategory = categories.map((cat) => ({
      name: cat.name,
      total: cat.transactions.reduce((sum: number, t: { amount: any }) => sum + Number(t.amount), 0),
      count: cat.transactions.length,
    }));

    return NextResponse.json(byCategory);
  } catch (error) {
    return NextResponse.json(
      { error: "Erro ao gerar relatório" },
      { status: 500 }
    );
  }
}
