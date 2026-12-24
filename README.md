# Finance App

Plataforma full stack para organizar financas pessoais em um painel unico. O projeto consolida contas, rendas, cartoes, parcelas, investimentos e transacoes; conecta instituicoes pelo Open Finance; e oferece um agente financeiro em Python com memoria persistente.

> **Nota de seguranca:** nunca envie arquivos `.env`, tokens, senhas, secrets do Pluggy ou chaves de APIs para o repositorio.

## Funcionalidades

- Cadastro e login com JWT.
- Limite de ate 5 instituicoes financeiras por usuario.
- Integracao com Pluggy/Open Finance ou simulador local automatico.
- Visao consolidada de patrimonio, saldos, investimentos e faturas.
- Gestao de contas, rendas, cartoes, parcelas, cofrinhos e investimentos.
- Lancamentos manuais de receitas e despesas.
- Perfil financeiro com profissao, cargo e salario mensal.
- Agente de IA em portugues com Gemini quando configurado.
- Modo autonomo do agente quando Gemini nao esta configurado.
- Memoria evolutiva e historico de conversas persistidos no SQL Server.
- Cotas da B3, taxas BCB/SGS, simulacoes de investimentos e pesquisa financeira.

## Stack

| Camada | Tecnologias |
| --- | --- |
| Frontend | React 19, TypeScript 6, Vite 8, React Router 7, React Query, React Hook Form, Zod |
| API | Node.js 22+, Fastify 5, TypeScript, Zod |
| Banco | Microsoft SQL Server, `mssql/msnodesqlv8`, ODBC Driver 18 |
| Open Finance | Pluggy API / Pluggy Passport |
| Agente | Python, FastAPI, Uvicorn, Google GenAI, yfinance, DuckDuckGo Search |

## Arquitetura

```text
├── client/                 # Aplicacao web React
├── server/                 # API REST Fastify
├── ai-agent/               # Microsservico FastAPI do agente financeiro
├── package.json            # Workspaces e comandos da raiz
└── README.md
```

O fluxo principal segue:

```text
Browser -> client (5173)
        -> server Fastify (3333)
        -> SQL Server
        -> Pluggy API

server -> ai-agent FastAPI (8000)
        -> Gemini / BCB / B3 / DuckDuckGo
        -> SQL Server
```

## Estrutura do repositorio

```text
client/src/
├── components/ui/          # Componentes visuais reutilizaveis
├── features/
│   ├── auth/               # Login, cadastro e sessao
│   ├── banks/              # Bancos e detalhes da instituicao
│   ├── cards/              # Cartoes
│   ├── income/             # Fontes de renda
│   ├── installments/       # Compras parceladas
│   ├── investments/        # Carteira de investimentos
│   ├── finance/            # Dados financeiros compartilhados
│   └── ai/                 # Painel do agente financeiro
├── layouts/                # Layouts autenticado e publico
├── routes/                 # Rotas e guardas
├── services/               # Cliente HTTP e loader do Pluggy
└── styles/                 # CSS global e tokens

server/src/
├── routes/                 # Autenticacao, financas, Open Finance e IA
├── services/               # Pluggy e sincronizacao
├── repositories/           # Consultas e persistencia
├── database/               # Conexao e schema SQL
├── controllers/            # Camada de aplicacao
├── schemas/                # Validacoes Zod
└── env/                    # Validacao das variaveis

ai-agent/
├── main.py                 # Endpoints FastAPI
└── app/
    ├── agent_engine.py     # Planejamento e ferramentas do agente
    ├── database.py         # Leitura e escrita no SQL Server
    ├── bank_knowledge.py   # Guia dos bancos brasileiros
    ├── market_tools.py     # BCB, B3 e pesquisa
    └── config.py           # Configuracoes e variaveis
```

## Requisitos

- Windows com Microsoft SQL Server instalado e acessivel.
- Node.js 22 ou superior.
- npm.
- Python 3.11 ou superior.
- ODBC Driver 18 for SQL Server.
- Conta Pluggy Passport, opcional para dados bancarios reais.
- Chave da Google Gemini, opcional para respostas com IA generativa.

Para autenticacao integrada no Windows, os processos do projeto precisam conseguir usar sua conta Windows (`Trusted_Connection=yes`) no SQL Server.

## Instalacao

Na raiz do repositorio:

```bash
npm install
```

Crie o banco `FinanceApp` no SQL Server. O schema nao exige criacao manual completa: ao iniciar o backend, o projeto executa as migracoes idempotentes de `server/src/database/schema.sql`.

Configure o backend copiando o modelo seguro:

```bash
copy server\.env.example server\.env
```

Veja `server/.env.example` para todas as variaveis aceitas.

## Variaveis de ambiente

