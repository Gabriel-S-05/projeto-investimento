import os
from pathlib import Path
from dotenv import dotenv_values, load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
SERVER_ENV_PATH = BASE_DIR.parent / "server" / ".env"
LOCAL_ENV_PATH = BASE_DIR / ".env"

if SERVER_ENV_PATH.exists():
    load_dotenv(SERVER_ENV_PATH)
if LOCAL_ENV_PATH.exists():
    load_dotenv(LOCAL_ENV_PATH, override=True)

AGENT_NAME = os.getenv("AI_AGENT_NAME", "Neguinho IA")
DB_SERVER = os.getenv("DB_SERVER", "localhost")
DB_DATABASE = os.getenv("DB_DATABASE", "FinanceApp")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
AI_PORT = int(os.getenv("AI_AGENT_PORT", "8000"))


def get_gemini_api_key() -> str:
    """Lê a GEMINI_API_KEY em tempo real do .env para ativar na hora em que o usuário salvar."""
    if LOCAL_ENV_PATH.exists():
        val = (dotenv_values(LOCAL_ENV_PATH).get("GEMINI_API_KEY") or "").strip()
        if val:
            return val
    if SERVER_ENV_PATH.exists():
        val = (dotenv_values(SERVER_ENV_PATH).get("GEMINI_API_KEY") or "").strip()
        if val:
            return val
    return os.getenv("GEMINI_API_KEY", "").strip()
