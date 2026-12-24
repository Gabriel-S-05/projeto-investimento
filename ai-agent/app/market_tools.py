from typing import Any
import time
import httpx

_BCB_CACHE: dict[str, Any] = {"data": None, "expires_at": 0.0}


def get_bcb_selic_cdi() -> dict[str, Any]:
    """
    Consulta ao vivo a Taxa Selic Meta (série 432) no Banco Central do Brasil (API aberta SGS).
    """
    now = time.time()
    if _BCB_CACHE["data"] and _BCB_CACHE["expires_at"] > now:
        return _BCB_CACHE["data"]

    selic_annual = 14.25  # fallback seguro caso API do BCB oscile
    ref_date = "atual"
    source = "fallback"

    try:
        url = "https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json"
        with httpx.Client(timeout=6.0) as client:
            resp = client.get(url)
            if resp.status_code == 200:
                items = resp.json()
                if isinstance(items, list) and len(items) > 0:
                    selic_annual = float(str(items[-1]["valor"]).replace(",", "."))
                    ref_date = str(items[-1].get("data", "atual"))
                    source = "Banco Central do Brasil (SGS 432 ao vivo)"
    except Exception:
        pass

    cdi_annual = round(max(0.1, selic_annual - 0.10), 2)
    result = {
        "selic_annual_pct": selic_annual,
        "cdi_annual_pct": cdi_annual,
        "reference_date": ref_date,
        "source": source,
    }
    _BCB_CACHE["data"] = result
    _BCB_CACHE["expires_at"] = now + 3600
    return result


def _ir_rate_for_months(months: int) -> float:
    days = months * 30
    if days <= 180:
        return 0.225
    if days <= 360:
        return 0.20
    if days <= 720:
        return 0.175
    return 0.15


def simulate_brazilian_investments(
    monthly_contribution_brl: float,
    initial_amount_brl: float = 0.0,
    months: int = 12,
) -> dict[str, Any]:
    """
    Simula juros compostos reais descontando a tabela regressiva de Imposto de Renda
    para comparar as opções reais dos bancos brasileiros conectados.
    """
    months = max(1, min(240, int(months)))
    monthly = max(0.0, float(monthly_contribution_brl))
    initial = max(0.0, float(initial_amount_brl))

    rates = get_bcb_selic_cdi()
    cdi_aa = rates["cdi_annual_pct"] / 100.0
    ir_rate = _ir_rate_for_months(months)

    def project(annual_gross_rate: float, tax_exempt: bool) -> dict[str, float]:
        monthly_rate = (1.0 + annual_gross_rate) ** (1.0 / 12.0) - 1.0
        balance = initial
        for _ in range(months):
            balance = balance * (1.0 + monthly_rate) + monthly
        total_invested = initial + monthly * months
        gross_profit = max(0.0, balance - total_invested)
        tax_paid = 0.0 if tax_exempt else gross_profit * ir_rate
        net_balance = total_invested + (gross_profit - tax_paid)
        return {
            "total_invested_brl": round(total_invested, 2),
            "net_final_brl": round(net_balance, 2),
            "net_profit_brl": round(net_balance - total_invested, 2),
            "ir_tax_pct": 0.0 if tax_exempt else round(ir_rate * 100, 1),
        }

    return {
        "months": months,
        "monthly_contribution_brl": round(monthly, 2),
        "initial_amount_brl": round(initial, 2),
        "cdi_annual_pct_used": rates["cdi_annual_pct"],
        "scenarios": {
            "cofrinho_mercado_pago_120_cdi": project(cdi_aa * 1.20, tax_exempt=False),
            "lci_banco_inter_93_cdi_isenta_ir": project(cdi_aa * 0.93, tax_exempt=True),
            "caixinha_nubank_ou_cdb_100_cdi": project(cdi_aa * 1.00, tax_exempt=False),
            "poupanca_tradicional": project(0.0617 + 0.015, tax_exempt=True),
        },
    }


def get_b3_asset_quote(ticker: str) -> dict[str, Any]:
    """
    Consulta cotação atual e dividend yield de Ações, FIIs ou ETFs na B3 usando yfinance.
    """
    import yfinance as yf

    clean = ticker.strip().upper()
    if not clean.endswith(".SA") and len(clean) <= 6:
        clean_yf = f"{clean}.SA"
    else:
        clean_yf = clean

    try:
        tk = yf.Ticker(clean_yf)
        hist = tk.history(period="5d")
        if hist.empty:
            return {"found": False, "ticker": clean, "message": "Ativo não encontrado na B3."}

        last_close = float(hist["Close"].iloc[-1])
        prev_close = float(hist["Close"].iloc[0]) if len(hist) > 1 else last_close
        change_5d_pct = round(((last_close - prev_close) / prev_close) * 100, 2) if prev_close else 0.0

        info = {}
        try:
            info = tk.fast_info or {}
        except Exception:
            pass

        return {
            "found": True,
            "ticker": clean,
            "price_brl": round(last_close, 2),
            "change_5d_pct": change_5d_pct,
            "currency": str(info.get("currency", "BRL")),
        }
    except Exception as exc:
        return {"found": False, "ticker": clean, "error": str(exc)}


def search_financial_web(query: str) -> list[dict[str, str]]:
    """
    Pesquisa informações atualizadas de finanças, bancos e mercado na Web (DuckDuckGo).
    """
    try:
        from duckduckgo_search import DDGS

        results: list[dict[str, str]] = []
        with DDGS() as ddgs:
            for item in ddgs.text(f"{query} Brasil finanças investimentos", region="br-pt", max_results=4):
                results.append(
                    {
                        "title": str(item.get("title", "")),
                        "snippet": str(item.get("body", "")),
                        "url": str(item.get("href", "")),
                    }
                )
        return results
    except Exception as exc:
        return [{"title": "Aviso de pesquisa", "snippet": str(exc), "url": ""}]
