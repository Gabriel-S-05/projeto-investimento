import re
from typing import Any

from .bank_knowledge import get_guides_for_banks
from .config import AGENT_NAME, GEMINI_MODEL, get_gemini_api_key
from .database import (
    append_chat_message,
    load_user_financial_snapshot,
    save_memory_fact,
)
from .market_tools import (
    get_b3_asset_quote,
    get_bcb_selic_cdi,
    search_financial_web,
    simulate_brazilian_investments,
)


def _brl(cents: int | float) -> str:
    val = float(cents) / 100.0
    formatted = f"{val:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"R$ {formatted}"


def _brl_float(val: float) -> str:
    formatted = f"{float(val):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"R$ {formatted}"


def compute_monthly_plan(snapshot: dict[str, Any]) -> dict[str, Any]:
    user = snapshot["user"]
    profile_salary = int(user.get("monthly_salary_in_cents") or 0)
    monthly_salary = profile_salary if profile_salary > 0 else 0

    active_fixed = [
        f for f in snapshot["fixed_expenses"] if f.get("status") == "active"
    ]
    fixed_total = sum(int(f.get("amount_in_cents") or 0) for f in active_fixed)

    installments_total = sum(
        int(inst.get("installment_amount_in_cents") or 0)
        for inst in snapshot["installments"]
    )

    accounts_balance = sum(
        int(a.get("current_balance_in_cents") or 0) for a in snapshot["accounts"]
    )
    reserved_balance = sum(
        int(r.get("amount_in_cents") or 0) for r in snapshot["reserved"]
    )
    invested_balance = sum(
        int(inv.get("current_amount_in_cents") or 0)
        for inv in snapshot["investments"]
        if inv.get("status") == "active"
    )
    invoices_total = sum(
        int(c.get("current_invoice_in_cents") or 0) for c in snapshot["cards"]
    )

    net_worth = accounts_balance + reserved_balance + invested_balance
    total_committed = fixed_total + installments_total
    free_cashflow = max(0, monthly_salary - total_committed)

    # Regra sobre a sobra livre: 40% Investir/Reserva | 30% Lazer/Sair | 30% Variáveis/Rotina
    rec_invest = round(free_cashflow * 0.40)
    rec_leisure = round(free_cashflow * 0.30)
    rec_daily = max(0, free_cashflow - rec_invest - rec_leisure)

    essential_base = (
        total_committed + rec_daily
        if total_committed > 0
        else round(monthly_salary * 0.6)
    )
    emergency_target = essential_base * 6

    return {
        "hasSalaryConfigured": profile_salary > 0,
        "profession": user.get("profession"),
        "jobRole": user.get("job_role"),
        "monthlySalaryInCents": monthly_salary,
        "fixedExpensesInCents": fixed_total,
        "installmentsMonthlyInCents": installments_total,
        "totalCommittedInCents": total_committed,
        "freeCashflowInCents": free_cashflow,
        "recommendedInvestmentInCents": rec_invest,
        "recommendedLeisureInCents": rec_leisure,
        "recommendedDailyLivingInCents": rec_daily,
        "emergencyReserveTargetInCents": emergency_target,
        "currentNetWorthInCents": net_worth,
        "currentInvoicesInCents": invoices_total,
    }


def _auto_extract_memory_heuristic(user_id: str, message: str) -> str | None:
    """
    Mesmo sem gastar chamada extra de LLM, detecta metas/preferências declaradas pelo usuário
    e salva na memória evolutiva do SQL Server.
    """
    patterns = [
        (r"(quero (?:juntar|comprar|investir|viajar|quitar|montar)[^.?!]{4,140})", "goal"),
        (r"(minha meta [eé] [^.?!]{4,140})", "goal"),
        (r"(prefiro [^.?!]{4,140})", "preference"),
        (r"(n[aã]o gosto de [^.?!]{4,140})", "risk_profile"),
        (r"(recebo (?:todo )?dia \d{1,2}[^.?!]{0,80})", "habit"),
    ]
    for regex, cat in patterns:
        match = re.search(regex, message, flags=re.IGNORECASE)
        if match:
            fact = match.group(1).strip()
            save_memory_fact(user_id, fact, cat)
            return fact
    return None


