
import os
from pathlib import Path
from dotenv import load_dotenv
from anthropic import Anthropic

base_dir = Path(__file__).resolve().parent
load_dotenv(base_dir / ".env")
load_dotenv(base_dir / ".venv" / ".env")

key = os.getenv("ANTHROPIC_API_KEY")
base_url = os.getenv("ANTHROPIC_BASE_URL")

if not key:
    raise RuntimeError("API key missing from .env")

client = Anthropic(
    api_key=key,
    base_url=base_url or None
)

try:
    print("Checking Claude API access...\n")

    models = client.models.list(limit=100)

    print("AVAILABLE MODELS:\n")

    for model in models.data:
        print("Model:", model.id)
        print("Name:", model.display_name)
        print("-" * 40)

except Exception as e:
    print("\nAPI DISCOVERY FAILED")
    print("Error type:", type(e).__name__)
    print("Error:", str(e))
    print("\nCheck API endpoint, key permissions and company configuration.")
