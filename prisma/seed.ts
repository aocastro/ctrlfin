import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const hashed = await bcrypt.hash("admin123", 12);

  const user = await prisma.user.create({
    data: {
      name: "Admin",
      email: "admin@ctrlfin.com",
      password: hashed,
      role: "ADMIN",
    },
  });

  const family = await prisma.family.create({
    data: {
      name: "Família Demo",
      description: "Família de demonstração",
      createdById: user.id,
      members: {
        create: { userId: user.id, role: "ADMIN" },
      },
    },
  });

  await prisma.category.createMany({
    data: [
      { familyId: family.id, name: "Moradia", type: "EXPENSE", color: "#EF4444" },
      { familyId: family.id, name: "Alimentação", type: "EXPENSE", color: "#F59E0B" },
      { familyId: family.id, name: "Transporte", type: "EXPENSE", color: "#3B82F6" },
      { familyId: family.id, name: "Saúde", type: "EXPENSE", color: "#10B981" },
      { familyId: family.id, name: "Salários", type: "INCOME", color: "#22C55E" },
      { familyId: family.id, name: "Freelance", type: "INCOME", color: "#8B5CF6" },
    ],
  });

  console.log("Seed executado com sucesso");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