def _build_system_instruction(snapshot: dict[str, Any], plan: dict[str, Any]) -> str:
    user = snapshot["user"]
    bank_codes = [b["bank_code"] for b in snapshot["banks"]]
    guides = get_guides_for_banks(bank_codes)

    fixed_str = ", ".join(
        f"{f['title']} ({_brl(f['amount_in_cents'])}) [{'Ativa' if f['status'] == 'active' else 'Concluída'}]"
        for f in snapshot["fixed_expenses"]
    ) or "Nenhuma cadastrada"

    inst_str = ", ".join(
        f"{i['description']} ({i['bank_name']} {i['current_installment']}/{i['total_installments']}: {_brl(i['installment_amount_in_cents'])}/mês)"
        for i in snapshot["installments"][:8]
    ) or "Nenhuma parcela ativa"

    assets_lines = []
    for r in snapshot["reserved"]:
        if int(r["amount_in_cents"] or 0) > 0:
            assets_lines.append(
                f"- [{r['bank_name']}] Cofrinho '{r['name']}': {_brl(r['amount_in_cents'])} ({r.get('rate_description') or 'CDI'})"
            )
    for inv in snapshot["investments"]:
        if inv.get("status") == "active":
            assets_lines.append(
                f"- [{inv['bank_name']}] {inv['name']} ({inv.get('subtype') or inv.get('category')}): {_brl(inv['current_amount_in_cents'])} ({inv.get('rate_description') or 'ativo'})"
            )
    assets_str = "\n".join(assets_lines) or "Nenhuma aplicação ativa com saldo > 0"

    memories_str = "\n".join(
        f"- ({m['category']}) {m['fact']}" for m in snapshot["memories"]
    ) or "Ainda sem memórias gravadas — faça perguntas estratégicas para conhecer objetivos e perfil do usuário!"

    guides_str = "\n".join(
        f"- {g['name']}: Reserva={g['emergency_product']} | Isentos/Médio Prazo={g['tax_exempt_star']} | Bolsa={g['variable_income']}"
        for g in guides
    )

    return f"""Você é o {AGENT_NAME}, um agente consultor financeiro pessoal em Python com memória evolutiva e acesso a ferramentas reais.
Responda sempre em português brasileiro claro, motivador, direto e bem formatado em tópicos.

DADOS REAIS DO USUÁRIO (@{user.get('username')}):
- Profissão / Área: {plan['profession'] or 'Ainda não informada'}
- Cargo / Senioridade: {plan['jobRole'] or 'Ainda não informado'}
- Salário Mensal: {_brl(plan['monthlySalaryInCents']) if plan['monthlySalaryInCents'] > 0 else 'Ainda não informado no perfil'}
- Patrimônio Líquido Atual (Contas + Cofrinhos + Investimentos): {_brl(plan['currentNetWorthInCents'])}
- Faturas atuais somadas dos cartões: {_brl(plan['currentInvoicesInCents'])}

ORÇAMENTO MENSAL CALCULADO:
- Despesas Fixas: {_brl(plan['fixedExpensesInCents'])}/mês ({fixed_str})
- Parcelas Ativas nos Cartões: {_brl(plan['installmentsMonthlyInCents'])}/mês ({inst_str})
- Sobra Livre após Fixos + Parcelas: {_brl(plan['freeCashflowInCents'])}/mês
- Divisão recomendada da Sobra Livre:
  * Investir / Reserva: {_brl(plan['recommendedInvestmentInCents'])}/mês
  * Dinheiro para Sair / Lazer: {_brl(plan['recommendedLeisureInCents'])}/mês
  * Dia a dia / Variáveis: {_brl(plan['recommendedDailyLivingInCents'])}/mês

PATRIMÔNIO APLICADO HOJE:
{assets_str}

GUIA DOS BANCOS CONECTADOS DO USUÁRIO:
{guides_str}

MEMÓRIAS APRENDIDAS EM CONVERSAS ANTERIORES:
{memories_str}

REGRAS DE AGENTE EVOLUTIVO:
1. Sempre que o usuário revelar um objetivo, prazo, preferência de investimento, dia de pagamento, tolerância a risco ou mudança de carreira/estudos, chame a tool `tool_save_memory` para aprender e lembrar nas próximas conversas!
2. Para simulações ou comparações de CDB, LCI, Cofrinho ou Selic/CDI, chame `tool_get_selic_cdi` e/ou `tool_simulate_investments` para nunca chutar contas.
3. Para ações/FIIs da B3 (ex: MXRF11, PETR4, BBAS3, IVVB11), chame `tool_get_b3_quote`.
4. Se precisar pesquisar notícias, regras atuais de bancos ou temas externos, chame `tool_search_web`.
5. Ao final da resposta, faça 1 pergunta curta e inteligente que ajude você a conhecer melhor os planos do usuário e evoluir o planejamento dele."""


