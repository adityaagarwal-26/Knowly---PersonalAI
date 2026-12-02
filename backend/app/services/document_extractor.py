from pathlib import Path

import pymupdf
from docx import Document


def extract_pdf(file_path):
    text_parts = []
    with pymupdf.open(file_path) as pdf:
        for page in pdf:
            text_parts.append(page.get_text())
    return "".join(text_parts)


def extract_docx(file_path):
    doc = Document(file_path)
    return "\n".join(paragraph.text for paragraph in doc.paragraphs)


def extract_txt(file_path):
    with open(file_path, "r", encoding="utf-8-sig", errors="replace") as file:
        return file.read()


def extract_text(file_path):
    file_path = Path(file_path)
    extension = file_path.suffix.lower()

    if extension == ".pdf":
        return extract_pdf(file_path)
    if extension == ".docx":
        return extract_docx(file_path)
    if extension == ".txt":
        return extract_txt(file_path)

    raise ValueError("Unsupported file format")
