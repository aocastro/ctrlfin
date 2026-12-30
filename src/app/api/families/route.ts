import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { familySchema, updateFamilySchema } from "@/lib/validations";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }

    const families = await prisma.family.findMany({
      where: {
        members: {
          some: { userId: session.user.id },
        },
      },
      include: {
        accounts: true,
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
        _count: {
          select: {
            accounts: true,
            transactions: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(families);
  } catch (error) {
    console.error("List families error:", error);
    return NextResponse.json(
      { error: "Erro ao buscar famílias" },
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
    const validated = familySchema.parse(body);

    const family = await prisma.family.create({
      data: {
        name: validated.name,
        description: validated.description,
        createdById: session.user.id,
        members: {
          create: {
            userId: session.user.id,
            role: "FAMILY_ADMIN",
          },
        },
      },
      include: {
        accounts: true,
        members: {
          include: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                image: true,
              },
            },
          },
        },
        _count: {
          select: {
            accounts: true,
            transactions: true,
          },
        },
      },
    });

    return NextResponse.json(family, { status: 201 });
  } catch (error) {
    console.error("Create family error:", error);
    if (error instanceof Error && error.name === "ZodError") {
      const zodError = error as import("zod").ZodError;
      return NextResponse.json(
        { error: "Dados inválidos", details: zodError.issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erro ao criar família" },
      { status: 500 }
    );
  }
}
