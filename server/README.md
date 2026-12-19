# Finance App — Backend (`@projeto-investimento/server`)

API RESTful responsável pela autenticação, persistência no **Microsoft SQL Server**, sincronização de dados bancários via **Open Finance (Pluggy / Pluggy Passport)**, controle do limite de **5 bancos por usuário** e consolidação de contexto para futuro **Agente de IA**.

---

## Tecnologias Principais

- **Runtime:** Node.js (`v22+`, ES Modules)
- **Framework HTTP:** Fastify `v5`
- **Linguagem:** TypeScript (strict mode)
- **Banco de Dados:** Microsoft SQL Server (`mssql` + driver nativo `msnodesqlv8` via ODBC Driver 18)
- **Validação:** Zod `v4`
- **Segurança:** Hash de senha com `node:crypto` (`scrypt` + `timingSafeEqual`) e autenticação `JWT` (`HS256`)
- **Integração Open Finance:** API Pluggy (`https://api.pluggy.ai`, compatível com `GET /v2/transactions` e carteira pessoal **Pluggy Passport**)

---

## Estrutura de Pastas

```text
server/
├── src/
│   ├── data/
│   │   └── banks-catalog.ts             # Catálogo oficial de bancos e resolução automática de conectores
│   ├── database/
│   │   ├── connection.ts                # Pool de conexão SQL Server (Windows Trusted Connection)
│   │   ├── schema.sql                   # DDL idempotente das 8 tabelas do sistema
│   │   └── migrate.ts                   # Executor automático/manual de migrations
│   ├── env/
│   │   └── index.ts                     # Validação tipada de variáveis de ambiente com Zod
│   ├── lib/
│   │   └── security.ts                  # Hash scrypt e assinatura/validação de tokens JWT
│   ├── plugins/
│   │   ├── auth.ts                      # Middleware preHandler requireAuth (Bearer Token)
│   │   └── cors.ts                      # Controle de CORS para comunicação com o frontend
│   ├── routes/
│   │   ├── health.routes.ts             # Healthcheck da API
│   │   ├── database-health.routes.ts    # Healthcheck da conexão SQL Server
│   │   ├── auth.routes.ts               # Registro, login e perfil da sessão
│   │   ├── open-finance.routes.ts       # Conexão, sincronização Pluggy Passport e trava de 5 bancos
│   │   └── finance.routes.ts            # Painel consolidado, CRUD complementar e contexto para IA
│   ├── services/
│   │   ├── pluggy.client.ts             # Cliente REST Pluggy v1/v2 + gerador de modo Simulador Local
│   │   └── open-finance-sync.service.ts # Upsert transacional no SQL Server e limpeza de dados simulados
│   ├── types/
│   │   └── domain.ts                    # Tipagens de domínio compartilhadas
│   ├── app.ts                           # Construção da instância Fastify
│   └── server.ts                        # Inicialização com verificação de schema e graceful shutdown
├── package.json
└── tsconfig.json
```

---

## Variáveis de Ambiente (`server/.env`)

Crie um arquivo `server/.env` seguindo o modelo abaixo (nunca versione suas chaves reais):

```env
NODE_ENV=development
HOST=127.0.0.1
PORT=3333

DB_SERVER=localhost
DB_DATABASE=FinanceApp

JWT_SECRET=sua_chave_secreta_com_pelo_menos_16_caracteres
CORS_ORIGIN=http://localhost:5173

OPEN_FINANCE_MAX_BANKS=5
PLUGGY_API_URL=https://api.pluggy.ai
PLUGGY_CLIENT_ID=
PLUGGY_CLIENT_SECRET=

# Opcional: mapeamento direto dos itemIds autorizados no Pluggy Passport (codigo:itemId separados por vírgula)
PLUGGY_PASSPORT_ITEMS=
```

### Modos de Operação Open Finance

1. **`LOCAL_SIMULATOR` (automático quando `PLUGGY_CLIENT_ID` está vazio):** Permite desenvolver e testar todo o fluxo de conexão de até 5 bancos offline, populando contas, cartões, parcelas e investimentos realistas.
2. **`PLUGGY_LIVE` (automático quando `PLUGGY_CLIENT_ID` e `PLUGGY_CLIENT_SECRET` estão preenchidos):** Conecta diretamente na API real da Pluggy, sincronizando saldos, faturas, investimentos e transações reais (`GET /v2/transactions`) e removendo automaticamente eventuais registros antigos de simulação (`sim_*`).

