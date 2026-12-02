from app.services.text_chunker import chunk_text

# Sample document
text = text = ("Machine Learning processes data. " * 300)

chunks = chunk_text(text)

print("Total chunks:", len(chunks))

for chunk in chunks:

    print("\n--------------------------")
    print("Chunk:", chunk["chunk_index"])
    print("Tokens:", chunk["token_count"])
    print("Content:")
    print(chunk["text"])