### Backend (`server/.env`)

| Variavel | Obrigatoria | Descricao |
| --- | --- | --- |
| `HOST` | Nao | Host HTTP do Fastify; padrao `127.0.0.1` |
| `PORT` | Nao | Porta da API; padrao `3333` |
| `DB_SERVER` | Sim | Instancia ou servidor do SQL Server |
| `DB_DATABASE` | Sim | Nome do banco; padrao recomendado `FinanceApp` |
| `JWT_SECRET` | Sim | Secret JWT com pelo menos 16 caracteres |
| `CORS_ORIGIN` | Nao | Origem permitida pelo frontend |
| `OPEN_FINANCE_MAX_BANKS` | Nao | Limite por usuario; padrao `5` |
| `PLUGGY_API_URL` | Nao | URL da API Pluggy |
| `PLUGGY_CLIENT_ID` | Nao | ID de API Pluggy |
| `PLUGGY_CLIENT_SECRET` | Nao | Secret de API Pluggy |
| `PLUGGY_PASSPORT_ITEMS` | Nao | Mapa `banco:itemId`, separado por virgulas |
| `AI_AGENT_URL` | Nao | URL do agente Python; padrao `http://127.0.0.1:8000` |
| `GEMINI_API_KEY` | Nao | Chave Google AI para o agente |
| `GEMINI_MODEL` | Nao | Modelo Gemini; padrao `gemini-2.5-flash` |
| `AI_AGENT_NAME` | Nao | Nome exibido pelo agente |
| `AI_AGENT_PORT` | Nao | Porta do agente Python; padrao `8000` |

Exemplo minimo sem Pluggy ou Gemini:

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

### Frontend (`client/.env`)

```env
VITE_API_URL=http://127.0.0.1:3333
```

### Agente Python

O agente pode usar o `server/.env` compartilhado ou criar `ai-agent/.env`:

```env
GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
AI_AGENT_NAME=Finance Agent
AI_AGENT_PORT=8000
DB_SERVER=localhost
DB_DATABASE=FinanceApp
```

## Executando em desenvolvimento

Abra tres terminais na raiz do projeto.

### 1. API

```bash
npm run dev:server
```

URL: `http://127.0.0.1:3333`

Ao subir, a API verifica/cria o schema e registra as rotas. Use:

```text
GET http://127.0.0.1:3333/health
GET http://127.0.0.1:3333/health/database
```

### 2. Frontend

```bash
npm run dev:client
```

URL: `http://localhost:5173`

### 3. Agente de IA

Primeira instalacao:

```powershell
python -m venv ai-agent\.venv
ai-agent\.venv\Scripts\Activate.ps1
pip install -r ai-agent\requirements.txt
```

Iniciar:

```bash
npm run dev:ai
```

Alternativamente:

```powershell
ai-agent\.venv\Scripts\python.exe -m uvicorn main:app --app-dir ai-agent --host 127.0.0.1 --port 8000 --reload
```

URL: `http://127.0.0.1:8000/docs`

## Open Finance

Sem `PLUGGY_CLIENT_ID` e `PLUGGY_CLIENT_SECRET`, a API entra automaticamente em `LOCAL_SIMULATOR`. Nesse modo, os dados sao simulados para desenvolvimento.

Com os dois secrets Pluggy configurados, a API usa o modo `PLUGGY_LIVE`.

Para usar bancos autorizados no Pluggy Passport, configure:

```env
PLUGGY_PASSPORT_ITEMS=inter:itemId1,nubank:itemId2
```

O formato usa `codigo-do-banco:itemId`. Codigos conhecidos pelo catalogo incluem `inter`, `nubank`, `mercado-pago`, `santander`, `itau`, `bb`, `bradesco`, `c6`, `btg`, `xp` e outros.

O limite de cinco conexoes e aplicado no backend e no frontend. Desconectar uma instituicao remove os dados locais da conexao, nao cancela nem altera a conta no banco ou no Passport.

## Banco de dados

O projeto usa valores monetarios em centavos (`BIGINT`) para evitar erros de ponto flutuante.

Principais tabelas:

| Tabela | Conteudo |
| --- | --- |
| `dbo.users` | Credenciais e perfil financeiro |
| `dbo.bank_connections` | Bancos conectados |
| `dbo.bank_accounts` | Contas e saldos |
| `dbo.credit_cards` | Limite, fatura e vencimento |
| `dbo.income_sources` | Fontes de renda |
| `dbo.installment_purchases` | Compras parceladas |
| `dbo.investments` | Investimentos |
| `dbo.reserved_balances` | Cofrinhos e reservas |
| `dbo.transactions` | Entradas e saidas |
| `dbo.fixed_expenses` | Despesas fixas |
| `dbo.ai_memories` | Memoria do agente |
| `dbo.ai_chat_messages` | Historico do agente |

