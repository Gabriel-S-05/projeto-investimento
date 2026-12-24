# Neguinho V2 - Frontend

Aplicacao web responsiva do Neguinho V2, construida com React 19, TypeScript e Vite. Ela centraliza autenticacao, bancos conectados, contas, rendas, cartoes, parcelas, investimentos, despesas fixas, transacoes e o agente financeiro Python.

Por padrao, o frontend roda em `http://localhost:5173` e comunica-se com a API em `http://127.0.0.1:3333`.

---

## Sumario

- [Tecnologias](#tecnologias)
- [Arquitetura](#arquitetura)
- [Estrutura de arquivos](#estrutura-de-arquivos)
- [Requisitos](#requisitos)
- [Configuracao](#configuracao)
- [Execucao](#execucao)
- [Rotas](#rotas)
- [Sessao e autenticacao](#sessao-e-autenticacao)
- [Providers e estado](#providers-e-estado)
- [Cliente HTTP](#cliente-http)
- [Fluxos da interface](#fluxos-da-interface)
- [Open Finance e Pluggy](#open-finance-e-pluggy)
- [Agente de IA](#agente-de-ia)
- [Estilizacao](#estilizacao)
- [Build e producao](#build-e-producao)
- [Scripts](#scripts)
- [Solucao de problemas](#solucao-de-problemas)

## Tecnologias

| Area | Tecnologia |
| --- | --- |
| Biblioteca UI | React 19 |
| Linguagem | TypeScript 6 |
| Build e HMR | Vite 8 |
| Roteamento | React Router DOM 7 |
| Estado servidor | TanStack React Query 5 |
| Formularios | React Hook Form 7 |
| Validacao | Zod 4 |
| Resolvers | `@hookform/resolvers` |
| Select | `react-select` |
| Icones | `lucide-react` e `react-icons` |
| Estilos | CSS Modules e CSS customizado |

## Arquitetura

```text
Browser
  |
  +--> React Router
  |      |
  |      +--> ProtectedRoute
  |      +--> PublicOnlyRoute
  |
  +--> Providers de autenticacao e dominios
  |
  +--> Contextos de feature
  |
  +--> services/api.ts
  |
  +--> Fastify :3333
         |
         +--> SQL Server
         +--> Pluggy
         +--> Python Agent :8000
```

O frontend usa uma arquitetura orientada a features. A interface nao persiste dados financeiros em `localStorage`; o JWT fica em `sessionStorage` e os dados financeiros sao recarregados pela API.

## Estrutura de arquivos

```text
client/
├── public/
│   ├── favicon.svg
│   └── icons.svg
├── src/
│   ├── assets/
│   │   ├── fonts/
│   │   ├── icons/
│   │   └── images/
│   ├── components/
│   │   ├── common/
│   │   └── ui/
│   │       ├── Alert/
│   │       ├── Button/
│   │       ├── Card/
│   │       ├── Input/
│   │       ├── PasswordField/
│   │       ├── Spinner/
│   │       └── TextField/
│   ├── features/
│   │   ├── ai/
│   │   ├── auth/
│   │   │   ├── components/
│   │   │   ├── context/
│   │   │   ├── data/
│   │   │   ├── hooks/
│   │   │   ├── pages/
│   │   │   ├── schemas/
│   │   │   ├── services/
│   │   │   └── types/
│   │   ├── banks/
│   │   ├── cards/
│   │   ├── dashboard/
│   │   ├── finance/
│   │   ├── income/
│   │   ├── installments/
│   │   ├── investments/
│   │   ├── profile/
│   │   └── transactions/
│   ├── hooks/
│   ├── layouts/
│   │   ├── AuthLayout/
│   │   └── DashboardLayout/
│   ├── routes/
│   │   ├── app-router.tsx
│   │   ├── ProtectedRoute.tsx
│   │   └── route-paths.ts
│   ├── services/
│   │   ├── api.ts
│   │   └── pluggy-connect-loader.ts
│   ├── styles/
│   │   ├── global.css
│   │   └── tokens.css
│   ├── types/
│   └── utils/
├── .env.example
├── index.html
├── package.json
├── tsconfig.app.json
├── tsconfig.node.json
└── vite.config.ts
```

## Requisitos

- Node.js 22 ou superior.
- npm.
- Backend Fastify em execucao.
- SQL Server configurado no backend.
- Pluggy e agente Python opcionais, conforme o modo desejado.

## Configuracao

Crie o arquivo local:

```powershell
copy .env.example .env
```

Conteudo:

```env
VITE_API_URL=http://127.0.0.1:3333
```

Se `VITE_API_URL` nao estiver definida, o cliente usa `http://127.0.0.1:3333`.

Variaveis Vite sao incorporadas ao bundle durante a build. Nao coloque no frontend secrets do banco, Pluggy ou JWT. A unica variavel necessaria e o endereco publico da API.

## Execucao

Na raiz do monorepo:

```bash
npm install
npm run dev:client
```

Diretamente na pasta `client`:

```bash
npm install
npm run dev
```

URL local: `http://localhost:5173`

Antes de abrir o frontend, inicie:

```bash
npm run dev:server
```

Opcionalmente:

```bash
npm run dev:ai
```

## Rotas

| Rota | Tipo | Componente |
| --- | --- | --- |
| `/` | Publica | Redireciona para `/bancos` |
| `/login` | PublicOnly | Login |
| `/cadastro` | PublicOnly | Cadastro em duas etapas |
| `/bancos` | Protected | Hub financeiro e lista de bancos |
| `/bancos/:bankId` | Protected | Detalhes da instituicao |
| Qualquer outra rota | Publica | Redireciona para `/bancos` |

`ProtectedRoute` verifica `isAuthenticated` no `AuthContext`. Se nao houver sessao, redireciona para `/login`.

`PublicOnlyRoute` impede que usuario autenticado volte para login ou cadastro e redireciona para `/bancos`.

### const routePaths

```text
/dashboard
```

A constante existe no projeto, mas atualmente nao possui uma pagina registrada no router. A navegação principal ativa usa `/bancos`.

## Sessao e autenticacao

### Armazenamento

O token JWT e armazenado em `sessionStorage` com a chave:

```text
finance-app:session-token
```

Na inicializacao:

1. `AuthProvider` procura o token.
2. Quando existe, chama `GET /auth/me`.
3. Usuario valido atualiza o contexto.
4. Usuario ou token invalido remove a sessao.
5. O frontend remove uma chave antiga de bancos no `localStorage`.

Nenhum dado financeiro e recuperado do `localStorage`.

### Login

`LoginPage` aceita username ou e-mail. O login bem-sucedido salva o token e atualiza o contexto.

### Cadastro

`RegisterPage` possui duas etapas:

1. Credenciais:
   - Username
   - Senha
   - Confirmacao de senha
2. Perfil e bancos:
   - E-mail
   - Profissao
   - Cargo
   - Salario mensal
   - Selecao de ate cinco bancos

O contador visual impede ultrapassar o limite configurado pelo backend.

Apos o cadastro, o frontend tenta conectar os bancos selecionados por meio da API. A falha nessa etapa nao impede a criacao da conta.

### Logout

Logout remove o token da `sessionStorage`, limpa o usuario no contexto e navega para `/login`.

## Providers e estado

`src/main.tsx` monta providers nesta hierarquia:

```text
StrictMode
└── QueryClientProvider
    └── AuthProvider
        └── FinanceDataProvider
            └── BanksProvider
                └── BankDetailsProvider
                    └── IncomeProvider
                        └── CreditCardsProvider
                            └── InstallmentsProvider
                                └── InvestmentsProvider
                                    └── RouterProvider
```

### React Query

Configuracao global:

| Opcao | Valor |
| --- | --- |
| Retry | 1 |
| `refetchOnWindowFocus` | false |
| `staleTime` | 30 segundos |

Apesar da configuracao global, a principal sincronizacao financeira atual usa contextos e fetches explicitos pela API.

### AuthContext

Responsavel por:

- Usuario autenticado.
- Estado de carregamento da sessao.
- Login.
- Cadastro.
- Atualizacao de perfil profissional.
- Logout.
- Refresh da sessao.

### FinanceDataContext

Centro financeiro da aplicacao. Expõe:

- Dashboard consolidado.
- Modo Open Finance.
- Bancos disponíveis no Passport.
- Limite de bancos.
- Estados de loading e sincronizacao.
- Mensagens de erro.
- Conexao e desconexao.
- Sincronizacao individual ou em lote.
- Movimentacoes manualmente criadas/removidas.
- Despesas fixas.

Toda alteracao financeira recarrega o dashboard usando:

```text
GET /open-finance/status
GET /finance/overview
```

### Contextos por dominio

| Contexto | Responsabilidade |
| --- | --- |
| `BanksContext` | Bancos selecionados, vagas e limite |
| `BankDetailsContext` | Dados agregados da conta por banco |
| `IncomeContext` | Fontes de renda por banco |
| `CreditCardsContext` | Cartoes e faturas por banco |
| `InstallmentsContext` | Parcelamentos e compromisso mensal |
| `InvestmentsContext` | Carteira e rentabilidade |

## Cliente HTTP

O cliente central esta em `src/services/api.ts`.

Ele:

- Usa `VITE_API_URL` ou o fallback `127.0.0.1:3333`.
- Recupera o JWT da `sessionStorage`.
- Adiciona `Authorization: Bearer <token>` quando autenticado.
- Envia JSON em requisições com corpo.
- Converte respostas nao HTTP 2xx em `ApiError`.
- Mantem tipos TypeScript para usuario, banco, contas, cartoes, rendas e investimentos.

Exemplo de erro da API:

```ts
throw new ApiError(errorMessage, response.status)
```

Grupos disponíveis:

| Objeto | Responsabilidade |
| --- | --- |
| `authApi` | Cadastro, login, perfil e sessao |
| `openFinanceApi` | Status, conexoes e sincronizacao |
| `financeApi` | Visao geral e CRUD financeiro |
| `aiApi` | Dashboard, chat, memoria e historico |

## Fluxos da interface

### Hub `/bancos`

O hub contem:

- Saudacao com username.
- Badge do modo Pluggy ou simulador.
- Contador de bancos conectados.
- Botao de sincronizacao Passport.
- Logout.
- Abas de bancos, extrato, investimentos, analises e IA.
- KPIs consolidados.
- Lista de bancos.
- Modal para adicionar bancos.
- Modal para remover bancos.
- Painel de despesas fixas.
- Modal de perfil profissional.

KPIs principais:

- Patrimonio liquido.
- Saldo em contas.
- Reservas/cofrinhos.
- Investimentos atuais.
- Faturas de cartao.
- Parcelas mensais.
- Despesas fixas mensais.

### Detalhes `/bancos/:bankId`

A pagina oferece blocos para:

- Extrato.
- Cartoes.
- Investimentos.
- Analiticos.

Por instituicao, permite:

- Atualizar o saldo da conta.
- Cadastrar recebimentos.
- Cadastrar ou editar cartoes.
- Cadastrar compras parceladas.
- Avancar o progresso das parcelas.
- Cadastrar investimentos.
- Sincronizar dados Open Finance.
- Visualizar e remover lancamentos.

Ao informar uma URL de banco nao selecionado, a pagina redireciona para `/bancos`.

### Transições e efeitos 3D

- Os cartões de banco respondem ao movimento do mouse com inclinação em três eixos, spotlight, brilho e elevação.
- O efeito 3D respeita `prefers-reduced-motion`.
- Ao abrir ou voltar dos detalhes, navegadores compatíveis usam View Transitions para mover o mesmo cartão entre as duas posições.
- O cartão cresce ao sair da lista e recua para o bloco lateral da página de detalhes.

### Extrato

O extrato recebe transacoes consolidadas do dashboard e permite lancamentos manualmente criados, com descricao, categoria, direcao e valor em centavos.

### Despesas fixas

O frontend permite:

- Criar despesa fixa.
- Informar valor e dia de vencimento.
- Categorizar.
- Ativar ou concluir.
- Editar.
- Remover.

### Perfil profissional

O modal permite atualizar:

- Profissao.
- Cargo.
- Salario mensal em centavos.

Esses dados alimentam o planejamento do agente Python.

## Open Finance e Pluggy

### Estados de operacao

| Modo | Condicao |
| --- | --- |
| `LOCAL_SIMULATOR` | Backend sem credenciais Pluggy validas |
| `PLUGGY_LIVE` | Backend com Pluggy configurada |

### Conexao por catalogo

O frontend usa um catalogo local de bancos para exibir nome, icone e tema.

Quando um banco:

- Esta presente no Passport, pode ser sincronizado pelo itemId configurado no backend.
- Nao esta no Passport em modo live, o frontend solicita um connect token e abre o widget Pluggy.

### Widget Pluggy

`pluggy-connect-loader.ts` carrega o SDK oficial sob demanda.

Fluxo:

1. Backend cria um connect token.
2. Frontend abre o widget.
3. O usuario conclui a autorizacao.
4. O widget devolve o itemId.
5. Frontend envia o itemId ao backend.
6. Dashboard e status sao atualizados.

O carregamento usa um script externo dinamico e deve ser disponibilizado em ambientes que permitam o dominio Pluggy.

### Limite de bancos

O limite padrao no frontend e 5, mas o valor efetivo vem do backend.

Quando o limite e atingido:

- O bloqueio impede novas selecoes.
- O contador mostra `X / Y`.
- Bancos existentes podem ser sincronizados ou desconectados.

## Agente de IA

O painel `PythonAiAdvisorPanel`:

- Consulta `/ai/dashboard` ao ser montado.
- Exibe plano mensal.
- Exibe patrimonio atual.
- Exibe saldo livre.
- Exibe recomendacoes de investimento, lazer e despesas variaveis.
- Exibe memorias aprendidas.
- Exibe historico persistente.
- Envia mensagens para `/ai/chat`.
- Permite remover uma memoria.
- Permite limpar o historico.
- Exibe quais ferramentas foram usadas na resposta.

### Prompts rapidos

O painel oferece atalhos para:

- Dividir salario.
- Comparar investimentos nos bancos.
- Analisar despesas e parcelas.
- Consultar cotacao B3.
- Montar plano para uma meta financeira.

A resposta do agente suporta quebras de linha e negrito com `**texto**`, mas nao interpreta HTML.

### Estados do painel

- Carregando dashboard.
- Agente online ou erro do microsservico.
- Resposta em andamento.
- Memorias visiveis ou ocultas.
- Confirmacao antes de limpar o historico.

## Estilizacao

O projeto combina CSS Modules por componente/pagina com estilos globais.

Arquivos principais:

- `src/styles/global.css`: reset e estilos base.
- `src/styles/tokens.css`: tokens de cor, tipografia, espacamentos e dimensoes.
- `src/**/*.module.css`: estilos isolados por componente.

A interface usa:

- Layout responsivo.
- Componentes base reutilizaveis.
- Icones Lucide.
- Temas por banco em `features/banks/data/bank-themes.ts`.
- Icones de banco em `features/banks/data/bank-icons.ts`.

## Scripts

### Pela raiz

| Comando | Descricao |
| --- | --- |
| `npm run dev:client` | Inicia Vite |
| `npm run build:client` | TypeScript build + bundle |

### Pela pasta `client`

| Comando | Descricao |
| --- | --- |
| `npm run dev` | Servidor Vite com HMR |
| `npm run build` | Executa `tsc -b` e `vite build` |
| `npm run lint` | Executa ESLint |
| `npm run preview` | Servidor local do bundle de producao |

Build gera a pasta:

```text
client/dist/
```

## Build e producao

```bash
npm run build:client
npm run preview --workspace client
```

A configuracao atual do Vite usa o plugin React, sem proxy HTTP. Por isso, `VITE_API_URL` deve apontar diretamente para a API acessivel pelo navegador.

Em producao:

- Servir `dist` por HTTPS.
- Configurar `VITE_API_URL` com a URL publica da API.
- Configurar CORS no backend com essa origem.
- Manter o backend em HTTPS.
- Servir com fallback de SPA para `index.html`.
- Configurar o provedor Pluggy para a origem final, caso necessario.

Exemplo de conteudo para fallback de hospedagem:

```text
Qualquer rota -> /index.html
```

## Solucao de problemas

### API nao responde

- Confirme o backend em `http://127.0.0.1:3333`.
- Confirme `VITE_API_URL`.
- Reinicie o Vite depois de alterar `.env`.

### CORS bloqueado

Confirme que `CORS_ORIGIN` do backend contem a origem exata do frontend, incluindo protocolo e porta.

Exemplo:

```env
CORS_ORIGIN=http://localhost:5173
```

### Sessao expirada

O AuthContext remove o usuario se `GET /auth/me` falhar. Entre novamente em `/login`.

### Limite de bancos nao atualiza

Execute:

```text
GET /open-finance/status
```

Se necessario, sincronize ou desconecte um banco e recarregue `/bancos`.

### Widget Pluggy nao abre

- Confirme as credenciais Pluggy no backend.
- Confirme a URL e o itemId.
- Abra o console do navegador.
- Confirme que o dominio Pluggy esta permitido pela politica da rede.

### Agente indisponivel

- Confirme o FastAPI em `http://127.0.0.1:8000`.
- Confirme `AI_AGENT_URL` no backend.
- Sem chave Gemini, o agente ainda pode operar em modo autonomo.

## Documentacao relacionada

- [README principal](../README.md)
- [Backend](../server/README.md)
- [Agente Python](../ai-agent/README.md)
