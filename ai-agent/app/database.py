from typing import Any
import pyodbc
from .config import DB_DATABASE, DB_SERVER
from .installments import normalize_installments, today_br


def get_connection() -> pyodbc.Connection:
    conn_str = (
        "DRIVER={ODBC Driver 18 for SQL Server};"
        f"SERVER={DB_SERVER};"
        f"DATABASE={DB_DATABASE};"
        "Trusted_Connection=yes;"
        "Encrypt=yes;"
        "TrustServerCertificate=yes;"
    )
    return pyodbc.connect(conn_str, timeout=15)


def _rows_to_dicts(cursor: pyodbc.Cursor) -> list[dict[str, Any]]:
    columns = [col[0] for col in cursor.description]
    return [dict(zip(columns, row)) for row in cursor.fetchall()]


def load_user_financial_snapshot(user_id: str) -> dict[str, Any]:
    with get_connection() as conn:
        cur = conn.cursor()

        cur.execute(
            """
            SELECT username, email, profession, job_role, monthly_salary_in_cents
            FROM dbo.users
            WHERE id = ?
            """,
            (user_id,),
        )
        users = _rows_to_dicts(cur)
        user = users[0] if users else {
            "username": "investidor",
            "profession": None,
            "job_role": None,
            "monthly_salary_in_cents": None,
        }

        cur.execute(
            """
            SELECT bank_code, bank_name, status
            FROM dbo.bank_connections
            WHERE user_id = ?
            ORDER BY created_at ASC
            """,
            (user_id,),
        )
        banks = _rows_to_dicts(cur)

        cur.execute(
            """
            SELECT c.bank_code, c.bank_name, a.nickname, a.account_type, a.current_balance_in_cents
            FROM dbo.bank_accounts a
            INNER JOIN dbo.bank_connections c ON c.id = a.bank_connection_id
            WHERE a.user_id = ?
            """,
            (user_id,),
        )
        accounts = _rows_to_dicts(cur)

        cur.execute(
            """
            SELECT c.bank_code, c.bank_name, rb.name, rb.amount_in_cents, rb.rate_description
            FROM dbo.reserved_balances rb
            INNER JOIN dbo.bank_connections c ON c.id = rb.bank_connection_id
            WHERE rb.user_id = ?
            ORDER BY rb.amount_in_cents DESC
            """,
            (user_id,),
        )
        reserved = _rows_to_dicts(cur)

        cur.execute(
            """
            SELECT c.bank_code, c.bank_name, inv.name, inv.raw_type, inv.subtype,
                   inv.category, inv.status, inv.rate_description, inv.issuer,
                   inv.invested_amount_in_cents, inv.current_amount_in_cents
            FROM dbo.investments inv
            INNER JOIN dbo.bank_connections c ON c.id = inv.bank_connection_id
            WHERE inv.user_id = ?
            ORDER BY inv.current_amount_in_cents DESC
            """,
            (user_id,),
        )
        investments = _rows_to_dicts(cur)

        cur.execute(
            """
            SELECT c.bank_code, c.bank_name, cc.nickname, cc.total_limit_in_cents,
                   cc.used_limit_in_cents, cc.current_invoice_in_cents, cc.due_day
            FROM dbo.credit_cards cc
            INNER JOIN dbo.bank_connections c ON c.id = cc.bank_connection_id
            WHERE cc.user_id = ?
            """,
            (user_id,),
        )
        cards = _rows_to_dicts(cur)

        cur.execute(
            """
            SELECT c.bank_code, c.bank_name, ip.description, ip.category,
                   ip.total_amount_in_cents, ip.installment_amount_in_cents,
                   ip.current_installment, ip.total_installments,
                   ip.purchase_date, ip.next_due_date, ip.status
            FROM dbo.installment_purchases ip
            INNER JOIN dbo.bank_connections c ON c.id = ip.bank_connection_id
            WHERE ip.user_id = ?
            ORDER BY ip.installment_amount_in_cents DESC
            """,
            (user_id,),
        )
        raw_installments = _rows_to_dicts(cur)

        cur.execute(
            """
            SELECT id, title, category, amount_in_cents, due_day, status, notes
            FROM dbo.fixed_expenses
            WHERE user_id = ?
            ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, amount_in_cents DESC
            """,
            (user_id,),
        )
        fixed_expenses = _rows_to_dicts(cur)

        cur.execute(
            """
            SELECT amount_in_cents, frequency
            FROM dbo.income_sources
            WHERE user_id = ?
            """,
            (user_id,),
        )
        incomes = _rows_to_dicts(cur)

        cur.execute(
            """
            SELECT TOP (8) category, SUM(amount_in_cents) AS total_in_cents, COUNT(*) AS tx_count
            FROM dbo.transactions
            WHERE user_id = ? AND direction = 'EXPENSE'
            GROUP BY category
            ORDER BY SUM(amount_in_cents) DESC
            """,
            (user_id,),
        )
        expenses_by_category = _rows_to_dicts(cur)

        cur.execute(
            """
            SELECT TOP (25) id, category, fact, created_at
            FROM dbo.ai_memories
            WHERE user_id = ?
            ORDER BY updated_at DESC
            """,
            (user_id,),
        )
        memories = _rows_to_dicts(cur)

        cur.execute(
            """
            SELECT TOP (20) id, role, content, tools_used, created_at
            FROM dbo.ai_chat_messages
            WHERE user_id = ?
            ORDER BY created_at DESC
            """,
            (user_id,),
        )
        recent_messages = list(reversed(_rows_to_dicts(cur)))

    ref_today = today_br()
    active_installments, completed_installments = normalize_installments(
        raw_installments, ref_today
    )

    return {
        "today": ref_today,
        "user": user,
        "banks": banks,
        "accounts": accounts,
        "reserved": reserved,
        "investments": investments,
        "cards": cards,
        "installments": active_installments,
        "installments_completed": completed_installments,
        "fixed_expenses": fixed_expenses,
        "incomes": incomes,
        "expenses_by_category": expenses_by_category,
        "memories": memories,
        "recent_messages": recent_messages,
    }


