# Finance App (Neguinho V2)

Plataforma de gestão e organização financeira pessoal desenvolvida em arquitetura **Monorepo** (`client` + `server`), integrada ao **Open Finance Brasil** (via **Pluggy / Pluggy Passport**) e persistida em **Microsoft SQL Server**.

---

## Propósito do Projeto

O **Finance App** centraliza informações de até **5 instituições financeiras por conta** em um único painel digital, permitindo acompanhar quanto você possui, quanto recebe, quanto deve em faturas/parcelas e quanto investe sem precisar abrir vários aplicativos bancários.

### Principais Funcionalidades

- **Autenticação e Sessão Segura:** Cadastro em duas etapas e login com hash criptográfico (`scrypt`) e token `JWT`.
- **Conexão via Open Finance (Limite de 5 Bancos):** Integração real com a API da **Pluggy / Pluggy Passport** (além de modo Simulador Local automático para desenvolvimento offline).
- **Painel Consolidado:** KPIs em tempo real de patrimônio líquido, saldo somado em contas, investimentos ativos e faturas/parcelas mensais.
- **Gestão por Instituição:**
  - **Contas e Saldos:** Contas correntes, poupança e pagamento.
  - **Recebimentos:** Fontes de renda recorrentes ou variáveis.
  - **Cartões de Crédito e Débito:** Limites, limite utilizado, fatura atual, fechamento e vencimento.
  - **Compras Parceladas:** Acompanhamento de progresso (`3/10`), impacto mensal e avanço de parcelas.
  - **Investimentos:** Renda fixa (CDB, Tesouro, LCI/LCA) e renda variável com cálculo automático de rentabilidade.
- **Base Pronta para Agente de IA Financeiro:** Tabela unificada de transações (`OPEN_FINANCE` + lançamentos `MANUAL` planejados) e endpoint dedicado (`GET /finance/ai-context`) estruturado para alimentar análises de IA.

---

## Arquitetura do Monorepo

```text
projeto-investimento/
├── client/          # Frontend SPA (React 19, TypeScript, Vite 8, CSS Modules)
├── server/          # Backend REST API (Node.js, Fastify 5, TypeScript, SQL Server)
├── package.json     # Orquestração de workspaces npm
└── README.md        # Visão geral do ecossistema
```

### Documentação Específica por Módulo

- **[Documentação do Backend (`server/README.md`)](./server/README.md)** — Banco de dados SQL Server, variáveis de ambiente, motor Open Finance Pluggy e referência completa de rotas da API.
- **[Documentação do Frontend (`client/README.md`)](./client/README.md)** — Arquitetura por *features*, contextos sincronizados, Design System, proteção de rotas e fluxo visual de até 5 bancos.

---

## Pré-requisitos

- **Node.js** `v22+`
- **Microsoft SQL Server** local rodando com o banco `FinanceApp` criado
- **ODBC Driver 18 for SQL Server** instalado no Windows (para autenticação integrada Windows / `Trusted_Connection`)
- *(Opcional para dados bancários reais)* Conta gratuita pessoal no **Pluggy Passport** (`passport.pluggy.ai`)

---

## Como Executar o Projeto

1. **Instale as dependências na raiz do monorepo:**

```bash
npm install
```

2. **Configure o arquivo `server/.env`** (veja o modelo detalhado em [`server/README.md`](./server/README.md)).

3. **Inicie o Backend (`http://127.0.0.1:3333`):**
   *(As tabelas do SQL Server são verificadas/criadas automaticamente na subida do servidor)*

```bash
npm run dev:server
```

4. **Em outro terminal, inicie o Frontend (`http://localhost:5173`):**

```bash
npm run dev:client
```

---

## Scripts Globais (`package.json`)

| Comando | Descrição |
| :--- | :--- |
| `npm run dev:server` | Inicia a API Fastify em modo watch (`tsx watch`) |
| `npm run dev:client` | Inicia o servidor Vite do frontend com HMR |
| `npm run build:server` | Compila o TypeScript do backend para `server/dist` |
| `npm run build:client` | Valida tipos (`tsc -b`) e gera o bundle de produção do frontend |

---

## Segurança e Privacidade

- O Finance App **nunca solicita agência, senha bancária, número completo de cartão ou CVV**.
- Credenciais sensíveis (`JWT_SECRET`, `PLUGGY_CLIENT_ID`, `PLUGGY_CLIENT_SECRET`) ficam restritas ao `server/.env` (ignorado pelo Git) e jamais trafegam para o navegador.
- Ao desconectar uma instituição no Finance App, apenas os registros locais do SQL Server são removidos, preservando intacta a carteira do usuário no **Pluggy Passport**.
