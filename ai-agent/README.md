# Finance IA - Agente Financeiro Python

Microsservico FastAPI do Finance App. O agente consulta os dados financeiros do usuario no SQL Server, calcula uma recomendacao mensal basica, usa memoria persistente e pode consultar Gemini, Banco Central, B3 e a Web.

## Tecnologias

- Python
- FastAPI
- Uvicorn
- Google GenAI
- pyodbc
- yfinance
- DuckDuckGo Search
- httpx

## Instalacao

Na raiz do repositorio:

```powershell
python -m venv ai-agent\.venv
ai-agent\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r ai-agent\requirements.txt
```

## Configuracao

Por padrao, `app/config.py` carrega o `server/.env` e depois `ai-agent/.env`, neste ultimo prevalecendo as variaveis locais.

```env
DB_SERVER=localhost
DB_DATABASE=FinanceApp

AI_AGENT_NAME=FINANCE IA
AI_AGENT_PORT=8000

GEMINI_API_KEY=
GEMINI_MODEL=gemini-2.5-flash
```

Sem `GEMINI_API_KEY`, o agente usa o modo autonomo. Neste modo ele continua calculando o plano mensal e disponibilizando ferramentas locais, mas nao usa o modelo Gemini.

## Execucao

```powershell
ai-agent\.venv\Scripts\python.exe -m uvicorn main:app --app-dir ai-agent --host 127.0.0.1 --port 8000 --reload
```

Documentacao interativa: `http://127.0.0.1:8000/docs`

## Endpoints

| Metodo | Rota | Descricao |
| --- | --- | --- |
| `GET` | `/health` | Estado do servico e configuracao Gemini |
| `GET` | `/agent/dashboard?user_id=...` | Snapshot, plano, memorias e mensagens |
| `POST` | `/agent/chat` | Conversa com o agente |
| `DELETE` | `/agent/memories/{id}?user_id=...` | Remove uma memoria |
| `DELETE` | `/agent/history?user_id=...` | Limpa o historico |

Exemplo:

```bash
curl -X POST http://127.0.0.1:8000/agent/chat ^
  -H "Content-Type: application/json" ^
  -d "{\"user_id\":\"UUID-DO-USUARIO\",\"message\":\"Como posso melhorar meu orcamento?\"}"
```

## Ferramentas

- Consulta da Selic/CDI anual no BCB.
- Simulacao de CDB, LCI, cofrinho, caixinha e poupanca.
- Cotacao de cinco dias de ativos da B3 por meio de yfinance.
- Pesquisa financeira atualizada via DuckDuckGo.
- Memoria automatica de objetivos, preferencias e perfil de risco.

## Dados usados

O agente conecta diretamente ao SQL Server usando Windows Authentication e le as tabelas:

- `dbo.users`
- `dbo.bank_connections`
- `dbo.bank_accounts`
- `dbo.reserved_balances`
- `dbo.investments`
- `dbo.credit_cards`
- `dbo.installment_purchases`
- `dbo.fixed_expenses`
- `dbo.income_sources`
- `dbo.transactions`
- `dbo.ai_memories`
- `dbo.ai_chat_messages`

Valores monetarios sao convertidos de centavos para reais no calculo apresentado ao usuario.