Para reaplicar ou verificar o schema manualmente:

```bash
npm run db:migrate --workspace server
```

## API

### Infraestrutura

| Metodo | Rota | Autenticacao |
| --- | --- | --- |
| `GET` | `/health` | Nao |
| `GET` | `/health/database` | Nao |

### Autenticacao

| Metodo | Rota | Descricao |
| --- | --- | --- |
| `POST` | `/auth/register` | Criar conta |
| `POST` | `/auth/login` | Entrar |
| `GET` | `/auth/me` | Usuario atual |
| `PATCH` | `/auth/me/profile` | Atualizar perfil |

### Open Finance

| Metodo | Rota | Descricao |
| --- | --- | --- |
| `GET` | `/open-finance/status` | Status e conexoes |
| `POST` | `/open-finance/passport/sync` | Sincronizar items do Passport |
| `POST` | `/open-finance/connect-token` | Criar token do widget Pluggy |
| `POST` | `/open-finance/connections` | Conectar banco |
| `POST` | `/open-finance/connections/:bankCode/sync` | Atualizar banco |
| `DELETE` | `/open-finance/connections/:bankCode` | Desconectar banco |

### Financas

| Metodo | Rota | Descricao |
| --- | --- | --- |
| `GET` | `/finance/overview` | Painel consolidado |
| `POST` | `/finance/transactions` | Criar lancamento |
| `DELETE` | `/finance/transactions/:id` | Remover lancamento |
| `GET` | `/finance/ai-context` | Contexto financeiro estruturado |

Existem rotas adicionais protegidas para contas, cartoes, rendas, parcelas, investimentos, despesas fixas e cofrinhos. Consulte os modulos em `server/src/routes/finance.routes.ts`.

### Agente de IA

Todas exigem JWT:

| Metodo | Rota | Descricao |
| --- | --- | --- |
| `GET` | `/ai/dashboard` | Plano, memoria e historico |
| `POST` | `/ai/chat` | Enviar mensagem |
| `DELETE` | `/ai/memories/:id` | Remover uma memoria |
| `DELETE` | `/ai/history` | Limpar historico |

No microsservico Python:

| Metodo | Rota |
| --- | --- |
| `GET` | `/health` |
| `GET` | `/agent/dashboard?user_id=...` |
| `POST` | `/agent/chat` |
| `DELETE` | `/agent/memories/:memoryId?user_id=...` |
| `DELETE` | `/agent/history?user_id=...` |

## Scripts

### Raiz

| Comando | Descricao |
| --- | --- |
| `npm run dev:server` | API Fastify em watch |
| `npm run dev:client` | Frontend Vite em HMR |
| `npm run dev:ai` | Agente Python em reload |
| `npm run build:server` | Build da API |
| `npm run build:client` | Build do frontend |

### Backend

```bash
npm run dev --workspace server
npm run build --workspace server
npm run typecheck --workspace server
npm run db:migrate --workspace server
```

### Frontend

```bash
npm run dev --workspace client
npm run build --workspace client
npm run lint --workspace client
npm run preview --workspace client
```

## Build de producao

```bash
npm run build:server
npm run build:client
```

Backend compilado em `server/dist`. Frontend compilado em `client/dist`.

Defina variaveis adequadas ao ambiente de producao, use HTTPS, configure CORS com a origem real e substitua todos os secrets locais.

## Solucao de problemas

### `Invalid environment variables`

Confirme `server/.env`, especialmente `DB_SERVER`, `DB_DATABASE` e `JWT_SECRET`.

### Falha de conexao com SQL Server

- Confirme que o SQL Server esta executando.
- Confirme a existencia do banco.
- Confirme que o ODBC Driver 18 esta instalado.
- Confirme permissao da conta Windows no banco.
- Teste `GET /health/database`.

### Frontend nao alcança a API

- Confirme `VITE_API_URL`.
- Confirme `CORS_ORIGIN` no backend.
- Confirme portas 3333 e 5173.

### Agente retorna `503`

- Confirme que o processo FastAPI esta ativo na porta 8000.
- Confirme `AI_AGENT_URL`.
- Sem Gemini, o agente ainda pode operar em modo autonomo.

### Agente usa modo autonomo

Isso acontece quando `GEMINI_API_KEY` esta vazia ou invalida. Configure a chave e reinicie o processo.

## Documentacao por modulo

- [Backend](./server/README.md)
- [Frontend](./client/README.md)
- [Agente Python](./ai-agent/README.md)

## Aviso financeiro

O projeto oferece organizacao e educacao financeira. Informacoes, simulacoes e respostas do agente nao substituem assessoria profissional ou recomendacao de investimento personalizada.

