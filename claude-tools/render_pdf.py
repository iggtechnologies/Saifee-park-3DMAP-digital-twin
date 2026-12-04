"""Render references/ColonyMAP.pdf to PNGs and dump text / images / vector info.

Outputs go to references/rendered/ (original PDF is never modified).
"""
import json
from pathlib import Path

import fitz  # PyMuPDF

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "references" / "ColonyMAP.pdf"
OUT = ROOT / "references" / "rendered"
OUT.mkdir(parents=True, exist_ok=True)

doc = fitz.open(PDF)
report = {"pages": len(doc), "page_rects": [], "words": [], "images": [], "drawings": 0}

for pno, page in enumerate(doc):
    r = page.rect
    report["page_rects"].append([r.width, r.height])

    # Full render at ~3x and 5x
    page.get_pixmap(dpi=216).save(OUT / f"colonymap_p{pno + 1}_216dpi.png")
    pix = page.get_pixmap(dpi=360)
    pix.save(OUT / f"colonymap_p{pno + 1}_360dpi.png")

    # Quadrant crops of the 360 dpi render for close inspection
    w, h = pix.width, pix.height
    for qi, (x0, y0, x1, y1) in enumerate(
        [(0, 0, 0.55, 0.55), (0.45, 0, 1, 0.55), (0, 0.45, 0.55, 1), (0.45, 0.45, 1, 1)]
    ):
        clip = fitz.Rect(r.width * x0, r.height * y0, r.width * x1, r.height * y1)
        page.get_pixmap(dpi=300, clip=clip).save(OUT / f"colonymap_p{pno + 1}_q{qi + 1}.png")

    for x0, y0, x1, y1, text, *_ in page.get_text("words"):
        report["words"].append(
            {"t": text, "x": round((x0 + x1) / 2 / r.width, 4), "y": round((y0 + y1) / 2 / r.height, 4)}
        )
    for img in page.get_images(full=True):
        report["images"].append({"xref": img[0], "w": img[2], "h": img[3]})
        try:
            pm = fitz.Pixmap(doc, img[0])
            if pm.n - pm.alpha >= 4:
                pm = fitz.Pixmap(fitz.csRGB, pm)
            pm.save(OUT / f"embedded_xref{img[0]}.png")
        except Exception as exc:  # noqa: BLE001
            report["images"][-1]["error"] = str(exc)
    report["drawings"] += len(page.get_drawings())

(OUT / "pdf_report.json").write_text(json.dumps(report, indent=1), encoding="utf-8")
print("pages", report["pages"], "rect", report["page_rects"], "words", len(report["words"]),
      "images", report["images"], "drawings", report["drawings"])
