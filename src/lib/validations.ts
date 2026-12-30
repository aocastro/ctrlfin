import { z } from "zod";

// Auth
export const registerSchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  email: z.string().email("E-mail inválido"),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
});

export const loginSchema = z.object({
  email: z.string().email("E-mail inválido"),
  password: z.string().min(1, "Senha é obrigatória"),
});

// Family
export const familySchema = z.object({
  name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
  description: z.string().optional(),
});

export const updateFamilySchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().optional().nullable(),
});

export const inviteMemberSchema = z.object({
  email: z.string().email("E-mail inválido"),
  role: z.enum(["MEMBER", "VIEWER"]).default("MEMBER"),
});

export const acceptInviteSchema = z.object({
  token: z.string().min(1, "Token é obrigatório"),
  name: z.string().min(2).optional(),
  password: z.string().min(6).optional(),
});

// Account
export const accountSchema = z.object({
  familyId: z.string(),
  name: z.string().min(1, "Nome é obrigatório"),
  type: z.enum(["CHECKING", "SAVINGS", "CREDIT_CARD", "CASH", "INVESTMENT"]),
  balance: z.string().optional(),
  color: z.string().optional(),
});

export const updateAccountSchema = z.object({
  name: z.string().min(1).optional(),
  type: z.enum(["CHECKING", "SAVINGS", "CREDIT_CARD", "CASH", "INVESTMENT"]).optional(),
  balance: z.string().optional(),
  color: z.string().optional(),
});

// Category
export const categorySchema = z.object({
  familyId: z.string(),
  name: z.string().min(1, "Nome é obrigatório"),
  type: z.enum(["INCOME", "EXPENSE"]),
  icon: z.string().optional(),
  color: z.string().optional(),
  parentId: z.string().optional().nullable(),
});

export const updateCategorySchema = z.object({
  name: z.string().min(1).optional(),
  type: z.enum(["INCOME", "EXPENSE"]).optional(),
  icon: z.string().optional(),
  color: z.string().optional(),
  parentId: z.string().optional().nullable(),
});

// Transaction
export const transactionSchema = z.object({
  familyId: z.string(),
  accountId: z.string(),
  categoryId: z.string().optional().nullable(),
  description: z.string().min(1, "Descrição é obrigatória"),
  amount: z.string().min(1, "Valor é obrigatório"),
  type: z.enum(["INCOME", "EXPENSE"]),
  status: z.enum(["PENDING", "PAID", "CANCELLED"]).default("PENDING"),
  dueDate: z.string(),
  paidDate: z.string().optional().nullable(),
  recurrence: z.enum(["NONE", "MONTHLY", "YEARLY", "WEEKLY"]).default("NONE"),
  notes: z.string().optional().nullable(),
  attachmentUrl: z.string().optional().nullable(),
});

export const updateTransactionSchema = z.object({
  accountId: z.string().optional(),
  categoryId: z.string().optional().nullable(),
  description: z.string().min(1).optional(),
  amount: z.string().optional(),
  type: z.enum(["INCOME", "EXPENSE"]).optional(),
  dueDate: z.string().optional(),
  status: z.enum(["PENDING", "PAID", "CANCELLED"]).optional(),
  paidDate: z.string().datetime().optional().nullable(),
  recurrence: z.enum(["NONE", "MONTHLY", "YEARLY", "WEEKLY"]).optional(),
  notes: z.string().optional().nullable(),
  attachmentUrl: z.string().optional().nullable(),
});

export const payTransactionSchema = z.object({
  paidDate: z.string().datetime().optional(),
});

// Transaction filters
export const transactionFiltersSchema = z.object({
  familyId: z.string().optional(),
  accountId: z.string().optional(),
  categoryId: z.string().optional(),
  type: z.enum(["INCOME", "EXPENSE"]).optional(),
  status: z.enum(["PENDING", "PAID", "CANCELLED"]).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  search: z.string().optional(),
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(50),
});

// Budget
export const budgetSchema = z.object({
  familyId: z.string(),
  categoryId: z.string(),
  amount: z.string().min(1, "Valor é obrigatório"),
  month: z.string().datetime().or(z.coerce.date()),
});

export const updateBudgetSchema = z.object({
  amount: z.string().min(1).optional(),
  month: z.string().datetime().or(z.coerce.date()).optional(),
});

// Reports
export const monthlyReportSchema = z.object({
  familyId: z.string(),
  month: z.string().datetime().or(z.coerce.date()),
});

export const comparisonReportSchema = z.object({
  familyId: z.string(),
  startMonth: z.string().datetime().or(z.coerce.date()),
  endMonth: z.string().datetime().or(z.coerce.date()),
});

export const exportReportSchema = z.object({
  familyId: z.string(),
  type: z.enum(["CSV", "PDF"]),
  startDate: z.string().datetime().or(z.coerce.date()),
  endDate: z.string().datetime().or(z.coerce.date()),
  categoryId: z.string().optional().nullable(),
});

// Password reset
export const forgotPasswordSchema = z.object({
  email: z.string().email("E-mail inválido"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, "Token é obrigatório"),
  password: z.string().min(6, "Senha deve ter pelo menos 6 caracteres"),
});
