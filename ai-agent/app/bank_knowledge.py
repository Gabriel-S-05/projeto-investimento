from typing import Any

BANK_KNOWLEDGE: dict[str, dict[str, Any]] = {
    "inter": {
        "name": "Banco Inter",
        "emergency_product": "Meu Porquinho / CDB Liquidez Diária (100%+ CDI)",
        "tax_exempt_star": "LCI e LCA do Banco Inter (Isentas de Imposto de Renda! Uma LCI de 93% do CDI ou ~11,38% a.a. rende líquido o equivalente a um CDB de ~113% a 118% do CDI dependendo do prazo)",
        "variable_income": "Inter Invest (Home Broker com corretagem ZERO para Ações da B3, Fundos Imobiliários/FIIs, ETFs, Tesouro Direto e conta Global em Dólar)",
        "ideal_use": "Melhor banco da sua carteira para construir patrimônio de médio/longo prazo (LCIs isentas de IR, Tesouro IPCA+, FIIs para dividendos mensais isentos e Ações).",
    },
    "mercado-pago": {
        "name": "Mercado Pago",
        "emergency_product": "Cofrinhos / Saldo Reservado remunerado (115% a 123% do CDI com liquidez diária dentro do limite promocional do app)",
        "tax_exempt_star": "Foco em CDBs e Conta/Cofrinhos pós-fixados turbinados no CDI (sofrem IR regressivo de 22,5% até 15%, mas a taxa bruta de 120%-123% CDI bate quase qualquer reserva líquida do mercado!)",
        "variable_income": "Não possui Home Broker de ações da B3 (foco em liquidez diária remunerada e CDBs).",
        "ideal_use": "Campeão para Reserva de Emergência e metas de curto prazo nos Cofrinhos remunerados acima de 115%-120% do CDI.",
    },
    "nubank": {
        "name": "Nubank",
        "emergency_product": "Caixinha Reserva de Emergência (RDB 100% do CDI com resgate imediato 24h, inclusive fim de semana)",
        "tax_exempt_star": "Prateleira de LCIs/LCAs selecionadas e Tesouro Direto integrado direto no app",
        "variable_income": "Compra e venda de Ações, FIIs e ETFs (como BOVA11, IVVB11) direto no app sem taxa de corretagem",
        "ideal_use": "Excelente para separar objetivos específicos em Caixinhas com resgate imediato 24/7 e investir em Tesouro/FIIs de forma simples.",
    },
    "santander": {
        "name": "Santander",
        "emergency_product": "CDB Santander Liquidez Diária (~100% do CDI com solidez de banco tradicional)",
        "tax_exempt_star": "LCI/LCA Santander para prazos fechados com isenção de IR",
        "variable_income": "Acesso completo à Bolsa via Toro Investimentos (corretora oficial do Santander com taxa zero)",
        "ideal_use": "Bom para relacionamento bancário de crédito/financiamento futuro e CDB de liquidez imediata.",
    },
    "itau": {
        "name": "Itaú Unibanco",
        "emergency_product": "CDB DI Itaú 100% do CDI com resgate 24h",
        "tax_exempt_star": "LCI/LCA Itaú e títulos privados pelo app íon Itaú",
        "variable_income": "íon Itaú com corretagem zero para Tesouro, FIIs e Ações",
        "ideal_use": "Solidez patrimonial e excelente plataforma íon para carteira completa.",
    },
    "xp": {
        "name": "XP Investimentos",
        "emergency_product": "Tesouro Selic ou Fundo Tesouro Selic Taxa Zero",
        "tax_exempt_star": "Ampla prateleira secundária de LCIs, LCAs, CRIs e CRAs isentos",
        "variable_income": "Home Broker completo para Ações, FIIs, ETFs e Renda Fixa bancária",
        "ideal_use": "Diversificação avançada de renda fixa e variável.",
    },
    "btg-pactual": {
        "name": "BTG Pactual",
        "emergency_product": "CDB BTG Liquidez Diária 100%+ CDI",
        "tax_exempt_star": "LCIs/LCAs de emissão própria e terceiros",
        "variable_income": "BTG Investimentos completo para Ações, FIIs e Tesouro",
        "ideal_use": "Gestão de patrimônio de médio e alto crescimento.",
    },
}


def get_guides_for_banks(bank_codes: list[str]) -> list[dict[str, Any]]:
    guides = []
    for code in bank_codes:
        key = (code or "").strip().lower()
        if key in BANK_KNOWLEDGE:
            guides.append({"code": key, **BANK_KNOWLEDGE[key]})
    return guides
