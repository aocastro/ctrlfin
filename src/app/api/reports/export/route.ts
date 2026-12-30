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
    const type = searchParams.get("type") || "csv";

    if (!familyId) {
      return NextResponse.json(
        { error: "familyId é obrigatório" },
        { status: 400 }
      );
    }

    const member = await prisma.familyMember.findFirst({
      where: { familyId, userId: session.user.id },
    });

    if (!member) {
      return NextResponse.json({ error: "Sem permissão" }, { status: 403 });
    }

    const transactions = await prisma.transaction.findMany({
      where: { familyId },
      include: { account: true, category: true },
      orderBy: { dueDate: "desc" },
    });

    if (type === "csv") {
      const headers = ["Descrição", "Tipo", "Valor", "Status", "Data", "Categoria", "Conta"];
      const rows = transactions.map((t) => [
        t.description,
        t.type,
        t.amount,
        t.status,
        new Date(t.dueDate).toLocaleDateString("pt-BR"),
        t.category?.name || "",
        t.account?.name || "",
      ]);
      const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename=transacoes-${familyId}.csv`,
        },
      });
    }

    return NextResponse.json(transactions);
  } catch (error) {
    return NextResponse.json(
      { error: "Erro ao exportar" },
      { status: 500 }
    );
  }
}
