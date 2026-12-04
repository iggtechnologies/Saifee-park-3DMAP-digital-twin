
import os
import base64
from pathlib import Path
from dotenv import load_dotenv
from anthropic import Anthropic

# Paths
BASE_DIR = Path(__file__).resolve().parent
ROOT = BASE_DIR.parent
REFS = ROOT / "references"
OUTPUT = ROOT / "map_analysis.md"

load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR / ".venv" / ".env")

api_key = os.getenv("ANTHROPIC_API_KEY")
model = os.getenv("CLAUDE_MODEL") or "claude-sonnet-4-20250514"

if not api_key:
    raise RuntimeError("ANTHROPIC_API_KEY missing from claude-tools/.env or claude-tools/.venv/.env")

client = Anthropic(
    api_key=api_key,
    base_url=os.getenv("ANTHROPIC_BASE_URL") or None
)

# ONLY these two references
selected_files = [
    REFS / "ColonyMAP.pdf",
    REFS / "street_view.png"
]

content = []

for path in selected_files:
    if not path.exists():
        raise FileNotFoundError(f"Missing reference: {path}")

    print(f"Preparing: {path.name}")
    data = base64.b64encode(path.read_bytes()).decode("utf-8")

    if path.suffix.lower() == ".pdf":
        content.append({
            "type": "document",
            "source": {
                "type": "base64",
                "media_type": "application/pdf",
                "data": data
            }
        })
    else:
        content.append({
            "type": "image",
            "source": {
                "type": "base64",
                "media_type": "image/png",
                "data": data
            }
        })

    content.append({
        "type": "text",
        "text": f"Reference: {path.name}"
    })

prompt = """
You are a GIS analyst and 3D environment reconstruction specialist.

Analyse ONLY the supplied ColonyMAP.pdf and street_view.png.

Create a complete technical reconstruction report in Markdown.

Required sections:

1. Area overview
2. Road network and intersections
3. Complete building and landmark inventory
4. Mosque and important structures
5. Relative position of every identified landmark
6. Footprints and dimensions
7. Parking, open areas and walkways
8. Blender reconstruction plan
9. Additional data needed for accuracy
10. Uncertainties and limitations

For each building include its visible name, zone, approximate
position, map evidence, footprint description and confidence.

IMPORTANT:
- Do not invent GPS coordinates.
- Do not invent dimensions or building heights.
- Do not treat the schematic map as a survey drawing.
- Keep observed facts separate from estimates.
- Do not identify the street-view building unless evidence supports it.
- Do not invent mosque architecture or building facades.
- Use normalized map-sheet coordinates only where useful.
- Give a practical Blender reconstruction plan.
- Include all visible named buildings and roads.
- Complete all ten sections.
- Keep the report detailed but avoid repeating information.

Return Markdown only.
"""

content.append({"type": "text", "text": prompt})

print("\nSending ONLY ColonyMAP and Street View to Claude...")

response = client.messages.create(
    model=model,
    max_tokens=12000,
    thinking={"type": "between_tools"},
    messages=[
        {"role": "user", "content": content}
    ]
)

result = "\n".join(
    block.text
    for block in response.content
    if block.type == "text"
).strip()

if not result:
    print("Stop reason:", response.stop_reason)
    print("Content blocks:", [b.type for b in response.content])
    print("Usage:", response.usage)
    raise RuntimeError("Claude returned no text.")

OUTPUT.write_text(result, encoding="utf-8")

print("\nSUCCESS: Analysis completed.")
print("Saved:", OUTPUT)
print("Stop reason:", response.stop_reason)
print("Usage:", response.usage)
print("\nReport preview:\n")
print(result[:4000])