---

## Modelagem do Banco de Dados (`FinanceApp`)

O arquivo [`src/database/schema.sql`](./src/database/schema.sql) gerencia **8 tabelas** no SQL Server (todos os valores monetários são armazenados em **centavos `BIGINT`** para precisão exata):

| Tabela | Responsabilidade |
| :--- | :--- |
| `dbo.users` | Credenciais (`password_hash`), e-mail, `username` e limite individual (`max_bank_connections = 5`) |
| `dbo.bank_connections` | Vínculo entre usuário e instituição (`bank_code`, `pluggy_item_id`, `provider`, `status`, `last_synced_at`) |
| `dbo.bank_accounts` | Contas correntes/poupança/pagamento e saldos em centavos (`origin`: `OPEN_FINANCE` ou `MANUAL`) |
| `dbo.credit_cards` | Cartões, limites totais/usados, fatura atual, dia de fechamento e vencimento |
| `dbo.income_sources` | Fontes de renda recorrentes ou detectadas via sincronização |
| `dbo.installment_purchases` | Compras parceladas detectadas nos metadados do cartão (`installmentNumber`/`totalInstallments`) ou manuais |
| `dbo.investments` | Aplicações financeiras (CDB, Tesouro, Fundos, Ações, FIIs), valor aplicado, saldo atual e vencimento |
| `dbo.transactions` | Histórico unificado de entradas (`INCOME`) e saídas (`EXPENSE`) para extrato e leitura do Agente de IA |

---

## Principais Rotas da API

### Saúde e Infraestrutura
- `GET /health` — Status do servidor Fastify.
- `GET /health/database` — Testa a conexão ativa com o SQL Server (`FinanceApp`).

### Autenticação
- `POST /auth/register` — Cria conta, valida limite inicial de até 5 bancos e retorna `token` JWT.
- `POST /auth/login` — Autentica por `username` ou `email` + `password` e retorna `token` JWT.
- `GET /auth/me` *(Bearer)* — Retorna dados do usuário logado, bancos conectados e vagas restantes.

### Open Finance
- `GET /open-finance/status` *(Bearer)* — Informa modo atual (`PLUGGY_LIVE` ou `LOCAL_SIMULATOR`), vagas restantes e bancos disponíveis no Passport.
- `POST /open-finance/passport/sync` *(Bearer)* — Sincroniza em lote todos os bancos autorizados no `PLUGGY_PASSPORT_ITEMS` (respeitando o teto de 5 bancos).
- `POST /open-finance/connect-token` *(Bearer)* — Gera `accessToken` para abertura do widget Pluggy Connect.
- `POST /open-finance/connections` *(Bearer)* — Conecta uma nova instituição (via `pluggyItemId`, mapeamento Passport ou simulador), bloqueando a 6ª conexão com `403 Forbidden`.
- `POST /open-finance/connections/:bankCode/sync` *(Bearer)* — Re-sincroniza sob demanda uma instituição já conectada.
- `DELETE /open-finance/connections/:bankCode` *(Bearer)* — Desconecta o banco no SQL Server local (preservando a conexão original no Pluggy Passport).

### Consolidação Financeira e IA
- `GET /finance/overview` *(Bearer)* — Retorna KPIs consolidados (patrimônio líquido, saldos, investimentos, faturas) + listas completas de contas, cartões, rendas, parcelas, investimentos e transações recentes.
- `POST /finance/transactions` & `DELETE /finance/transactions/:id` *(Bearer)* — Registro de despesas/receitas planejadas manuais.
- `PUT /finance/banks/:bankCode/account` & rotas `/incomes`, `/cards`, `/installments`, `/investments` *(Bearer)* — Persistência complementar por instituição.
- `GET /finance/ai-context` *(Bearer)* — Payload enxuto e agrupado (gastos por categoria, parcelas ativas, uso de cartões e alocação de ativos) pronto para consumo por LLMs / Agente de IA.

---

## Scripts do Backend

```bash
# Desenvolvimento com hot-reload
npm run dev

# Aplicar/verificar tabelas manualmente no SQL Server
npm run db:migrate

# Checagem estrita de tipos TypeScript
npm run typecheck

# Build para produção (gera dist/)
npm run build
```
