# 📋 Plano de Projeto: CtrlFin — Controle Financeiro Familiar (SaaS)

---

## 1. Visão Geral

**CtrlFin** é um SaaS de controle financeiro familiar multi-usuários e multi-tenant. Cada família/ grupo possui seu próprio espaço isolado, onde membros podem gerenciar contas a pagar, receitas, orçamentos e visualizar relatórios consolidados. A plataforma terá login social, convites por e-mail, dashboard mobile-first e suporte a instalação como app Android/iOS.

---

## 2. Objetivos

- [ ] Fornecer visão clara da saúde financeira familiar em tempo real
- [ ] Multi-usuários com permissões (admin, membro, visualizador)
- [ ] Multi-tenant: cada família é isolada e independente
- [ ] Múltiplas formas de login e convite
- [ ] Mobile-first com possibilidade de app nativo
- [ ] Alertas de vencimento e status de pagamento
- [ ] Relatórios e exportações
- [ ] Infraestrutura serverless (Vercel + Neon)

---

## 3. Stack Tecnológica

| Camada | Tecnologia | Motivo |
|--------|-----------|--------|
| **Framework** | Next.js 14 (App Router) | SSR, rotas API, deploy Vercel nativo |
| **Linguagem** | TypeScript | Tipagem forte, menor chance de bugs |
| **Estilização** | Tailwind CSS | Rapidez, mobile-first, design consistente |
| **Componentes UI** | shadcn/ui + Lucide icons | Componentes acessíveis e customizáveis |
| **ORM** | Prisma | Migrations, typesafe, Neon-friendly |
| **Banco de dados** | Neon (PostgreSQL) | Serverless Postgres, integração direta com Vercel |
| **Autenticação** | NextAuth (Auth.js) | Multi-provider, JWT, Prisma Adapter |
| **Formulários** | React Hook Form + Zod | Validação robusta |
| **Gráficos** | Recharts | Dashboard visual |
| **Mobile** | Capacitor / Expo | Build Android e iOS a partir do web |
| **Deploy** | Vercel | CI/CD automático, previews |
| **Monitoramento** | Vercel Analytics + Sentry | Performance e erros |

---

## 4. Modelo de Dados

### Entidades principais

```
User (usuário global)
  ├── Accounts (OAuth/credentials)
  ├── Sessions
  └── FamilyMember (N:N com Family)

Family (tenant/família)
  ├── FamilyMember (usuários da família com papéis)
  ├── FinancialAccount (contas bancárias/cartões)
  ├── Category (categorias de receita/despesa)
  ├── Transaction (lançamentos)
  ├── Budget (orçamento por categoria/mês)
  └── Invitation (convites pendentes)

FinancialAccount
  └── Transaction

Category (suporte a hierarquia)
  ├── parent (auto-referência)
  └── children

Transaction (suporte a recorrência e parcelas)
  ├── parent (auto-referência para parcelas)
  └── children
```

### Relacionamentos detalhados

- **User ↔ Family**: N:N via `FamilyMember`
- **Family → FinancialAccount**: 1:N
- **Family → Category**: 1:N
- **Family → Transaction**: 1:N
- **FinancialAccount → Transaction**: 1:N
- **Category → Transaction**: 1:N
- **Transaction → Transaction**: 1:N (parcelas)
- **Family → Budget**: 1:N
- **Family → Invitation**: 1:N

---

## 5. Perfis e Permissões

| Papel | Descrição | Acesso |
|-------|-----------|--------|
| **ADMIN** | Administrador da plataforma | Acesso ao painel admin, todas as famílias |
| **FAMILY_ADMIN** | Administrador da família | Gerencia membros, convites, todas as contas |
| **MEMBER** | Membro da família | CRUD de transações, visualiza relatórios |
| **VIEWER** | Visualizador | Somente leitura dos dados da família |

---

## 6. Funcionalidades por Módulo

