# Finance App — Frontend (`web`)

Interface web responsiva do **Finance App (Neguinho V2)**, construída em **React 19 + TypeScript + Vite 8**, organizada por domínios (*feature-based architecture*) e conectada em tempo real à API Fastify + Open Finance.

---

## Tecnologias Principais

- **Biblioteca UI:** React `19`
- **Bundler:** Vite `8`
- **Linguagem:** TypeScript `6`
- **Roteamento:** React Router DOM `v7` (com rotas públicas e privadas protegidas por sessão)
- **Formulários e Validação:** React Hook Form `v7` + `@hookform/resolvers` + Zod `v4`
- **Componentes de Seleção e Ícones:** `react-select`, `lucide-react` e `react-icons`
- **Estilização:** CSS Modules + Design Tokens customizados (`tokens.css` e `global.css`)

---

## Estrutura de Pastas

```text
client/
├── src/
│   ├── components/ui/                   # Componentes base reutilizáveis (Button, TextField, PasswordField)
│   ├── features/
│   │   ├── auth/                        # Login, Cadastro em 2 etapas (trava de 5 bancos) e AuthContext
│   │   ├── finance/                     # FinanceDataContext (sincronização central com /finance/overview)
│   │   ├── banks/                       # Painel de bancos, BankCard temático, modais e BankDetailsPage
│   │   ├── cards/                       # Listagem, formulário e CreditCardsContext
│   │   ├── income/                      # Fontes de renda e IncomeContext
│   │   ├── installments/                # Compras parceladas, progresso de parcelas e InstallmentsContext
│   │   └── investments/                 # Carteira de investimentos, rentabilidade e InvestmentsContext
│   ├── layouts/
│   │   └── AuthLayout/                  # Layout split-screen das páginas de autenticação
│   ├── routes/
│   │   ├── app-router.tsx               # Definição das rotas da aplicação
│   │   ├── ProtectedRoute.tsx           # Guardas ProtectedRoute e PublicOnlyRoute
│   │   └── route-paths.ts               # Constantes centralizadas de URLs
│   ├── services/
│   │   ├── api.ts                       # Cliente HTTP tipado (Auth, Open Finance e Finance API)
│   │   └── pluggy-connect-loader.ts     # Carregador sob demanda do SDK oficial Pluggy Connect
│   ├── styles/
│   │   ├── tokens.css                   # Variáveis CSS (cores, tipografia, sombras, raios e transições)
│   │   └── global.css                   # Reset e estilos base
│   └── main.tsx                         # Árvore de Providers da aplicação
├── package.json
└── tsconfig.json
```

---

## Principais Fluxos da Interface

### 1. Autenticação e Trava Visual de 5 Bancos (`/login` e `/cadastro`)
- **Cadastro em 2 etapas (`RegisterPage`):**
  1. Criação de credenciais (`username` validado e senha forte com confirmação).
  2. E-mail e seleção de instituições financeiras com **contador ao vivo (`X / 5 selecionados`)** e bloqueio visual automático da 6ª opção no `react-select`.
- **Login (`LoginPage`):** Aceita tanto nome de usuário quanto e-mail, armazena apenas o token JWT em `sessionStorage` e redireciona para `/bancos`.

### 2. Painel Consolidado e Gestão de Bancos (`/bancos`)
- **Barra de Sessão:** Exibe saudação `@usuário`, badge do modo Open Finance (`Open Finance Pluggy Ativo` ou `Simulador Local`), contador `X / 5 bancos conectados`, botão **Sincronizar Pluggy Passport** em 1 clique e botão **Sair**.
- **KPIs Consolidados:** Cards superiores calculados pelo backend somando todas as instituições conectadas (*Patrimônio consolidado*, *Saldo em contas*, *Investimentos ativos* e *Faturas atuais + parcelas/mês*).
- **Cards Temáticos por Instituição (`BankCard`):** Visual customizado com identidade de cor e ícone oficial para cada banco brasileiro (Nubank, Inter, Santander, Mercado Pago, Itaú, BB, Bradesco, XP, BTG, C6, etc.), exibindo titular e saldo sincronizado.
- **Bloqueio de Limite:** Ao atingir 5 bancos conectados, o card de adição transforma-se em um indicador de limite atingido até que uma instituição seja desconectada.
- **Modal de Conexão (`AddBankModal`):** Permite selecionar instituições dentro das vagas restantes ou colar diretamente um novo `itemId` gerado no **Pluggy Passport**.

### 3. Detalhes da Instituição (`/bancos/:bankId`)
- Visão dedicada de cada banco com botão **Sincronizar Open Finance** para atualização imediata junto à API.
- Seções completas para acompanhamento e edição complementar de **Saldo e Conta**, **Recebimentos**, **Cartões de Crédito/Débito**, **Compras Parceladas** (com avanço de parcela) e **Investimentos**, persistindo tudo diretamente no SQL Server (sem uso de `localStorage` para dados financeiros).

---

## Configuração e Execução

Por padrão, o cliente consome a API em `http://127.0.0.1:3333`. Caso queira apontar para outra URL, crie um arquivo `client/.env`:

```env
VITE_API_URL=http://127.0.0.1:3333
```

### Comandos Disponíveis

```bash
# A partir da raiz do monorepo:
npm run dev:client
npm run build:client

# Ou diretamente dentro da pasta client/:
npm run dev       # Inicia Vite em http://localhost:5173
npm run build     # Executa tsc -b && vite build
npm run lint      # Executa validação ESLint
npm run preview   # Visualiza o build de produção localmente
```
