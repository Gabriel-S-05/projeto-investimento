from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field
import uvicorn

from app.agent_engine import compute_monthly_plan, process_chat
from app.bank_knowledge import get_guides_for_banks
from app.config import AGENT_NAME, AI_PORT, GEMINI_MODEL, get_gemini_api_key
from app.database import (
    clear_chat_history,
    delete_memory_fact,
    load_user_financial_snapshot,
)
from app.market_tools import get_bcb_selic_cdi

app = FastAPI(
    title="Finance App - Python AI Agent Microservice",
    version="2.0.0",
)


class ChatRequest(BaseModel):
    user_id: str = Field(..., min_length=10)
    message: str = Field(..., min_length=1, max_length=2000)


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "service": "python-ai-agent",
        "agentName": AGENT_NAME,
        "geminiConfigured": bool(get_gemini_api_key()),
        "model": GEMINI_MODEL,
    }


@app.get("/agent/dashboard")
def get_agent_dashboard(user_id: str = Query(..., min_length=10)):
    snapshot = load_user_financial_snapshot(user_id)
    plan = compute_monthly_plan(snapshot)
    bcb = get_bcb_selic_cdi()
    guides = get_guides_for_banks([b["bank_code"] for b in snapshot["banks"]])

    active_key = get_gemini_api_key()
    return {
        "agentName": AGENT_NAME,
        "geminiConfigured": bool(active_key),
        "mode": "PYTHON_GEMINI_2_5_FLASH" if active_key else "PYTHON_AUTONOMOUS",
        "marketRates": bcb,
        "plan": plan,
        "bankGuides": guides,
        "memories": [
            {
                "id": str(m["id"]),
                "category": m["category"],
                "fact": m["fact"],
            }
            for m in snapshot["memories"]
        ],
        "messages": [
            {
                "id": str(msg["id"]),
                "role": msg["role"],
                "content": msg["content"],
                "toolsUsed": msg["tools_used"].split(",") if msg.get("tools_used") else [],
                "createdAt": str(msg["created_at"]),
            }
            for msg in snapshot["recent_messages"]
        ],
    }


@app.post("/agent/chat")
def chat_with_agent(body: ChatRequest):
    return process_chat(body.user_id, body.message)


@app.delete("/agent/memories/{memory_id}")
def remove_memory(memory_id: str, user_id: str = Query(..., min_length=10)):
    deleted = delete_memory_fact(user_id, memory_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Memória não encontrada.")
    return {"deleted": True}


@app.delete("/agent/history")
def reset_chat_history(user_id: str = Query(..., min_length=10)):
    clear_chat_history(user_id)
    return {"cleared": True}


if __name__ == "__main__":
    from pathlib import Path

    uvicorn.run(
        "main:app",
        app_dir=str(Path(__file__).resolve().parent),
        host="127.0.0.1",
        port=AI_PORT,
        reload=True,
    )