### 6.1 Autenticação e Usuários
- [x] Registro com e-mail/senha
- [x] Login com Google
- [x] Login com GitHub
- [x] Login com Apple
- [x] Recuperação de senha
- [x] Edição de perfil
- [x] Upload de avatar

### 6.2 Famílias e Convites
- [x] Criar família
- [x] Convidar membros por e-mail
- [x] Token de convite com prazo de validade
- [x] Aceitar/recusar convite
- [x] Remover membros
- [x] Alterar papel de membro
- [x] Sair da família
- [x] Excluir família (apenas admin)

### 6.3 Contas Financeiras
- [x] Criar conta (corrente, poupança, cartão, dinheiro, investimento)
- [x] Editar conta (nome, tipo, cor)
- [x] Excluir conta (com validação de transações)
- [x] Listar contas com saldo atual
- [x] Transferir entre contas
- [x] Histórico de saldo

### 6.4 Categorias
- [x] Criar categoria (receita ou despesa)
- [x] Criar subcategorias (hierarquia)
- [x] Editar/Excluir categoria
- [x] Cores e ícones
- [x] Categorias padrão na criação da família

### 6.5 Transações
- [x] Criar transação (despesa/receita)
- [x] Editar transação
- [x] Excluir transação
- [x] Marcar como paga/recebida
- [x] Data de vencimento e pagamento
- [x] Valor previsto e valor pago
- [x] Anexar comprovante (imagem/PDF)
- [x] Recorrência (nenhuma, mensal, anual, semanal)
- [x] Parcelamento (gerar N transações filhas)
- [x] Filtros (mês, categoria, conta, status, tipo)
- [x] Busca por descrição
- [x] Ordenação

### 6.6 Dashboard
- [x] Cards de resumo:
  - Saldo total
  - Receitas do mês
  - Despesas do mês
  - Contas pendentes
- [x] Gráfico de evolução mensal (receitas vs despesas)
- [x] Gráfico de despesas por categoria
- [x] Lista de contas próximas do vencimento
- [x] Status das contas (pagas/pendentes)

### 6.7 Relatórios
- [x] Relatório mensal por categoria
- [x] Comparativo mês a mês
- [x] Exportação CSV
- [x] Exportação PDF
- [x] Relatório de contas pendentes
- [x] Relatório de receitas vs despesas
- [x] Filtros de data

### 6.8 Alertas e Notificações
- [x] Notificação de vencimento próximo (3 dias antes)
- [x] Notificação de saldo negativo
- [x] Notificação de orçamento excedido
- [x] Push notifications (mobile)
- [x] E-mail de resumo semanal/mensal (opcional)

### 6.9 Admin da Plataforma
- [x] Painel admin
- [x] Listar todas as famílias
- [x] Gerenciar usuários
- [x] Estatísticas globais
- [x] Logs de acesso

---

## 7. Telas e Rotas

### Rotas públicas
| Rota | Descrição |
|------|-----------|
| `/` | Landing page |
| `/login` | Login |
| `/register` | Cadastro |
| `/invite/[token]` | Aceitar convite |

### Rotas autenticadas
| Rota | Descrição |
|------|-----------|
| `/dashboard` | Dashboard principal |
| `/transactions` | Lista de transações |
| `/transactions/new` | Nova transação |
| `/transactions/[id]/edit` | Editar transação |
| `/accounts` | Contas financeiras |
| `/accounts/new` | Nova conta |
| `/accounts/[id]/edit` | Editar conta |
| `/accounts/transfer` | Transferência |
| `/reports` | Relatórios |
| `/family` | Gerenciar família |
| `/family/invite` | Convidar membros |
| `/family/members` | Membros da família |
| `/profile` | Perfil do usuário |
| `/admin` | Painel admin |
| `/admin/users` | Gerenciar usuários |
| `/admin/families` | Gerenciar famílias |

