import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { budgetSchema, updateBudgetSchema } from "@/lib/validations";
import { decimalToNumber } from "@/lib/family-access";

// GET /api/budgets - list budgets for families user belongs to
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const familyId = searchParams.get("familyId");
    const categoryId = searchParams.get("categoryId");
    const month = searchParams.get("month");

    const families = await prisma.family.findMany({
      where: { members: { some: { userId: session.user.id } } },
      select: { id: true },
    });

    const familyIds = families.map((f) => f.id);
    const where: any = { familyId: { in: familyIds } };
    if (familyId) where.familyId = familyId;
    if (categoryId) where.categoryId = categoryId;
    if (month) {
      const monthDate = new Date(month);
      const start = new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth(), 1));
      const end = new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth() + 1, 1));
      where.month = { gte: start, lt: end };
    }

    const budgets = await prisma.budget.findMany({
      where,
      include: {
        category: { select: { id: true, name: true, type: true, icon: true, color: true } },
      },
      orderBy: { month: "desc" },
    });

    // Enrich with spent amounts
    const enriched = await Promise.all(
      budgets.map(async (bgt) => {
        const monthDate = new Date(bgt.month);
        const start = new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth(), 1));
        const end = new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth() + 1, 1));

        const spentResult = await prisma.transaction.aggregate({
          where: {
            familyId: bgt.familyId,
            categoryId: bgt.categoryId,
            type: "EXPENSE",
            status: { not: "CANCELLED" },
            dueDate: { gte: start, lt: end },
          },
          _sum: { amount: true },
        });

        return {
          ...bgt,
          spent: decimalToNumber(spentResult._sum.amount),
          remaining: decimalToNumber(bgt.amount) - decimalToNumber(spentResult._sum.amount),
        };
      })
    );

    return NextResponse.json({ budgets: enriched });
  } catch (error) {
    return NextResponse.json(
      { error: "Erro ao listar orçamentos" },
      { status: 500 }
    );
  }
}

// POST /api/budgets - create or update budget
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await request.json();
    const validated = budgetSchema.parse(body);

    const category = await prisma.category.findUnique({
      where: { id: validated.categoryId },
      include: {
        family: {
          include: {
            members: { where: { userId: session.user.id } },
          },
        },
      },
    });

    if (!category || !category.family || !category.family.members.length) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const monthDate = new Date(validated.month);
    const monthStart = new Date(Date.UTC(monthDate.getUTCFullYear(), monthDate.getUTCMonth(), 1));

    const budget = await prisma.budget.upsert({
      where: {
        familyId_categoryId_month: {
          familyId: category.familyId,
          categoryId: validated.categoryId,
          month: monthStart,
        },
      },
      update: { amount: parseFloat(validated.amount) },
      create: {
        familyId: category.familyId,
        categoryId: validated.categoryId,
        amount: parseFloat(validated.amount),
        month: monthStart,
      },
      include: {
        category: { select: { id: true, name: true, type: true, icon: true, color: true } },
      },
    });

    return NextResponse.json({ budget }, { status: 200 });
  } catch (error) {
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Dados inválidos", details: (error as any).issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erro ao salvar orçamento" },
      { status: 500 }
    );
  }
}

// DELETE /api/budgets/[id]
export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const budget = await prisma.budget.findUnique({
      where: { id: params.id },
      include: {
        family: {
          include: {
            members: { where: { userId: session.user.id } },
          },
        },
      },
    });

    if (!budget || !budget.family.members.length) {
      return NextResponse.json({ error: "Orçamento não encontrado" }, { status: 404 });
    }

    await prisma.budget.delete({ where: { id: params.id } });

    return NextResponse.json({ message: "Orçamento excluído." });
  } catch (error) {
    return NextResponse.json(
      { error: "Erro ao excluir orçamento" },
      { status: 500 }
    );
  }
}