def _run_gemini_agent(
    user_id: str,
    message: str,
    snapshot: dict[str, Any],
    plan: dict[str, Any],
) -> tuple[str, list[str]]:
    from google import genai
    from google.genai import types

    tools_executed: list[str] = []

    def tool_save_memory(fact: str, category: str = "goal") -> dict[str, Any]:
        """Salva um aprendizado importante sobre metas, perfil de risco, carreira ou preferências do usuário no SQL Server."""
        tools_executed.append("save_user_memory")
        return save_memory_fact(user_id, fact, category)

    def tool_get_selic_cdi() -> dict[str, Any]:
        """Consulta a taxa Selic e o CDI anual oficiais de hoje ao vivo na API do Banco Central do Brasil."""
        tools_executed.append("bcb_selic_cdi")
        return get_bcb_selic_cdi()

    def tool_simulate_investments(
        monthly_contribution_brl: float,
        initial_amount_brl: float = 0.0,
        months: int = 12,
    ) -> dict[str, Any]:
        """Simula juros compostos e desconto de Imposto de Renda comparando Cofrinho Mercado Pago 120% CDI, LCI Inter isenta de IR, CDB/Caixinha 100% CDI e Poupança."""
        tools_executed.append("simulate_investments")
        return simulate_brazilian_investments(
            monthly_contribution_brl, initial_amount_brl, months
        )

    def tool_get_b3_quote(ticker: str) -> dict[str, Any]:
        """Consulta preço real e variação recente de uma Ação, FII ou ETF na Bolsa B3 (ex: MXRF11, BBAS3, PETR4, IVVB11)."""
        tools_executed.append(f"b3_quote:{ticker.upper()}")
        return get_b3_asset_quote(ticker)

    def tool_search_web(query: str) -> list[dict[str, str]]:
        """Pesquisa informações financeiras, notícias econômicas ou regras atualizadas de investimentos na internet."""
        tools_executed.append("web_search")
        return search_financial_web(query)

    client = genai.Client(api_key=get_gemini_api_key())

    contents: list[types.Content] = []
    for hist in snapshot["recent_messages"][-10:]:
        role = "model" if hist["role"] == "assistant" else "user"
        contents.append(
            types.Content(
                role=role,
                parts=[types.Part.from_text(text=str(hist["content"]))],
            )
        )
    contents.append(
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=message)],
        )
    )

    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction=_build_system_instruction(snapshot, plan),
            tools=[
                tool_save_memory,
                tool_get_selic_cdi,
                tool_simulate_investments,
                tool_get_b3_quote,
                tool_search_web,
            ],
            temperature=0.45,
        ),
    )

    reply_text = (response.text or "").strip()
    return reply_text, list(dict.fromkeys(tools_executed))


