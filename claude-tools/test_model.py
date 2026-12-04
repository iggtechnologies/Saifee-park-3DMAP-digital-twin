import os
from pathlib import Path
from dotenv import load_dotenv
from anthropic import Anthropic

base_dir = Path(__file__).resolve().parent
load_dotenv(base_dir / ".env")
load_dotenv(base_dir / ".venv" / ".env")

api_key = os.getenv("ANTHROPIC_API_KEY")
if not api_key:
    raise RuntimeError("ANTHROPIC_API_KEY missing from .env")

client = Anthropic(
    api_key=api_key,
    base_url=os.getenv("ANTHROPIC_BASE_URL") or None
)

model = os.getenv("CLAUDE_MODEL") or "claude-sonnet-4-20250514"

response = client.messages.create(
    model=model,
    max_tokens=200,
    messages=[
        {
            "role": "user",
            "content": "Reply exactly: Claude is connected and ready for the 3D map project."
        }
    ]
)

for block in response.content:
    if block.type == "text":
        print(block.text)

print("\nAPI test successful.")