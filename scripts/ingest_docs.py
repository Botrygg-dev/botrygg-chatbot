#!/usr/bin/env python3
import re
import zipfile
from pathlib import Path
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "data" / "source-docs"
OUT_DIR = ROOT / "data" / "knowledge"


def extract_docx_text(path: Path) -> str:
    with zipfile.ZipFile(path) as zf:
        with zf.open("word/document.xml") as doc:
            xml_data = doc.read()
    root = ET.fromstring(xml_data)
    texts = []
    for node in root.iter():
        if node.tag.endswith("}t") and node.text:
            texts.append(node.text)
    return " ".join(texts)


def extract_pdf_text(path: Path) -> str:
    data = path.read_bytes()
    decoded = data.decode("latin-1", errors="ignore")
    chunks = re.findall(r"\(([^\)]{2,500})\)", decoded)
    cleaned = [re.sub(r"\\[0-9]{1,3}", "", c) for c in chunks]
    return "\n".join(cleaned)


def extract_text(path: Path) -> str:
    ext = path.suffix.lower()
    if ext == ".txt":
        return path.read_text(encoding="utf-8", errors="ignore")
    if ext == ".docx":
        return extract_docx_text(path)
    if ext == ".pdf":
        return extract_pdf_text(path)
    return ""


def main() -> None:
    if not SOURCE_DIR.exists():
        print(f"Källmappen saknas: {SOURCE_DIR}")
        return

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    files = [
        file for file in SOURCE_DIR.iterdir() if file.suffix.lower() in {".txt", ".docx", ".pdf"}
    ]

    if not files:
        print(f"Inga PDF/DOCX/TXT-filer hittades i {SOURCE_DIR}")
        return

    for file in files:
        text = extract_text(file).strip()
        if not text:
            print(f"Skippade {file.name} (ingen text extraherades)")
            continue

        out_file = OUT_DIR / f"{file.stem}.txt"
        out_file.write_text(text, encoding="utf-8")
        print(f"Importerade {file.name} -> {out_file.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
