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
    const type = searchParams.get("type");
    const status = searchParams.get("status");
    const month = searchParams.get("month");
    const categoryId = searchParams.get("categoryId");
    const search = searchParams.get("search");

    const families = await prisma.family.findMany({
      where: { members: { some: { userId: session.user.id } } },
      select: { id: true },
    });

    const familyIds = families.map((f) => f.id);
    const where: any = { familyId: { in: familyIds } };
    if (familyId) where.familyId = familyId;
    if (type) where.type = type;
    if (status) where.status = status;
    if (categoryId) where.categoryId = categoryId;
    if (month) {
      const [year, m] = month.split("-").map(Number);
      const start = new Date(year, m - 1, 1);
      const end = new Date(year, m, 0, 23, 59, 59);
      where.dueDate = { gte: start, lte: end };
    }
    if (search) {
      where.description = { contains: search, mode: "insensitive" };
    }

    const transactions = await prisma.transaction.findMany({
      where,
      include: {
        account: true,
        category: true,
      },
      orderBy: { dueDate: "desc" },
      take: 100,
    });

    return NextResponse.json(transactions);
  } catch (error) {
    return NextResponse.json(
      { error: "Erro ao buscar transações" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await request.json();
    const { familyId, accountId, categoryId, description, amount, type, status, dueDate, paidDate, recurrence, notes, attachmentUrl } = body;

    const member = await prisma.familyMember.findFirst({
      where: { familyId, userId: session.user.id },
    });

    if (!member || member.role === "VIEWER") {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const transaction = await prisma.transaction.create({
      data: {
        familyId,
        accountId,
        categoryId,
        description,
        amount: amount.toString(),
        type,
        status: status || "PENDING",
        dueDate: new Date(dueDate),
        paidDate: paidDate ? new Date(paidDate) : null,
        recurrence: recurrence || "NONE",
        notes,
        attachmentUrl,
      },
      include: {
        account: true,
        category: true,
      },
    });

    return NextResponse.json(transaction, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: "Erro ao criar transação" },
      { status: 500 }
    );
  }
}
