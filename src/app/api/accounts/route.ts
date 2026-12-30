import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { accountSchema, updateAccountSchema } from "@/lib/validations";

// GET /api/accounts - List accounts for user's families
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const familyId = searchParams.get("familyId");

    if (!familyId) {
      return NextResponse.json(
        { error: "familyId é obrigatório" },
        { status: 400 }
      );
    }

    // Verify user has access to this family
    const membership = await prisma.familyMember.findFirst({
      where: {
        familyId,
        userId: session.user.id,
      },
    });

    if (!membership) {
      return NextResponse.json(
        { error: "Sem acesso a esta família" },
        { status: 403 }
      );
    }

    const accounts = await prisma.financialAccount.findMany({
      where: { familyId },
      include: {
        _count: {
          select: { transactions: true },
        },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json(accounts);
  } catch (error) {
    console.error("List accounts error:", error);
    return NextResponse.json(
      { error: "Erro ao buscar contas" },
      { status: 500 }
    );
  }
}

// POST /api/accounts - Create account
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await request.json();
    const validated = accountSchema.parse(body);

    // Verify user has access to this family
    const membership = await prisma.familyMember.findFirst({
      where: {
        familyId: validated.familyId,
        userId: session.user.id,
      },
    });

    if (!membership) {
      return NextResponse.json(
        { error: "Sem acesso a esta família" },
        { status: 403 }
      );
    }

    const account = await prisma.financialAccount.create({
      data: {
        familyId: validated.familyId,
        name: validated.name,
        type: validated.type,
        balance: validated.balance,
        color: validated.color,
      },
    });

    return NextResponse.json(account, { status: 201 });
  } catch (error) {
    console.error("Create account error:", error);
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Dados inválidos", details: (error as any).issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erro ao criar conta" },
      { status: 500 }
    );
  }
}
