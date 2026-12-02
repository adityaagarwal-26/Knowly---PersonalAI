from app.services.document_extractor import extract_text

file_path = "sample_documents/sample.txt"

text = extract_text(file_path)

print("Extracted Document Text:")
print("------------------------")
print(text)