def save_memory_fact(user_id: str, fact: str, category: str = "goal") -> dict[str, Any]:
    cleaned_fact = fact.strip()[:580]
    cleaned_cat = (category or "goal").strip().lower()[:45]

    with get_connection() as conn:
        cur = conn.cursor()
        # Evita duplicar exatamente o mesmo fato
        cur.execute(
            """
            SELECT id FROM dbo.ai_memories
            WHERE user_id = ? AND LOWER(fact) = LOWER(?)
            """,
            (user_id, cleaned_fact),
        )
        existing = cur.fetchone()
        if existing:
            cur.execute(
                "UPDATE dbo.ai_memories SET updated_at = SYSUTCDATETIME() WHERE id = ?",
                (existing[0],),
            )
            conn.commit()
            return {"saved": True, "deduplicated": True, "fact": cleaned_fact}

        cur.execute(
            """
            INSERT INTO dbo.ai_memories (user_id, category, fact)
            VALUES (?, ?, ?)
            """,
            (user_id, cleaned_cat, cleaned_fact),
        )
        conn.commit()

    return {"saved": True, "category": cleaned_cat, "fact": cleaned_fact}


def delete_memory_fact(user_id: str, memory_id: str) -> bool:
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute(
            "DELETE FROM dbo.ai_memories WHERE id = ? AND user_id = ?",
            (memory_id, user_id),
        )
        deleted = cur.rowcount > 0
        conn.commit()
        return deleted


def append_chat_message(
    user_id: str,
    role: str,
    content: str,
    tools_used: list[str] | None = None,
) -> None:
    tools_str = ",".join(tools_used) if tools_used else None
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute(
            """
            INSERT INTO dbo.ai_chat_messages (user_id, role, content, tools_used)
            VALUES (?, ?, ?, ?)
            """,
            (user_id, role, content, tools_str),
        )
        conn.commit()


def clear_chat_history(user_id: str) -> None:
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute("DELETE FROM dbo.ai_chat_messages WHERE user_id = ?", (user_id,))
        conn.commit()