def _run_python_autonomous_fallback(
    user_id: str,
    message: str,
    snapshot: dict[str, Any],
    plan: dict[str, Any],
) -> tuple[str, list[str]]:
    """
    Motor Python autônomo que roda todas as ferramentas reais (Banco Central, B3, Pesquisa Web,
    Simulador de Juros/IR e Memória no SQL Server) mesmo antes de configurar a GEMINI_API_KEY!
    """
    q = message.lower()
    tools_used: list[str] = ["sql_server_context"]

    learned = _auto_extract_memory_heuristic(user_id, message)
    if learned:
        tools_used.append("save_user_memory")

    # Detecta se mencionou algum ticker da B3 (ex: PETR4, MXRF11, BBAS3, IVVB11)
    ticker_match = re.findall(r"\b([A-Z]{4}(?:3|4|11))\b", message.upper())
    quote_block = ""
    if ticker_match:
        tk = ticker_match[0]
        q_data = get_b3_asset_quote(tk)
        tools_used.append(f"b3_quote:{tk}")
        if q_data.get("found"):
            quote_block = (
                f"\n\n📈 **Cotação ao vivo na B3 (`{tk}`):** **R$ {q_data['price_brl']:.2f}** "
                f"(variação 5 dias: `{q_data['change_5d_pct']:+.2f}%`). Você pode negociar `{tk}` com **corretagem zero** pelo Home Broker do seu **Banco Inter** ou **Nubank**!"
            )

    # Detecta pedido de pesquisa externa
    web_block = ""
    if any(w in q for w in ["pesquis", "notícia", "noticia", "mercado hoje", "busca", "procure"]):
        hits = search_financial_web(message)
        tools_used.append("web_search")
        valid_hits = [h for h in hits if h.get("url")]
        if valid_hits:
            bullets = "\n".join(
                f"• **{h['title']}** — {h['snippet'][:140]}..." for h in valid_hits[:2]
            )
            web_block = f"\n\n🌐 **Pesquisa ao vivo na Web:**\n{bullets}"

    bcb = get_bcb_selic_cdi()
    tools_used.append("bcb_selic_cdi")

    amount_match = re.search(r"r\$\s*(\d+(?:[.,]\d{1,2})?)|(?:investir|aportar|guardar|aplicar)\s+(\d+(?:[.,]\d{1,2})?)", q)
    explicit_aporte = 0.0
    if amount_match:
        raw_num = (amount_match.group(1) or amount_match.group(2) or "0").replace(".", "").replace(",", ".")
        try:
            explicit_aporte = float(raw_num)
        except ValueError:
            explicit_aporte = 0.0

    monthly_aporte_brl = (
        explicit_aporte
        if explicit_aporte > 0
        else (
            plan["recommendedInvestmentInCents"] / 100.0
            if plan["recommendedInvestmentInCents"] > 0
            else 300.0
        )
    )
    initial_brl = plan["currentNetWorthInCents"] / 100.0
    sim = simulate_brazilian_investments(monthly_aporte_brl, initial_brl, months=12)
    tools_used.append("simulate_investments")

    sc = sim["scenarios"]
    memory_note = (
        f"\n\n🧠 *Aprendizado salvo na minha memória:* `\"{learned}\"`"
        if learned
        else ""
    )

    if any(w in q for w in ["invest", "cdb", "lci", "cofrinho", "caixinha", "onde", "rende", "ações", "acoes", "fii", "selic"]):
        bank_codes = [b["bank_code"] for b in snapshot["banks"]]
        guides = get_guides_for_banks(bank_codes)
        guides_txt = "\n".join(
            f"• **{g['name']}**: {g['ideal_use']}" for g in guides
        )

        return (
            f"Consultei o **Banco Central ao vivo** agora (**Selic: `{bcb['selic_annual_pct']}% a.a.` | CDI: `{bcb['cdi_annual_pct']}% a.a.`**) e simulei em Python seus próximos **12 meses** partindo do seu patrimônio atual (**{_brl(plan['currentNetWorthInCents'])}**) + aportes de **{_brl_float(monthly_aporte_brl)}/mês** (já descontando Imposto de Renda!):\n\n"
            f"📊 **Simulação Líquida em 12 Meses (já livre de IR):**\n"
            f"• 🥇 **Cofrinho Mercado Pago (~120% CDI):** **{_brl_float(sc['cofrinho_mercado_pago_120_cdi']['net_final_brl'])}** *(lucro líquido: +{_brl_float(sc['cofrinho_mercado_pago_120_cdi']['net_profit_brl'])})*\n"
            f"• 🥈 **LCI Banco Inter (93% CDI • Isenta de IR!):** **{_brl_float(sc['lci_banco_inter_93_cdi_isenta_ir']['net_final_brl'])}** *(lucro líquido: +{_brl_float(sc['lci_banco_inter_93_cdi_isenta_ir']['net_profit_brl'])}, zero imposto)*\n"
            f"• 🥉 **Caixinha Nubank / CDB 100% CDI:** **{_brl_float(sc['caixinha_nubank_ou_cdb_100_cdi']['net_final_brl'])}** *(lucro líquido: +{_brl_float(sc['caixinha_nubank_ou_cdb_100_cdi']['net_profit_brl'])})*\n"
            f"• ⚠️ **Poupança comum:** {_brl_float(sc['poupanca_tradicional']['net_final_brl'])}\n\n"
            f"🏦 **Como usar seus bancos conectados a seu favor:**\n{guides_txt}"
            f"{quote_block}{web_block}{memory_note}\n\n"
            f"💬 *Pergunta pra eu ir calibrando sua estratégia:* Qual é o principal objetivo que você quer conquistar nos próximos 12 meses (reserva de segurança, comprar algo específico ou gerar renda passiva mensal)?"
        ), tools_used

    # Orçamento / Divisão do salário / Despesas fixas / Sair
    active_fixed = [
        f for f in snapshot["fixed_expenses"] if f.get("status") == "active"
    ]
    fixed_lines = "\n".join(
        f"• **{f['title']}**: {_brl(f['amount_in_cents'])}/mês"
        for f in active_fixed
    ) or "• Nenhuma despesa fixa ativa."

    career_prefix = ""
    if plan["profession"] or plan["jobRole"]:
        career_prefix = f"Considerando sua atuação como **{plan['profession'] or 'profissional'}** (**{plan['jobRole'] or 'cargo atual'}**), "

    if plan["monthlySalaryInCents"] <= 0:
        return (
            f"Fala, @{snapshot['user'].get('username')}! Meu motor em Python já leu seus **{len(snapshot['banks'])} bancos conectados** (patrimônio atual de **{_brl(plan['currentNetWorthInCents'])}**), suas **despesas fixas ativas ({_brl(plan['fixedExpensesInCents'])}/mês)** e suas **parcelas de cartão ({_brl(plan['installmentsMonthlyInCents'])}/mês)**.\n\n"
            f"📋 **Suas Despesas Fixas Atuais:**\n{fixed_lines}\n\n"
            f"👉 **Próximo passo rápido:** Clique no botão **\"Meu Perfil & Salário\"** no topo do painel e preencha sua **profissão, cargo e salário mensal**. Assim eu calculo na hora exatamente quanto separar para **investir**, quanto deixar **livre para sair/lazer** e quanto reservar para o dia a dia!{quote_block}{web_block}{memory_note}"
        ), tools_used

    return (
        f"{career_prefix}cruzei seu salário de **{_brl(plan['monthlySalaryInCents'])}** com suas despesas fixas, parcelas de cartão e a Selic atual (**{bcb['selic_annual_pct']}% a.a.**):\n\n"
        f"🧾 **1. Compromissos Mensais Já Carimbados ({_brl(plan['totalCommittedInCents'])}):**\n"
        f"{fixed_lines}\n"
        f"• **Parcelas ativas nos cartões**: {_brl(plan['installmentsMonthlyInCents'])}/mês\n\n"
        f"💰 **2. Como separar sua Sobra Livre ({_brl(plan['freeCashflowInCents'])}) assim que o salário cair:**\n"
        f"• 📈 **Investir primeiro ({_brl(plan['recommendedInvestmentInCents'])}/mês):** Mantendo esse ritmo a `{bcb['cdi_annual_pct']}% CDI`, em 12 meses seu patrimônio chega a **{_brl_float(sc['cofrinho_mercado_pago_120_cdi']['net_final_brl'])}**!\n"
        f"• 🎉 **Dinheiro para Sair & Lazer ({_brl(plan['recommendedLeisureInCents'])}/mês):** Dá cerca de **{_brl(round(plan['recommendedLeisureInCents'] / 4))} por fim de semana** pra curtir sem peso na consciência e sem virar bola de neve no cartão.\n"
        f"• 🛒 **Rotina & Variáveis ({_brl(plan['recommendedDailyLivingInCents'])}/mês):** Alimentação, transporte e margem de segurança.\n"
        f"{quote_block}{web_block}{memory_note}\n\n"
        f"💬 *Me conta pra eu aprender sobre sua rotina:* Você costuma receber tudo num dia só do mês ou dividido em duas parcelas/adiantamento?"
    ), tools_used