### API Routes
```
POST   /api/auth/[...nextauth]        # NextAuth
POST   /api/auth/register             # Registro
POST   /api/auth/forgot-password      # Recuperar senha
POST   /api/auth/reset-password       # Resetar senha

GET    /api/families                  # Listar famílias do usuário
POST   /api/families                  # Criar família
GET    /api/families/[id]             # Detalhes da família
PUT    /api/families/[id]             # Atualizar família
DELETE /api/families/[id]             # Excluir família
POST   /api/families/[id]/invite      # Convidar membro
POST   /api/families/[id]/members     # Remover/alterar membro
POST   /api/invite/accept             # Aceitar convite

GET    /api/accounts                  # Listar contas
POST   /api/accounts                  # Criar conta
PUT    /api/accounts/[id]             # Atualizar conta
DELETE /api/accounts/[id]             # Excluir conta
POST   /api/accounts/transfer         # Transferência

GET    /api/categories                # Listar categorias
POST   /api/categories                # Criar categoria
PUT    /api/categories/[id]           # Atualizar categoria
DELETE /api/categories/[id]           # Excluir categoria

GET    /api/transactions              # Listar transações (com filtros)
POST   /api/transactions              # Criar transação
PUT    /api/transactions/[id]         # Atualizar transação
DELETE /api/transactions/[id]         # Excluir transação
POST   /api/transactions/[id]/pay     # Marcar como paga
POST   /api/transactions/recurring    # Gerar recorrências

GET    /api/budgets                   # Listar orçamentos
POST   /api/budgets                   # Criar/atualizar orçamento
GET    /api/budgets/[id]              # Detalhes do orçamento

GET    /api/reports/monthly           # Relatório mensal
GET    /api/reports/comparison        # Comparativo
GET    /api/reports/categories        # Por categoria
GET    /api/reports/export            # Exportar CSV/PDF
```

---

## 8. Estrutura do Projeto

