# Finance app - Backend

API REST do projeto Finance APP, responsavel por autenticacao, persistencia financeira no Microsoft SQL Server, sincronizacao Open Finance com Pluggy e comunicacao com o microsservico de IA.

Tecnologias principais:

- Node.js 22+
- Fastify 5
- TypeScript 7
- Zod 4
- Microsoft SQL Server
- `mssql/msnodesqlv8`
- ODBC Driver 18 for SQL Server
- Pluggy API
- FastAPI/Python para o agente de IA

Por padrao, a API roda em `http://127.0.0.1:3333`.

---

## Sumario

- [Arquitetura](#arquitetura)
- [Estrutura de arquivos](#estrutura-de-arquivos)
- [Requisitos](#requisitos)
- [Configuracao](#configuracao)
- [Execucao](#execucao)
- [Banco de dados](#banco-de-dados)
- [Autenticacao](#autenticacao)
- [Referencia de endpoints](#referencia-de-endpoints)
- [Open Finance](#open-finance)
- [Integracao com IA](#integracao-com-ia)
- [Seguranca](#seguranca)
- [Erros](#erros)
- [Scripts](#scripts)
- [Build e producao](#build-e-producao)

## Arquitetura

```text
Cliente React
     |
     | HTTP + Authorization: Bearer <JWT>
     v
Fastify 5
     |
     +--> SQL Server via pool mssql/msnodesqlv8
     |
     +--> Pluggy API
     |
     +--> Agente Python FastAPI :8000
              |
              +--> Gemini
              +--> Banco Central
              +--> B3
              +--> Pesquisa Web
              +--> SQL Server
```

A aplicacao inicia em `src/server.ts`, constroi o servidor em `src/app.ts`, executa o schema idempotente e abre a porta configurada.

O shutdown trata `SIGINT` e `SIGTERM`, fecha o servidor Fastify e encerra o pool do SQL Server.

## Estrutura de arquivos

```text
server/
├── src/
│   ├── app.ts                         # Montagem do Fastify e registro das rotas
│   ├── server.ts                      # Startup, migrations e shutdown
│   ├── ai/
│   │   ├── bank-products-knowledge.ts
│   │   └── financial-advisor.service.ts
│   ├── controllers/
│   ├── data/
│   │   └── banks-catalog.ts           # Catalogo e nomes de bancos
│   ├── database/
│   │   ├── connection.ts              # Pool com Trusted_Connection
│   │   ├── migrate.ts                 # Executor do schema
│   │   ├── rebuild-installments.ts
│   │   └── schema.sql                 # DDL idempotente
│   ├── env/
│   │   └── index.ts                   # Validacao Zod do ambiente
│   ├── lib/
│   │   └── security.ts                # Scrypt e JWT HS256
│   ├── middlewares/
│   ├── plugins/
│   │   ├── auth.ts                    # PreHandler requireAuth
│   │   └── cors.ts                    # CORS por origem
│   ├── repositories/
│   ├── routes/
│   │   ├── auth.routes.ts
│   │   ├── open-finance.routes.ts
│   │   ├── finance.routes.ts
│   │   ├── ai-proxy.routes.ts
│   │   ├── health.routes.ts
│   │   └── database-health.routes.ts
│   ├── schemas/
│   ├── services/
│   │   ├── pluggy.client.ts
│   │   ├── open-finance-sync.service.ts
│   │   └── installments-rebuild.service.ts
│   ├── types/
│   └── utils/
├── .env.example
├── package.json
└── tsconfig.json
```

## Requisitos

- Node.js 22 ou superior.
- npm.
- Microsoft SQL Server.
- ODBC Driver 18 for SQL Server.
- Banco `FinanceApp`, ou outro configurado em `DB_DATABASE`.
- Permissao da conta Windows no SQL Server.
- Pluggy opcional para dados reais.
- Agente Python opcional na porta 8000.

## Configuracao

Na pasta `server`, crie o arquivo `.env`:

```powershell
copy .env.example .env
```

### Variaveis

| Variavel | Obrigatoria | Padrao | Descricao |
| --- | --- | --- | --- |
| `NODE_ENV` | Nao | `development` | `development`, `test` ou `production` |
| `HOST` | Nao | `127.0.0.1` | Interface do servidor Fastify |
| `PORT` | Nao | `3333` | Porta HTTP da API |
| `DB_SERVER` | Sim | - | Servidor ou instancia do SQL Server |
| `DB_DATABASE` | Sim | - | Banco usado pela aplicacao |
| `JWT_SECRET` | Sim | - | Secret HMAC; minimo de 16 caracteres |
| `CORS_ORIGIN` | Nao | `http://localhost:5173` | Origem ou origens separadas por virgula |
| `OPEN_FINANCE_MAX_BANKS` | Nao | `5` | Limite individual, entre 1 e 10 |
| `PLUGGY_API_URL` | Nao | `https://api.pluggy.ai` | URL da API Pluggy |
| `PLUGGY_CLIENT_ID` | Nao | vazio | Client ID da Pluggy |
| `PLUGGY_CLIENT_SECRET` | Nao | vazio | Client secret da Pluggy |
| `PLUGGY_PASSPORT_ITEMS` | Nao | vazio | Mapa `banco:itemId`, separado por virgula |
| `AI_AGENT_URL` | Nao | `http://127.0.0.1:8000` | URL do microsservico Python |

As variaveis `GEMINI_API_KEY`, `GEMINI_MODEL`, `AI_AGENT_NAME` e `AI_AGENT_PORT` tambem podem ficar no `server/.env`, pois o agente Python a le como fallback.

Exemplo minimo:

```env
NODE_ENV=development
HOST=127.0.0.1
PORT=3333

DB_SERVER=localhost
DB_DATABASE=FinanceApp

JWT_SECRET=troque-por-um-secret-longo-e-aleatorio
CORS_ORIGIN=http://localhost:5173

OPEN_FINANCE_MAX_BANKS=5
AI_AGENT_URL=http://127.0.0.1:8000
```

`server/.env` e `*.env` sao ignorados pelo Git. Nunca registre secrets reais.

### Conexao SQL Server

A API usa Windows Authentication:

```text
Trusted_Connection=Yes
Encrypt=Yes
TrustServerCertificate=Yes
```

O pool aceita ate 10 conexoes. Timeout de conexao e requisicao sao configurados em 15 segundos e 30 segundos respectivamente.

## Execucao

Na raiz do monorepo:

```bash
npm install
npm run dev:server
```

Diretamente na pasta:

```bash
npm run dev
```

Ao iniciar:

1. O arquivo `.env` e validado.
2. O schema SQL e executado.
3. O pool do SQL Server e criado sob demanda.
4. CORS e rotas sao registrados.
5. O Fastify inicia em `HOST:PORT`.

Healthchecks:

```bash
curl http://127.0.0.1:3333/health
curl http://127.0.0.1:3333/health/database
```

## Banco de dados

O schema esta em `src/database/schema.sql`. Ele usa `IF OBJECT_ID(...) IS NULL` e verificacoes `COL_LENGTH`, permitindo ser aplicado varias vezes.

### Tabelas

| Tabela | Responsabilidade |
| --- | --- |
| `dbo.users` | Usuario, senha, perfil, salario mensal e limite de bancos |
| `dbo.bank_connections` | Vinculo do usuario com uma instituicao |
| `dbo.bank_accounts` | Contas bancarias e saldos |
| `dbo.credit_cards` | Limites, faturas e dias de fechamento/vencimento |
| `dbo.income_sources` | Recebimentos e fontes de renda |
| `dbo.installment_purchases` | Compras parceladas |
| `dbo.investments` | Investimentos e produtos financeiros |
| `dbo.reserved_balances` | Cofrinhos e saldos reservados |
| `dbo.transactions` | Receitas e despesas unificadas |
| `dbo.fixed_expenses` | Despesas mensais fixas |
| `dbo.ai_memories` | Memorias persistentes do agente |
| `dbo.ai_chat_messages` | Historico de conversas |

Valores monetarios sao persistidos em centavos em colunas `BIGINT`. Isso evita acumular erros de ponto flutuante.

Outros padroes:

- IDs principais sao `UNIQUEIDENTIFIER` com `NEWID()`.
- Datas usam `DATE`; timestamps usam `DATETIME2`.
- Foreign keys principais removem dados vinculados com `ON DELETE CASCADE`.
- A combinacao usuario+banco e unica em `bank_connections`.
- Transacoes sincronizadas sao protegidas por indices em IDs externos da Pluggy.
- A delecao de um cartao tambem remove suas parcelas, evitando registros orfaos.

### Migracao manual

```bash
npm run db:migrate
```

O comando pode ser executado diretamente ou pela raiz:

```bash
npm run db:migrate --workspace server
```

## Autenticacao

### Senhas

As senhas usam `node:crypto.scrypt`:

```text
saltAleatorio:chaveDerivadaHexadecimal
```

A verificacao usa `timingSafeEqual`.

Requisitos no cadastro:

- Usuario com 3 a 30 caracteres.
- Apenas letras, numeros, ponto, hifen e underline no username.
- E-mail valido.
- Senha com 8 ou mais caracteres.
- Pelo menos uma maiuscula, uma minuscula e um numero.

### JWT

O projeto usa JWT proprio com HS256, sem dependencia externa:

```text
Authorization: Bearer <token>
```

Claims:

| Claim | Conteudo |
| --- | --- |
| `sub` | UUID do usuario |
| `username` | Nome de usuario |
| `email` | E-mail |
| `iat` | Hora de emissao Unix |
| `exp` | Emissao + 7 dias |

Rotas protegidas usam o preHandler `requireAuth`. Ao finalizar o middleware, `request.authUser` fica disponivel com `id`, `username` e `email`.

## Referencia de endpoints

Todas as respostas usam JSON.

### Formato padrao de erro

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "Descricao do erro"
}
```

### Saúde

| Metodo | Rota | Autenticacao | Resposta |
| --- | --- | --- | --- |
| `GET` | `/health` | Nao | Estado do processo |
| `GET` | `/health/database` | Nao | Banco, servidor, usuario e horario |

### Autenticacao

| Metodo | Rota | Autenticacao | Descricao |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Nao | Cria usuario e conexoes iniciais pendentes |
| `POST` | `/auth/login` | Nao | Aceita username ou e-mail |
| `GET` | `/auth/me` | Sim | Retorna perfil e bancos |
| `PATCH` | `/auth/profile` | Sim | Atualiza profissao, cargo e salario |

Exemplo de cadastro:

```json
{
  "username": "joao",
  "email": "joao@example.com",
  "password": "Senha123",
  "profession": "Desenvolvedor",
  "jobRole": "Backend",
  "monthlySalaryInCents": 500000,
  "banks": ["nubank", "inter"]
}
```

Exemplo de login:

```json
{
  "username": "joao@example.com",
  "password": "Senha123"
}
```

### Open Finance

| Metodo | Rota | Descricao |
| --- | --- | --- |
| `GET` | `/open-finance/status` | Modo, limite, vagas e catalogo |
| `POST` | `/open-finance/connect-token` | Gera token do Pluggy Connect |
| `POST` | `/open-finance/passport/sync` | Sincroniza os items configurados |
| `POST` | `/open-finance/connections` | Conecta ou sincroniza uma instituicao |
| `POST` | `/open-finance/connections/:bankCode/sync` | Atualiza uma instituicao |
| `DELETE` | `/open-finance/connections/:bankCode` | Desconecta uma instituicao |

Todos exigem Bearer JWT.

### Dashboard financeiro

| Metodo | Rota | Descricao |
| --- | --- | --- |
| `GET` | `/finance/overview` | Visao consolidada |
| `GET` | `/finance/ai-context` | Contexto agregado para IA |

`overview` agrega contas, cartoes, rendas, parcelas, investimentos, cofrinhos, transacoes recentes e despesas fixas.

### Movimentacoes

| Metodo | Rota | Descricao |
| --- | --- | --- |
| `POST` | `/finance/transactions` | Cria receita ou despesa manual |
| `DELETE` | `/finance/transactions/:id` | Remove apenas movimentacao manual |

Exemplo:

```json
{
  "bankCode": "nubank",
  "direction": "EXPENSE",
  "description": "Almoco",
  "category": "food",
  "amountInCents": 4590,
  "occurredOn": "2026-12-24",
  "notes": "Lancamento manual"
}
```

### Dados complementares por banco

| Metodo | Rota | Operacao |
| --- | --- | --- |
| `PUT` | `/finance/banks/:bankCode/account` | Criar/atualizar conta |
| `POST` | `/finance/banks/:bankCode/incomes` | Criar renda |
| `PUT` | `/finance/banks/:bankCode/incomes/:id` | Atualizar renda |
| `DELETE` | `/finance/banks/:bankCode/incomes/:id` | Remover renda |
| `POST` | `/finance/banks/:bankCode/cards` | Criar cartao |
| `PUT` | `/finance/banks/:bankCode/cards/:id` | Atualizar cartao |
| `DELETE` | `/finance/banks/:bankCode/cards/:id` | Remover cartao e parcelas |
| `POST` | `/finance/banks/:bankCode/installments` | Criar parcelamento |
| `PATCH` | `/finance/banks/:bankCode/installments/:id/progress` | Atualizar parcela atual |
| `POST` | `/finance/banks/:bankCode/investments` | Criar investimento |

### Despesas fixas

| Metodo | Rota | Operacao |
| --- | --- | --- |
| `POST` | `/finance/fixed-expenses` | Criar |
| `PUT` | `/finance/fixed-expenses/:id` | Atualizar |
| `PATCH` | `/finance/fixed-expenses/:id/status` | Ativar ou concluir |
| `DELETE` | `/finance/fixed-expenses/:id` | Remover |

Todas as rotas `/finance/*` exigem autenticacao.

### Proxy do agente

| Metodo | Rota | Descricao |
| --- | --- | --- |
| `GET` | `/ai/dashboard` | Dashboard financeiro do agente |
| `POST` | `/ai/chat` | Enviar mensagem |
| `DELETE` | `/ai/memories/:id` | Remover memoria |
| `DELETE` | `/ai/history` | Limpar historico |

## Open Finance

### Modo simulador

Quando `PLUGGY_CLIENT_ID` ou `PLUGGY_CLIENT_SECRET` estiverem vazios, o backend usa `LOCAL_SIMULATOR`.

Nesse modo:

- Conexoes funcionam sem contas reais.
- Dados ficticios sao gerados por banco.
- Um token de conexao simulada pode ser emitido.
- O fluxo de ate cinco bancos continua sendo aplicado.

### Modo Pluggy real

Com ambos os secrets configurados, o backend usa `PLUGGY_LIVE`.

O cliente:

1. Autentica em `/auth`.
2. Guarda a API key por ate 90 minutos.
3. Cria connect tokens em `/connect_token`.
4. Busca contas, cartoes, transacoes e investimentos dos items.
5. Normaliza os dados em centavos e datas ISO.
6. Persiste snapshots no SQL Server.

### Pluggy Passport

Configure os itemIds autorizados:

```env
PLUGGY_PASSPORT_ITEMS=inter:itemId1,nubank:itemId2
```

Use `POST /open-finance/passport/sync` para importar todos os items configurados respeitando o limite da conta.

O banco e resolvido pelo catalogo interno. A sincronizacao individual usa o itemId salvo na conexao ou o mapeamento do Passport.

### Limite de bancos

O limite vem de `users.max_bank_connections`, inicializado com `OPEN_FINANCE_MAX_BANKS`.

Um novo banco e permitido somente enquanto a quantidade atual for menor que o limite. Reconectar o mesmo banco nao consome uma nova vaga.

A resposta de limite usa `403`:

```json
{
  "statusCode": 403,
  "error": "Forbidden",
  "message": "Limite máximo de 5 bancos conectados atingido para esta conta.",
  "maxBanks": 5
}
```

### Exclusao

Ao desconectar:

- O registro e os dados dependentes sao removidos localmente no SQL Server.
- O item da Pluggy pode ser solicitado para exclusao quando aplicavel.
- A conta original no banco ou no Passport nao e manipulada diretamente.

## Integracao com IA

O backend faz proxy entre o frontend e o microsservico Python.

`AI_AGENT_URL` deve apontar para o FastAPI, por padrao `http://127.0.0.1:8000`.

Se o agente estiver offline ou iniciando, o proxy retorna `503 Service Unavailable`.

O contrato principal usa `user_id` interno extraido do JWT:

```text
GET  /ai/dashboard
POST /ai/chat
DELETE /ai/memories/:id
DELETE /ai/history
```

O payload de chat e:

```json
{
  "message": "Como posso organizar minha reserva de emergencia?"
}
```

O agente responde usando o snapshot financeiro, memoria persistente, BCB, B3 e Gemini, conforme configuracao.

## Seguranca

- Nao armazenar a chave Pluggy no frontend.
- Nao registrar valores reais de `JWT_SECRET`, `PLUGGY_CLIENT_ID`, `PLUGGY_CLIENT_SECRET` ou `GEMINI_API_KEY`.
- Usar `JWT_SECRET` aleatorio e longo em producao.
- Usar CORS restrito a dominios reais.
- Usar HTTPS em producao.
- Nunca solicitar senha bancaria, CVV ou numero completo de cartao.
- Validar todo corpo com Zod antes de consultar ou alterar dados.
- Filtrar dados por `authUser.id` em todas as consultas privadas.
- Permitir sincronizacao externa somente por operacoes Open Finance autenticadas.
- Rotacionar secrets expostos antes de publicar alteracoes no Git.

## Erros

| Status | Situacao |
| --- | --- |
| `400` | JSON, esquema ou parametros invalidos |
| `401` | Token ausente, invalido ou expirado |
| `403` | Limite de bancos atingido |
| `404` | Recurso ou usuario nao encontrado |
| `409` | Username ou e-mail ja cadastrado |
| `500` | Erro interno Fastify |
| `503` | Agente Python indisponivel |

Exceptions nao tratadas sao convertidas pelo handler global em `500 Internal Server Error`. Erros Pluggy podem ser propagados como texto do endpoint upstream apos serem capturados pelo cliente.

## Scripts

Na raiz:

```bash
npm run dev:server
npm run build:server
npm run db:migrate --workspace server
```

Na pasta `server`:

| Comando | Descricao |
| --- | --- |
| `npm run dev` | Watch com `tsx` |
| `npm run build` | Compila para `dist` |
| `npm run typecheck` | Verifica TypeScript sem gerar arquivos |
| `npm run start` | Executa `dist/server.js` |
| `npm run db:migrate` | Aplica o schema |

## Build e producao

```bash
npm run typecheck --workspace server
npm run build --workspace server
npm run start --workspace server
```

Antes do deploy:

- Definir `NODE_ENV=production`.
- Definir `HOST` conforme o ambiente.
- Usar HTTPS antes do reverse proxy.
- Configurar CORS somente para a origem do frontend.
- Informar `DB_SERVER`, `DB_DATABASE` e secrets por variaveis seguras do servidor.
- Garantir que o ODBC Driver 18 esteja instalado no servidor.
- Executar a migracao antes ou na inicializacao da API.
- Fazer o healthcheck em `/health/database`.
- Executar o agente Python na mesma rede privada ou indicar uma URL segura em `AI_AGENT_URL`.
