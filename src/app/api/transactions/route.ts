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

    if (familyId && !familyIds.includes(familyId)) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const where: Record<string, unknown> = {
      familyId: familyId ? familyId : { in: familyIds },
    };
    if (type && type !== "ALL") where.type = type;
    if (status && status !== "ALL") where.status = status;
    if (categoryId) where.categoryId = categoryId;
    if (month && /^\d{4}-\d{2}/.test(month)) {
      const [year, m] = month.slice(0, 7).split("-").map(Number);
      const start = new Date(Date.UTC(year, m - 1, 1, 0, 0, 0, 0));
      const end = new Date(Date.UTC(year, m, 0, 23, 59, 59, 999));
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
    console.error("List transactions error:", error);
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
    const {
      familyId,
      accountId,
      categoryId,
      description,
      amount,
      type,
      status,
      dueDate,
      paidDate,
      recurrence,
      notes,
      attachmentUrl,
    } = body;

    if (
      !familyId ||
      !accountId ||
      !description ||
      amount === undefined ||
      amount === null ||
      amount === "" ||
      !type ||
      !dueDate
    ) {
      return NextResponse.json(
        { error: "Campos obrigatórios ausentes" },
        { status: 400 }
      );
    }

    const member = await prisma.familyMember.findFirst({
      where: { familyId, userId: session.user.id },
    });

    if (!member || member.role === "VIEWER") {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const account = await prisma.financialAccount.findFirst({
      where: { id: accountId, familyId },
    });

    if (!account) {
      return NextResponse.json(
        { error: "Conta inválida para esta família" },
        { status: 400 }
      );
    }

    const transaction = await prisma.transaction.create({
      data: {
        familyId,
        accountId,
        categoryId: categoryId ? categoryId : null,
        description,
        amount: String(amount),
        type,
        status: status || "PENDING",
        dueDate: new Date(dueDate),
        paidDate: paidDate ? new Date(paidDate) : null,
        recurrence: recurrence || "NONE",
        notes: notes || null,
        attachmentUrl: attachmentUrl || null,
      },
      include: {
        account: true,
        category: true,
      },
    });

    return NextResponse.json(transaction, { status: 201 });
  } catch (error) {
    console.error("Create transaction error:", error);
    return NextResponse.json(
      { error: "Erro ao criar transação" },
      { status: 500 }
    );
  }
}
