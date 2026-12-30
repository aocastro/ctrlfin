import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { categorySchema, updateCategorySchema } from "@/lib/validations";

// GET /api/categories - List categories
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const familyId = searchParams.get("familyId");
    const type = searchParams.get("type");
    const parentId = searchParams.get("parentId");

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

    const where: Record<string, unknown> = { familyId };
    if (type) where.type = type;
    if (parentId) where.parentId = parentId;
    else where.parentId = null;

    const categories = await prisma.category.findMany({
      where,
      include: {
        children: true,
        _count: {
          select: { transactions: true, budgets: true },
        },
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json(categories);
  } catch (error) {
    console.error("List categories error:", error);
    return NextResponse.json(
      { error: "Erro ao buscar categorias" },
      { status: 500 }
    );
  }
}

// POST /api/categories - Create category
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const body = await request.json();
    const validated = categorySchema.parse(body);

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

    const category = await prisma.category.create({
      data: {
        familyId: validated.familyId,
        name: validated.name,
        type: validated.type,
        icon: validated.icon,
        color: validated.color,
        parentId: validated.parentId,
      },
      include: {
        children: true,
      },
    });

    return NextResponse.json(category, { status: 201 });
  } catch (error) {
    console.error("Create category error:", error);
    if (error instanceof Error && error.name === "ZodError") {
      return NextResponse.json(
        { error: "Dados inválidos", details: (error as any).issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erro ao criar categoria" },
      { status: 500 }
    );
  }
}