```
ctrlfin/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   ├── register/page.tsx
│   │   │   └── layout.tsx
│   │   ├── (dashboard)/
│   │   │   ├── dashboard/page.tsx
│   │   │   ├── transactions/page.tsx
│   │   │   ├── transactions/new/page.tsx
│   │   │   ├── accounts/page.tsx
│   │   │   ├── reports/page.tsx
│   │   │   ├── family/page.tsx
│   │   │   ├── profile/page.tsx
│   │   │   └── layout.tsx
│   │   ├── (admin)/
│   │   │   ├── admin/page.tsx
│   │   │   ├── admin/users/page.tsx
│   │   │   ├── admin/families/page.tsx
│   │   │   └── layout.tsx
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/route.ts
│   │   │   ├── auth/register/route.ts
│   │   │   ├── families/route.ts
│   │   │   ├── accounts/route.ts
│   │   │   ├── transactions/route.ts
│   │   │   ├── reports/route.ts
│   │   │   └── ...
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── ui/                      # Componentes reutilizáveis
│   │   │   ├── button.tsx
│   │   │   ├── input.tsx
│   │   │   ├── card.tsx
│   │   │   ├── modal.tsx
│   │   │   ├── dropdown.tsx
│   │   │   └── ...
│   │   ├── layout/
│   │   │   ├── header.tsx
│   │   │   ├── bottom-nav.tsx
│   │   │   └── sidebar.tsx
│   │   ├── auth-provider.tsx
│   │   ├── transaction-form.tsx
│   │   ├── account-card.tsx
│   │   └── dashboard-charts.tsx
│   ├── lib/
│   │   ├── prisma.ts
│   │   ├── auth.ts
│   │   ├── utils.ts
│   │   ├── validations.ts
│   │   └── helpers.ts
│   ├── types/
│   │   └── next-auth.d.ts
│   └── prisma/
│       └── schema.prisma
├── .env.example
├── .env.local
├── next.config.js
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

---

## 9. Design e Mobile

### Abordagem
- **Mobile-first**: Layout otimizado para telas pequenas (375px+)
- **Touch-friendly**: Botões com área mínima de 44x44px
- **Navegação inferior**: Bottom nav com 5 ícones
- **Safe areas**: Respeita notch e home indicator
- **Dark mode**: Suporte completo
- **Gestos**: Swipe em listas, pull to refresh

### Design System
- **Cores primárias**: Azul (#3B82F6) - confiança, financeiro
- **Cores de alerta**: Verde (sucesso), Amarelo (atenção), Vermelho (perigo)
- **Tipografia**: Inter (system font stack)
- **Espaçamento**: Múltiplos de 4px
- **Bordas**: Arredondadas (8px-16px)
- **Sombras**: Sutis, elevação hierárquica

### Preparação para App Nativo
- **Capacitor** para build Android/iOS
- **PWA** com manifest e service worker
- **Push notifications** via Firebase Cloud Messaging
- **Biometria** para login (opcional)

---

## 10. Segurança

- [ ] HTTPS obrigatório (Vercel fornece automaticamente)
- [ ] Senhas com bcrypt (salt rounds: 12)
- [ ] JWT com assinatura segura
- [ ] Rate limiting nas APIs
- [ ] Validação de entrada em todas as rotas
- [ ] Row-level security via middleware (filtro por familyId)
- [ ] CORS configurado
- [ ] Tokens de convite com expiração
- [ ] Upload de arquivos com validação de tipo e tamanho
- [ ] Sanitização de dados antes de salvar no banco
- [ ] Proteção contra SQL injection (Prisma cuida disso)
- [ ] Headers de segurança (CSP, X-Frame-Options)

---

## 11. Infraestrutura

### Vercel
- Deploy automático via Git
- Preview deployments para branches
- Environment variables
- Edge Functions para rotas críticas
- Analytics e Speed Insights

### Neon
- Banco PostgreSQL serverless
- Connection pooling automático
- Branching para desenvolvimento
- Backup automático
- Monitoramento

### CI/CD
```
Push → Vercel Preview → Testes → Deploy Produção
```

---

## 12. Roadmap de Implementação

### Fase 1 — Fundação (Semana 1-2)
1. Configurar projeto Next.js + Tailwind
2. Configurar Prisma + Neon
3. Implementar autenticação (NextAuth)
4. Criar estrutura de pastas
5. Design system base (cores, tipografia, componentes)

### Fase 2 — Core Multi-tenant (Semana 3-4)
1. CRUD de famílias
2. Sistema de convites
3. Middleware de permissões
4. CRUD de contas financeiras
5. CRUD de categorias

### Fase 3 — Transações (Semana 5-6)
1. CRUD de transações
2. Filtros e busca
3. Recorrência e parcelas
4. Anexos
5. Marcar como paga

### Fase 4 — Dashboard e Relatórios (Semana 7-8)
1. Dashboard com cards de resumo
2. Gráficos (evolução, categorias)
3. Relatórios mensais
4. Exportação CSV/PDF
5. Alertas

### Fase 5 — Polimento (Semana 9-10)
1. Refinamento do design
2. Animações e transições
3. Otimização de performance
4. Testes manuais
5. Dark mode

### Fase 6 — Mobile e Deploy (Semana 11-12)
1. Configurar Capacitor
2. Testes em dispositivo
3. Build Android/iOS
4. Deploy em produção
5. Documentação

---

## 13. Métricas de Sucesso

- Tempo de carregamento da página < 2s
- Lighthouse score > 90
- 100% das APIs tipadas
- Cobertura de testes > 80%
- Uptime > 99.9%

---

## 14. Próximos Passos (Para aprovação)

Antes de iniciar a implementação, preciso que você:

1. ✅ Aprove este plano geral
2. 🎨 Defina preferências de design (cores, logo)
3. 📊 Confirme se a modelagem de dados está correta
4. 📱 Decida se quer app nativo imediatamente ou só web primeiro
5. 🚀 Forneça as credenciais do Neon e OAuth quando estiver pronto

---

**Quer fazer ajustes no plano antes de eu começar a codificar?** 🛠️
