import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

interface SeedItem {
  description: string;
  amount: string;
  day: number;
  category: string;
  type: "INCOME" | "EXPENSE";
}

interface CategorySeed {
  name: string;
  type: "INCOME" | "EXPENSE";
  color: string;
}

const DEFAULT_ACCOUNT_NAME = "Conta Principal Família";

const CATEGORIES_TO_ENSURE: CategorySeed[] = [
  { name: "Moradia", type: "EXPENSE", color: "#3B82F6" },
  { name: "Transporte", type: "EXPENSE", color: "#8B5CF6" },
  { name: "Saúde", type: "EXPENSE", color: "#EF4444" },
  { name: "Educação", type: "EXPENSE", color: "#F59E0B" },
  { name: "Serviços", type: "EXPENSE", color: "#06B6D4" },
  { name: "Financeiro", type: "EXPENSE", color: "#EC4899" },
  { name: "Negócios", type: "EXPENSE", color: "#6366F1" },
  { name: "Salários", type: "INCOME", color: "#10B981" },
  { name: "Extras", type: "INCOME", color: "#22C55E" },
];

const TEMPLATE_2027: SeedItem[] = [
  // 17 expenses
  { description: "Casa", amount: "90.00", day: 9, category: "Moradia", type: "EXPENSE" },
  { description: "Carro", amount: "1400.00", day: 13, category: "Transporte", type: "EXPENSE" },
  { description: "Unimed", amount: "1800.00", day: 15, category: "Saúde", type: "EXPENSE" },
  { description: "Terreno", amount: "420.00", day: 20, category: "Moradia", type: "EXPENSE" },
  { description: "Quintal da Alice", amount: "820.00", day: 10, category: "Educação", type: "EXPENSE" },
  { description: "Empréstimo Mãe", amount: "531.00", day: 10, category: "Financeiro", type: "EXPENSE" },
  { description: "Internet", amount: "150.00", day: 25, category: "Serviços", type: "EXPENSE" },
  { description: "Telefonia", amount: "200.00", day: 10, category: "Serviços", type: "EXPENSE" },
  { description: "Thiago", amount: "150.00", day: 10, category: "Serviços", type: "EXPENSE" },
  { description: "Sol Agora", amount: "575.00", day: 23, category: "Serviços", type: "EXPENSE" },
  { description: "Sabesp", amount: "120.00", day: 17, category: "Moradia", type: "EXPENSE" },
  { description: "CPFL", amount: "100.00", day: 23, category: "Moradia", type: "EXPENSE" },
  { description: "Cartão de Crédito", amount: "0.00", day: 15, category: "Financeiro", type: "EXPENSE" },
  { description: "Acordo Santander", amount: "1300.00", day: 13, category: "Financeiro", type: "EXPENSE" },
  { description: "Consultório", amount: "1000.00", day: 10, category: "Negócios", type: "EXPENSE" },
  { description: "Loja Adriano", amount: "350.00", day: 10, category: "Negócios", type: "EXPENSE" },
  { description: "Loja Juliana", amount: "30.00", day: 10, category: "Negócios", type: "EXPENSE" },
  // 2 incomes
  { description: "Salários", amount: "7500.00", day: 10, category: "Salários", type: "INCOME" },
  {
    description: "Extras (Empresa e Consultório)",
    amount: "3000.00",
    day: 30,
    category: "Extras",
    type: "INCOME",
  },
];

function getDaysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      familyId?: string;
    };

    let targetFamilyId = typeof body.familyId === "string" ? body.familyId.trim() : "";

    if (!targetFamilyId) {
      const firstMembership = await prisma.familyMember.findFirst({
        where: { userId: session.user.id },
        orderBy: { joinedAt: "asc" },
      });

      if (!firstMembership) {
        return NextResponse.json(
          { error: "Nenhuma família encontrada para este usuário" },
          { status: 404 }
        );
      }

      targetFamilyId = firstMembership.familyId;
    }

    const membership = await prisma.familyMember.findFirst({
      where: {
        familyId: targetFamilyId,
        userId: session.user.id,
      },
    });

    if (!membership || membership.role === "VIEWER") {
      return NextResponse.json(
        { error: "Sem permissão para importar a planilha nesta família" },
        { status: 403 }
      );
    }

    // Ensure default checking account exists
    let defaultAccount = await prisma.financialAccount.findFirst({
      where: {
        familyId: targetFamilyId,
        name: DEFAULT_ACCOUNT_NAME,
      },
    });

    if (!defaultAccount) {
      defaultAccount = await prisma.financialAccount.create({
        data: {
          familyId: targetFamilyId,
          name: DEFAULT_ACCOUNT_NAME,
          type: "CHECKING",
          balance: "0.00",
          color: "#3B82F6",
        },
      });
    }

    // Ensure required categories exist
    const categoryIdByKey = new Map<string, string>();
    for (const cat of CATEGORIES_TO_ENSURE) {
      const record = await prisma.category.upsert({
        where: {
          familyId_name_type: {
            familyId: targetFamilyId,
            name: cat.name,
            type: cat.type,
          },
        },
        update: {},
        create: {
          familyId: targetFamilyId,
          name: cat.name,
          type: cat.type,
          color: cat.color,
        },
      });
      categoryIdByKey.set(`${cat.type}:${cat.name}`, record.id);
    }

    // Load existing 2027 transactions to guarantee idempotency
    const yearStart = new Date(Date.UTC(2027, 0, 1, 0, 0, 0));
    const yearEnd = new Date(Date.UTC(2028, 0, 1, 0, 0, 0));

    const existing2027 = await prisma.transaction.findMany({
      where: {
        familyId: targetFamilyId,
        dueDate: {
          gte: yearStart,
          lt: yearEnd,
        },
      },
      select: {
        description: true,
        dueDate: true,
      },
    });

    const existingKeys = new Set<string>();
    for (const tx of existing2027) {
      const monthIndex = tx.dueDate.getUTCMonth();
      existingKeys.add(`${monthIndex}:${tx.description}`);
    }

    const toCreate: Array<{
      familyId: string;
      accountId: string;
      categoryId: string | null;
      description: string;
      amount: string;
      type: "INCOME" | "EXPENSE";
      status: "PENDING";
      dueDate: Date;
      recurrence: "MONTHLY";
    }> = [];

    for (let monthIndex = 0; monthIndex < 12; monthIndex++) {
      const maxDay = getDaysInMonth(2027, monthIndex);
      for (const item of TEMPLATE_2027) {
        const dedupeKey = `${monthIndex}:${item.description}`;
        if (existingKeys.has(dedupeKey)) {
          continue;
        }
        const safeDay = Math.min(item.day, maxDay);
        const dueDate = new Date(Date.UTC(2027, monthIndex, safeDay, 12, 0, 0));
        const categoryId = categoryIdByKey.get(`${item.type}:${item.category}`) ?? null;

        toCreate.push({
          familyId: targetFamilyId,
          accountId: defaultAccount.id,
          categoryId,
          description: item.description,
          amount: item.amount,
          type: item.type,
          status: "PENDING",
          dueDate,
          recurrence: "MONTHLY",
        });
      }
    }

    let createdCount = 0;
    if (toCreate.length > 0) {
      const result = await prisma.transaction.createMany({
        data: toCreate,
      });
      createdCount = result.count;
    }

    return NextResponse.json({ success: true, createdCount });
  } catch (error) {
    console.error("Seed 2027 error:", error);
    return NextResponse.json(
      { error: "Erro ao importar planilha 2027" },
      { status: 500 }
    );
  }
}
