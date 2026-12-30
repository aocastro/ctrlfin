# Relatório de QA - CtrlFin
**Data:** 29/12/2026
**Ambiente:** https://ctrlfin.vercel.app
**Executor:** Playwright E2E + QA Engineer
**Status:** ❌ FALHOU — Bugs críticos bloqueiam autenticação

---

## Resumo dos Testes

| TC | Descrição | Resultado |
|----|-----------|-----------|
| TC01 | Login page carrega | ✅ PASS |
| TC02 | Login com credenciais válidas | ❌ FAIL |
| TC03 | Dashboard carrega | ❌ FAIL |
| TC04 | Página Transações carrega | ✅ PASS |
| TC05 | Página Contas carrega | ✅ PASS |
| TC06 | Página Relatórios carrega | ✅ PASS |
| TC07 | Layout/Sidebar navigation check | ❌ FAIL |
| TC08 | Full page responsive screenshot | ❌ FAIL |
| TC09 | Verificar 500 errors no login | ✅ PASS (detectou 500) |
| TC10 | Console errors check | ✅ PASS (detectou erros) |

**Resultado final: 6 ✅ / 10 ❌**

---

## Bugs Encontrados

### BUG #1 — CRÍTICO: Login retorna 500 e página em branco
**Severidade:** CRITICAL
**Prioridade:** P0 — Bloqueia todo acesso autenticado

**Descrição:**
Após submeter o formulário de login com credenciais válidas (`admin@ctrlfin.com` / `admin123`), o sistema retorna HTTP 500. O usuário é redirecionado para `/api/auth/error`. A página fica completamente em branco (body hidden). Console mostra múltiplos erros:
```
Unexpected end of JSON input (errors.authjs.dev#autherror)
Failed to load resource: the server responded with a status of 500 ()
```

**Evidência:**
- Screenshot: `playwright-screenshots/03-after-login.png` — página em branco
- URL capturada: `https://ctrlfin.vercel.app/api/auth/error`
- Console errors: 5 ocorrências do mesmo erro 500

**Causa raiz:**
O NextAuth está configurado com `session: { strategy: "jwt" }` (usa JWT), mas a função auxiliar `src/lib/auth.ts` tenta ler o cookie `next-auth.session-token` que é exclusivo da estratégia de sessão por banco de dados. Com JWT strategy, o cookie tem formato `next-auth.session-token` mas o conteúdo é o JWT encriptado, não um token de sessão do banco. A função `auth()` falha ao fazer lookup no Prisma `Session.findUnique()` com um token JWT como se fosse um `sessionToken` de banco, causando o 500.

**Arquivos envolvidos:**
- `src/lib/auth.ts:6` — lê cookie `next-auth.session-token`
- `src/lib/auth.ts:13` — faz `prisma.session.findUnique()` com o cookie
- `src/app/api/auth/[...nextauth]/route.ts:11` — configura `strategy: "jwt"`

**Sugestão de fix:**
```typescript
// src/lib/auth.ts — trocar para usar o helper oficial do NextAuth
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";

export async function auth() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return null;
    return session;
  } catch {
    return null;
  }
}
```

E extrair a config do NextAuth para `src/lib/authOptions.ts` para ser reutilizada.

---

### BUG #2 — CRÍTICO: Dashboard e páginas protegidas retornam body hidden (500 no SSR)
**Severidade:** CRITICAL
**Prioridade:** P0 — Falhas em cascata após Bug #1

**Descrição:**
Os testes TC02, TC03, TC07, TC08 falham com `body hidden`. Como o login falha, o cookie de sessão nunca é criado. Quando o teste acessa `/dashboard` diretamente, o servidor Next.js faz SSR e chama `auth()` que falha, retornando uma resposta 500 → body hidden.

**Evidência:**
- TC02: URL → `/api/auth/error`, body hidden
- TC03: body hidden em /dashboard
- TC07/TC08: body hidden em qualquer página após login falho

**Causa raiz:** Cascata do Bug #1. Sem cookie de sessão válido, todas as páginas protegidas quebram.

---

### BUG #3 — UI: Tailwind/CSS não carrega em páginas protegidas (estilo default do browser)
**Severidade:** MEDIUM
**Prioridade:** P2 — Afeta experiência do usuário

**Descrição:**
Na página Relatórios (`/reports`), a UI aparece sem estilos aplicados — links azuis sublinhados padrão do browser, ícones aparecem como boxes/caracteres (□), tipografia sem formatação.

**Evidência:**
- Screenshot: `playwright-screenshots/TC06-reports.png`
- Navegação duplicada no topo E no rodapé da página
- Ícones renderizados como caracteres □ ao invés de ícones SVG/Lucide
- Layout quebrado, sem espaçamento, cores ou sombras

**Causa raiz:** Possível problema no carregamento do CSS em páginas do App Router, ou componente de layout não está aplicando classes corretamente. A duplicação da navbar sugere que o layout pode estar renderizando componentes de navegação múltiplas vezes.

---

### BUG #4 — UX: Navegação duplicada na página Relatórios
**Severidade:** MEDIUM
**Prioridade:** P2

**Descrição:**
A barra de navegação aparece tanto no topo quanto no final da página Relatórios, indicando duplicação de componente de layout ou renderização em cascata.

**Evidência:**
- Screenshot: `playwright-screenshots/TC06-reports.png` — navbar visível no topo e no rodapé

**Arquivos suspeitos:**
- `src/app/(dashboard)/dashboard/page.tsx` e subpáginas
- Componentes de layout em `src/components/layout/`

---

### BUG #5 — INFRA: Variável AUTH_URL apontando para localhost em produção
**Severidade:** HIGH
**Prioridade:** P1 — Pode causar redirects errados

**Descrição:**
`.env.local` contém `AUTH_URL="http://localhost:3000"` e `NEXT_PUBLIC_APP_URL="http://localhost:3000"`. Se essas variáveis forem deployadas para o Vercel, callbacks do NextAuth podem redirecionar para localhost.

**Arquivo:** `.env.local:8,19`

**Sugestão:** Garantir que no Vercel essas variáveis apontem para `https://ctrlfin.vercel.app`.

---

## Plano de Ação Recomendado

1. **P0 (hoje):** Corrigir `src/lib/auth.ts` usando `getServerSession()` ao invés de Prisma direto — resolve Bug #1, #2
2. **P1:** Verificar variáveis de ambiente no Vercel — resolve Bug #5
3. **P2:** Investigar carregamento de CSS/Tailwind em páginas protegidas — resolve Bug #3
4. **P2:** Corrigir navegação duplicada — resolve Bug #4
5. **P3:** Rodar novamente o teste completo após fixes

---

## Screenshots Capturados

| Arquivo | Contexto |
|---------|----------|
| `playwright-screenshots/TC01-login-page.png` | Página de login carregando |
| `playwright-screenshots/03-after-login.png` | Página em branco após login (Bug #1) |
| `playwright-screenshots/TC04-transactions.png` | Página Transações OK |
| `playwright-screenshots/TC05-accounts.png` | Página Contas OK |
| `playwright-screenshots/TC06-reports.png` | Página Relatórios com bugs visuais |
| `playwright-screenshots/TC07-sidebar.png` | Dashboard (body hidden) |
| `playwright-screenshots/TC08-full-page.png` | Full page (body hidden) |

---

*Relatório gerado automaticamente por Playwright E2E — QA-Playwright DONE*