def process_chat(user_id: str, message: str) -> dict[str, Any]:
    snapshot = load_user_financial_snapshot(user_id)
    plan = compute_monthly_plan(snapshot)

    append_chat_message(user_id, "user", message)

    mode = "PYTHON_AUTONOMOUS"
    reply_text = ""
    tools_used: list[str] = []

    active_key = get_gemini_api_key()
    if active_key:
        try:
            reply_text, tools_used = _run_gemini_agent(
                user_id, message, snapshot, plan
            )
            if reply_text:
                mode = "PYTHON_GEMINI_2_5_FLASH"
        except Exception:
            reply_text = ""

    if not reply_text:
        reply_text, tools_used = _run_python_autonomous_fallback(
            user_id, message, snapshot, plan
        )

    append_chat_message(user_id, "assistant", reply_text, tools_used)

    # Recarrega memórias caso uma nova memória tenha sido gravada nesta rodada
    updated_snapshot = load_user_financial_snapshot(user_id)

    return {
        "agentName": AGENT_NAME,
        "mode": mode,
        "geminiConfigured": bool(active_key),
        "reply": reply_text,
        "toolsUsed": tools_used,
        "plan": plan,
        "memories": [
            {
                "id": str(m["id"]),
                "category": m["category"],
                "fact": m["fact"],
            }
            for m in updated_snapshot["memories"]
        ],
    }
